import { describe, expect, it } from "vitest";
import { activePackageSummary, contactSourceLabel, countBySource, customerDebt, escalationLabel, followUpPresets, followUpTimes, groupUpcoming, isOverdueBooking, formatDay, formatVnTime, leadStatusOf, messagingWindow, outcomeLabel, parseTags, todayVn, toVnLocalInput, triggerLabel, vnLocalToIso } from "./customers";

const now = new Date("2026-10-04T03:00:00Z").getTime();
const hours = (h: number) => new Date(now + h * 60 * 60 * 1000).toISOString();

describe("messagingWindow", () => {
  it("no deadline (chat thử) can always message", () => {
    expect(messagingWindow({ messagingDeadline: null, freeUntil: null }, now)).toMatchObject({ canMessage: true, tone: "none" });
  });

  it("within 48h is free", () => {
    const w = messagingWindow({ messagingDeadline: hours(24 * 6), freeUntil: hours(20) }, now);
    expect(w.canMessage).toBe(true);
    expect(w.tone).toBe("ok");
    expect(w.text).toContain("6 ngày");
    expect(w.text).toContain("miễn phí thêm 20 giờ");
  });

  it("warns when less than 2 days left and outside free window", () => {
    const w = messagingWindow({ messagingDeadline: hours(30), freeUntil: hours(-10) }, now);
    expect(w.tone).toBe("soon");
    expect(w.text).toContain("có thể tính phí");
  });

  it("closed after deadline", () => {
    expect(messagingWindow({ messagingDeadline: hours(-1), freeUntil: hours(-100) }, now)).toMatchObject({ canMessage: false, tone: "closed" });
  });
});

describe("labels", () => {
  it("maps statuses, triggers and outcomes", () => {
    expect(leadStatusOf("hot").label).toBe("Nóng");
    expect(leadStatusOf("weird").label).toBe("weird");
    expect(triggerLabel("price_no_close")).toBe("Hỏi giá chưa chốt");
    expect(triggerLabel("unknown")).toBe("Cần hỏi thăm");
    expect(outcomeLabel("customer_replied")).toBe("Khách đã nhắn lại");
    expect(outcomeLabel(null)).toBeNull();
  });
});

describe("dates and tags", () => {
  it("today in Vietnam time", () => {
    expect(todayVn(new Date("2026-10-04T18:30:00Z").getTime())).toBe("2026-10-05");
  });

  it("formats day", () => {
    expect(formatDay("2026-10-12")).toBe("12/10/2026");
    expect(formatDay(null)).toBe("");
  });

  it("parses tags without duplicates", () => {
    expect(parseTags("VIP, vip , khách cũ,,", ["Vip"])).toEqual(["Vip", "khách cũ"]);
  });
});

describe("follow-up time (giờ Việt Nam)", () => {
  it("round-trips local input and ISO", () => {
    expect(toVnLocalInput(new Date("2026-10-04T02:30:00Z").getTime())).toBe("2026-10-04T09:30");
    expect(vnLocalToIso("2026-10-12T09:30")).toBe("2026-10-12T09:30:00+07:00");
    expect(vnLocalToIso("")).toBeNull();
    expect(formatVnTime("2026-10-12T02:30:00Z")).toBe("09:30 12/10/2026");
  });

  it("presets", () => {
    const presets = followUpPresets(new Date("2026-10-04T02:30:00Z").getTime());
    expect(presets.map((p) => p.value)).toEqual(["2026-10-04T09:35", "2026-10-05T09:00", "2026-10-11T09:00"]);
  });
});

describe("escalation labels", () => {
  it("maps known and unknown reasons", () => {
    expect(escalationLabel("outside_window")).toContain("gọi điện");
    expect(escalationLabel("weird")).toBe(escalationLabel("other"));
    expect(escalationLabel(null)).toBeNull();
  });
});

describe("groupUpcoming", () => {
  const a = (id: string, seriesId: string | null) => ({ id, seriesId });

  it("keeps the next appointment apart and groups the rest of a series into one row", () => {
    const { next, groups } = groupUpcoming([a("1", "s"), a("2", "s"), a("3", null), a("4", "s"), a("5", "t")]);
    expect(next?.id).toBe("1");
    expect(groups.map((g) => g.map((x) => x.id))).toEqual([["2", "4"], ["3"], ["5"]]);
  });

  it("handles no appointments", () => {
    expect(groupUpcoming([])).toEqual({ next: null, groups: [] });
  });
});

describe("isOverdueBooking", () => {
  it("flags a booked appointment whose end time has passed", () => {
    expect(isOverdueBooking({ status: "booked", endAt: hours(-1) }, now)).toBe(true);
    expect(isOverdueBooking({ status: "confirmed", endAt: hours(-1) }, now)).toBe(true);
  });

  it("ignores finished, cancelled or still-running appointments", () => {
    expect(isOverdueBooking({ status: "done", endAt: hours(-1) }, now)).toBe(false);
    expect(isOverdueBooking({ status: "cancelled", endAt: hours(-1) }, now)).toBe(false);
    expect(isOverdueBooking({ status: "booked", endAt: hours(1) }, now)).toBe(false);
  });
});

describe("activePackageSummary", () => {
  it("sums remaining sessions of active packages only", () => {
    const pkgs = [
      { status: "active", remaining: 9, name: "Cổ vai gáy" },
      { status: "active", remaining: 3, name: "Lưng" },
      { status: "exhausted", remaining: 0, name: "Cũ" },
      { status: "paused", remaining: 5, name: "Bảo lưu" },
    ];
    expect(activePackageSummary(pkgs)).toEqual({ count: 2, remaining: 12, name: null });
    expect(activePackageSummary(pkgs.slice(0, 1))).toEqual({ count: 1, remaining: 9, name: "Cổ vai gáy" });
    expect(activePackageSummary([])).toEqual({ count: 0, remaining: 0, name: null });
  });
});

describe("customerDebt", () => {
  it("adds up what is still owed, skipping voided invoices", () => {
    const invoices = [
      { status: "paid", due: 0 },
      { status: "partially_paid", due: 250000 },
      { status: "open", due: 740000 },
      { status: "void", due: 550000 },
    ];
    expect(customerDebt(invoices)).toEqual({ invoices: 3, due: 990000, owing: 2 });
  });
});

describe("followUpTimes", () => {
  it("offers half-hour slots in opening hours and keeps an off-grid current time", () => {
    const base = followUpTimes();
    expect(base[0]).toBe("07:00");
    expect(base.at(-1)).toBe("21:30");
    expect(base).toHaveLength(30);
    const withCurrent = followUpTimes("15:17");
    expect(withCurrent).toHaveLength(31);
    expect(withCurrent.indexOf("15:17")).toBe(withCurrent.indexOf("15:00") + 1);
    expect(followUpTimes("09:00")).toHaveLength(30);
  });
});

describe("contactSourceLabel", () => {
  it("names each source in plain words, with the outreach reason when known", () => {
    expect(contactSourceLabel("zalo_oa")).toBe("Zalo OA");
    expect(contactSourceLabel("test")).toBe("Chat thử");
    expect(contactSourceLabel("outreach", "referral")).toBe("Dán SĐT · Khách giới thiệu");
    expect(contactSourceLabel("outreach", null)).toBe("Dán SĐT");
    expect(contactSourceLabel("zalo_oa", "customer")).toBe("Zalo OA");
    expect(contactSourceLabel("weird")).toBe("Nguồn khác");
  });
});

describe("countBySource", () => {
  it("counts customers per source", () => {
    expect(countBySource([{ source: "test" }, { source: "zalo_oa" }, { source: "test" }])).toEqual({ test: 2, zalo_oa: 1 });
  });
});
