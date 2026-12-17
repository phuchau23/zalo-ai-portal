import { describe, expect, it } from "vitest";
import {
  actorLabel,
  appointmentHref,
  addDays,
  buildSeriesPlan,
  seriesCycleDays,
  seriesMaxSessions,
  seriesRowStatus,
  seriesSentence,
  firstSeriesDate,
  weekdayList,
  waitlistSummary,
  waitlistWindow,
  seriesTooLong,
  type SeriesOverride,
  canCancel,
  canReschedule,
  dateKeyOf,
  noSlotReason,
  unassignedNote,
  describeEventData,
  eventKindLabel,
  filterByName,
  formatDateTimeTz,
  formatDayLong,
  formatDayShort,
  formatTime,
  formatTimeRange,
  fromLocalInput,
  gridRange,
  gridSlots,
  groupSlots,
  isBriefPending,
  isDateKey,
  isTerminal,
  layoutBlocks,
  minutesOfDay,
  minutesToHHmm,
  nextStatuses,
  safeTimeZone,
  seriesErrorLabel,
  serviceNames,
  sourceLabel,
  splitByNow,
  statusBlockClass,
  statusDotClass,
  statusLabel,
  toLocalInput,
  tzOffsetMinutes,
  weekDays,
  weekStart,
} from "./appointments";

const vn = "Asia/Ho_Chi_Minh";

describe("labels", () => {
  it("translates status, source, event kind and actor; unknown falls back to the code", () => {
    expect(statusLabel("booked")).toEqual({ label: "Đã đặt", variant: "secondary" });
    expect(statusLabel("done").variant).toBe("success");
    expect(statusLabel("no_show").variant).toBe("destructive");
    expect(statusLabel("weird")).toEqual({ label: "weird", variant: "outline" });
    expect(sourceLabel("bot")).toBe("Bot đặt qua chat");
    expect(sourceLabel("walk_in")).toBe("Khách đến trực tiếp");
    expect(eventKindLabel("reminder_skipped")).toBe("Không nhắc được (khách chỉ có SĐT)");
    expect(eventKindLabel("brief_written")).toBe("AI đã tóm tắt");
    expect(actorLabel("customer")).toBe("Khách");
    expect(seriesErrorLabel("slot_unavailable")).toBe("Kín giờ");
    expect(seriesErrorLabel(null)).toBe("");
  });

  it("uses plain cards with a status dot, strikes through cancelled", () => {
    expect(statusBlockClass("cancelled")).toContain("line-through");
    expect(statusBlockClass("in_progress")).toContain("ring-2"); // đang làm: viền đậm, không nền pha màu
    expect(statusBlockClass("done")).toContain("bg-muted");
    expect(statusBlockClass("unknown")).toContain("bg-card");
    expect(statusDotClass("confirmed")).toContain("bg-primary");
    expect(statusDotClass("unknown")).toContain("muted-foreground");
  });
});

describe("status transitions", () => {
  it("marks terminal statuses", () => {
    expect(isTerminal("done")).toBe(true);
    expect(isTerminal("no_show")).toBe(true);
    expect(isTerminal("cancelled")).toBe(true);
    expect(isTerminal("booked")).toBe(false);
  });

  it("follows arrived → in_progress → done", () => {
    expect(nextStatuses("booked")).toEqual(["arrived", "no_show"]);
    expect(nextStatuses("confirmed")).toEqual(["arrived", "no_show"]);
    expect(nextStatuses("arrived")).toEqual(["in_progress", "done"]);
    expect(nextStatuses("in_progress")).toEqual(["done"]);
    expect(nextStatuses("done")).toEqual([]);
  });

  it("allows reschedule/cancel only before service starts", () => {
    expect(canReschedule("booked")).toBe(true);
    expect(canReschedule("arrived")).toBe(false);
    expect(canCancel("arrived")).toBe(true);
    expect(canCancel("done")).toBe(false);
  });
});

describe("time zone helpers", () => {
  it("falls back to Vietnam for invalid zones", () => {
    expect(safeTimeZone("Not/AZone")).toBe(vn);
    expect(safeTimeZone("")).toBe(vn);
    expect(safeTimeZone("Asia/Bangkok")).toBe("Asia/Bangkok");
  });

  it("computes the offset", () => {
    expect(tzOffsetMinutes(vn, new Date("2026-10-15T02:30:00Z"))).toBe(420);
    expect(tzOffsetMinutes("UTC", new Date("2026-10-15T02:30:00Z"))).toBe(0);
  });

  it("converts to and from datetime-local strings in the business zone", () => {
    expect(toLocalInput("2026-10-15T02:30:00Z", vn)).toBe("2026-10-15T09:30");
    expect(toLocalInput("2026-10-14T17:00:00Z", vn)).toBe("2026-10-15T00:00");
    expect(fromLocalInput("2026-10-15T09:30", vn)).toBe("2026-10-15T09:30:00+07:00");
    expect(fromLocalInput("2026-10-15T09:30", "UTC")).toBe("2026-10-15T09:30:00+00:00");
    expect(fromLocalInput("2026-01-15T09:30", "America/New_York")).toBe("2026-01-15T09:30:00-05:00");
    expect(fromLocalInput("nope", vn)).toBeNull();
    expect(fromLocalInput("", vn)).toBeNull();
  });

  it("round-trips", () => {
    const iso = fromLocalInput("2026-10-15T14:45", vn);
    expect(iso).not.toBeNull();
    expect(toLocalInput(iso!, vn)).toBe("2026-10-15T14:45");
  });

  it("formats time, range and date-time", () => {
    expect(formatTime("2026-10-15T02:05:00Z", vn)).toBe("09:05");
    expect(formatTime(null, vn)).toBe("");
    expect(formatTimeRange("2026-10-15T02:00:00Z", "2026-10-15T03:30:00Z", vn)).toBe("09:00 – 10:30");
    expect(formatDateTimeTz("2026-10-15T02:05:00Z", vn)).toBe("09:05 15/10/2026");
    expect(dateKeyOf("2026-10-14T17:30:00Z", vn)).toBe("2026-10-15");
    expect(minutesOfDay("2026-10-15T02:30:00Z", vn)).toBe(570);
  });
});

describe("date keys", () => {
  it("validates and adds days", () => {
    expect(isDateKey("2026-10-15")).toBe(true);
    expect(isDateKey("2026-13-45")).toBe(false);
    expect(isDateKey("abc")).toBe(false);
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("builds Monday-first weeks", () => {
    // 2026-10-15 là thứ năm
    expect(weekStart("2026-10-15")).toBe("2026-10-12");
    expect(weekStart("2026-10-18")).toBe("2026-10-12"); // chủ nhật thuộc tuần bắt đầu 12/10
    expect(weekDays("2026-10-15")).toEqual(["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16", "2026-10-17", "2026-10-18"]);
  });

  it("formats day labels", () => {
    expect(formatDayShort("2026-10-15")).toBe("T5 15/10");
    expect(formatDayShort("2026-10-18")).toBe("CN 18/10");
    expect(formatDayLong("2026-10-15")).toBe("Thứ năm, 15/10/2026");
  });
});

describe("grid", () => {
  it("spans earliest open to latest close rounded to hours, fallback 08–20", () => {
    expect(gridRange([{ openTime: "08:30", closeTime: "17:00" }, { openTime: "09:00", closeTime: "21:30" }])).toEqual({ startMinutes: 480, endMinutes: 1320 });
    expect(gridRange([])).toEqual({ startMinutes: 480, endMinutes: 1200 });
    expect(gridRange(null)).toEqual({ startMinutes: 480, endMinutes: 1200 });
  });

  it("lists slots and formats minutes", () => {
    expect(gridSlots({ startMinutes: 480, endMinutes: 600 }, 30)).toEqual([480, 510, 540, 570]);
    expect(gridSlots({ startMinutes: 480, endMinutes: 540 }, 0)).toEqual([480, 510]);
    expect(minutesToHHmm(570)).toBe("09:30");
  });

  it("positions blocks as percentages and clips to the grid", () => {
    const range = { startMinutes: 480, endMinutes: 1200 }; // 08:00–20:00 = 720 phút
    const blocks = layoutBlocks(
      [
        { id: "a", startAt: "2026-10-15T02:00:00Z", endAt: "2026-10-15T03:00:00Z" }, // 09:00–10:00
        { id: "b", startAt: "2026-10-14T23:00:00Z", endAt: "2026-10-15T01:30:00Z" }, // 06:00–08:30 → cắt còn 08:00–08:30
        { id: "c", startAt: "2026-10-15T14:00:00Z", endAt: "2026-10-15T15:00:00Z" }, // 21:00–22:00 → ngoài lưới
      ],
      range,
      vn,
    );
    expect(blocks).toEqual([
      { id: "a", top: 8.33, height: 8.33 },
      { id: "b", top: 0, height: 4.17 },
    ]);
  });

  it("keeps a minimum height for very short blocks", () => {
    const blocks = layoutBlocks([{ id: "x", startAt: "2026-10-15T02:00:00Z", endAt: "2026-10-15T02:05:00Z" }], { startMinutes: 0, endMinutes: 1440 }, vn);
    expect(blocks[0].height).toBe(2);
  });
});

describe("helpers", () => {
  it("joins service names", () => {
    expect(serviceNames([{ name: "Massage" }, { name: "Gội đầu" }])).toBe("Massage, Gội đầu");
  });

  it("groups availability slots by start time", () => {
    const groups = groupSlots([
      { staffMemberId: "s2", staffName: "Lan", startAt: "2026-10-15T03:00:00Z" },
      { staffMemberId: "s1", staffName: "Hoa", startAt: "2026-10-15T02:00:00Z" },
      { staffMemberId: "s2", staffName: "Lan", startAt: "2026-10-15T02:00:00Z" },
      { staffMemberId: "s2", staffName: "Lan", startAt: "2026-10-15T02:00:00.000Z" },
    ]);
    expect(groups.map((g) => g.startAt)).toEqual(["2026-10-15T02:00:00.000Z", "2026-10-15T03:00:00.000Z"]);
    expect(groups[0].staff.map((s) => s.name)).toEqual(["Hoa", "Lan"]);
  });

  it("knows when the AI brief is still being written", () => {
    const now = Date.parse("2026-10-15T02:10:00Z");
    expect(isBriefPending({ source: "bot", aiBrief: null }, "2026-10-15T02:08:00Z", now)).toBe(true);
    expect(isBriefPending({ source: "bot", aiBrief: null }, "2026-10-15T01:00:00Z", now)).toBe(false);
    expect(isBriefPending({ source: "staff", aiBrief: null }, "2026-10-15T02:08:00Z", now)).toBe(false);
    expect(isBriefPending({ source: "bot", aiBrief: "đã có" }, "2026-10-15T02:08:00Z", now)).toBe(false);
    expect(isBriefPending({ source: "bot", aiBrief: null }, null, now)).toBe(false);
  });

  it("splits upcoming and past, limiting past", () => {
    const now = Date.parse("2026-10-15T00:00:00Z");
    const list = Array.from({ length: 8 }, (_, i) => ({ startAt: `2026-10-0${i + 1}T00:00:00Z` })).concat([{ startAt: "2026-10-20T00:00:00Z" }, { startAt: "2026-10-16T00:00:00Z" }]);
    const { upcoming, past } = splitByNow(list, now, 5);
    expect(upcoming.map((a) => a.startAt)).toEqual(["2026-10-16T00:00:00Z", "2026-10-20T00:00:00Z"]);
    expect(past).toHaveLength(5);
    expect(past[0].startAt).toBe("2026-10-08T00:00:00Z");
  });
});

describe("filterByName", () => {
  const items = [{ name: "Chăm sóc phục hồi tim mạch 10 buổi" }, { name: "Đắp thuốc thảo dược" }, { name: "Massage cổ vai gáy" }];

  it("matches every typed word without accents, in any order", () => {
    expect(filterByName(items, "cham soc tim").map((i) => i.name)).toEqual(["Chăm sóc phục hồi tim mạch 10 buổi"]);
    expect(filterByName(items, "duoc dap").map((i) => i.name)).toEqual(["Đắp thuốc thảo dược"]);
    expect(filterByName(items, "VAI")).toHaveLength(1);
  });

  it("keeps everything for an empty query and nothing for no match", () => {
    expect(filterByName(items, "  ")).toHaveLength(3);
    expect(filterByName(items, "nối mi")).toEqual([]);
  });
});

describe("describeEventData", () => {
  const names = (id: string) => (id === "s1" ? "Chị Mai" : null);

  it("turns raw event JSON into a readable line", () => {
    expect(describeEventData('{"source":"staff","start":"2026-11-29T08:00:00+00:00","staff":null}', "Asia/Ho_Chi_Minh", names)).toBe(
      `Hẹn ${formatDateTimeTz("2026-11-29T08:00:00+00:00", "Asia/Ho_Chi_Minh")} · Nhân viên: tự xếp · Nguồn: Nhân viên đặt`,
    );
    expect(describeEventData('{"staff":"s1","resource":null}', "Asia/Ho_Chi_Minh", names)).toBe("Nhân viên: Chị Mai");
    expect(describeEventData('{"kind":"reminder2"}', "Asia/Ho_Chi_Minh", names)).toBe("Nhắc lần 2");
  });

  it("hides unknown keys, empty values and broken JSON instead of showing them raw", () => {
    expect(describeEventData('{"reason":null,"foo":1}', "Asia/Ho_Chi_Minh", names)).toBeNull();
    expect(describeEventData("not json", "Asia/Ho_Chi_Minh", names)).toBeNull();
    expect(describeEventData(null, "Asia/Ho_Chi_Minh", names)).toBeNull();
  });
});

describe("noSlotReason", () => {
  const staff = [
    { id: "lan", displayName: "Lan", serviceIds: ["cvg"] },
    { id: "mai", displayName: "Mai", serviceIds: [] },
  ];

  it("explains a chosen technician who does not do the service or is busy", () => {
    expect(noSlotReason(["tay"], "lan", staff)).toBe("Lan chưa làm dịch vụ đã chọn. Chọn người khác hoặc “Tự xếp”.");
    expect(noSlotReason(["cvg"], "lan", staff)).toContain("Lan không còn giờ trống ngày này");
  });

  it("has no special reason when nobody is chosen (booking still works without a technician)", () => {
    expect(noSlotReason(["tay"], null, [staff[0]])).toBeNull();
    expect(noSlotReason(["tay"], null, [])).toBeNull();
  });

  it("notes unassigned bookings only when the branch has technicians but none is free", () => {
    const free = [{ startAt: "a", staff: [{ id: null, name: null }] }];
    expect(unassignedNote(free, null, 1)).toContain("Chưa xếp người");
    expect(unassignedNote(free, null, 0)).toBeNull(); // chi nhánh không dùng kỹ thuật viên
    expect(unassignedNote(free, "lan", 1)).toBeNull();
    expect(unassignedNote([{ startAt: "a", staff: [{ id: "mai", name: "Mai" }] }], null, 1)).toBeNull();
  });
});

describe("series plan", () => {
  // 2026-12-01 là thứ ba (dow 2).
  const plan = (o: Partial<Parameters<typeof buildSeriesPlan>[0]>) =>
    buildSeriesPlan({ startDate: "2026-12-01", time: "09:00", weekdays: [2], cycle: "weekly", total: 4, overrides: {}, ...o });
  const dates = (o: Partial<Parameters<typeof buildSeriesPlan>[0]>) => plan(o).rows.map((r) => r.date);

  it("starts on the first chosen weekday from the start date, nothing is locked", () => {
    expect(dates({})).toEqual(["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22"]);
    expect(dates({ weekdays: [2, 5] })).toEqual(["2026-12-01", "2026-12-04", "2026-12-08", "2026-12-11"]); // T3 + T6
    // Bỏ T3 (thứ của ngày bắt đầu), chỉ chọn T2 + T5 → buổi đầu là T5 03/12.
    expect(dates({ weekdays: [1, 4] })).toEqual(["2026-12-03", "2026-12-07", "2026-12-10", "2026-12-14"]);
    expect(firstSeriesDate("2026-12-01", [1, 4], "weekly")).toBe("2026-12-03");
    expect(firstSeriesDate("2026-12-01", [], "weekly")).toBeNull();
    expect(dates({ weekdays: [] })).toEqual([]);
  });

  it("skips every other week from the first session's week; monthly keeps the day of month", () => {
    expect(dates({ weekdays: [2, 4], cycle: "biweekly" })).toEqual(["2026-12-01", "2026-12-03", "2026-12-15", "2026-12-17"]);
    expect(dates({ startDate: "2027-01-31", cycle: "monthly", total: 3 })).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(firstSeriesDate("2026-12-15", [], "monthly")).toBe("2026-12-15");
  });

  it("lists dates before a time is picked", () => {
    const { rows } = plan({ time: "" });
    expect(rows.map((r) => [r.date, r.time, r.duplicate])).toEqual([
      ["2026-12-01", "", false],
      ["2026-12-08", "", false],
      ["2026-12-15", "", false],
      ["2026-12-22", "", false],
    ]);
  });

  it("applies per-session moves (first session too) and refills removed sessions at the end", () => {
    const overrides: Record<string, SeriesOverride> = {
      "2026-12-01": { date: "2026-12-01", time: "10:00" },
      "2026-12-08": { date: "2026-12-08", time: "09:30" },
      "2026-12-15": "removed",
    };
    const { rows, removed } = plan({ total: 3, overrides });
    expect(rows.map((r) => [r.date, r.time, r.edited])).toEqual([
      ["2026-12-01", "10:00", true],
      ["2026-12-08", "09:30", true],
      ["2026-12-22", "09:00", false], // bù cho buổi 15/12 đã bỏ
    ]);
    expect(removed).toEqual(["2026-12-15"]);
  });

  it("sorts moved sessions by real time and flags duplicates; an override equal to the rule is not an edit", () => {
    const { rows } = plan({ total: 3, overrides: { "2026-12-15": { date: "2026-12-07", time: "18:00" }, "2026-12-08": { date: "2026-12-08", time: "09:00" } } });
    expect(rows.map((r) => r.date)).toEqual(["2026-12-01", "2026-12-07", "2026-12-08"]);
    expect(rows.map((r) => r.edited)).toEqual([false, true, false]);
    const clash = plan({ total: 2, overrides: { "2026-12-08": { date: "2026-12-01", time: "09:00" } } }).rows;
    expect(clash.map((r) => r.duplicate)).toEqual([true, true]);
  });

  it("reads back the plan as one sentence, caps sessions and span", () => {
    expect(weekdayList([0, 5, 1])).toBe("T2, T6, CN");
    expect(seriesSentence(plan({ weekdays: [2, 5] }).rows, [2, 5], "weekly", "09:00")).toBe("T3, T6 hằng tuần · 09:00 · 4 buổi · T3 01/12 → T6 11/12 (khoảng 2 tuần)");
    expect(seriesSentence(plan({ cycle: "monthly", total: 3, time: "" }).rows, [], "monthly", "")).toBe("Ngày 01 hằng tháng · 3 buổi · T3 01/12 → T2 01/02");
    expect(seriesSentence([], [], "weekly", "09:00")).toBe("");
    expect([seriesMaxSessions("weekly"), seriesMaxSessions("biweekly"), seriesMaxSessions("monthly")]).toEqual([24, 24, 12]);
    expect([seriesCycleDays("weekly"), seriesCycleDays("biweekly"), seriesCycleDays("monthly")]).toEqual([7, 14, 30]);
    expect(seriesTooLong(plan({ cycle: "monthly", total: 12 }).rows)).toBe(false);
    expect(seriesTooLong(plan({ total: 2, overrides: { "2026-12-08": { date: "2028-01-01", time: "09:00" } } }).rows)).toBe(true);
  });

  it("checks a session against that day's free slots", () => {
    const slots = [
      { staffMemberId: "lan", startAt: "2026-12-08T02:00:00Z" }, // 09:00 giờ VN
      { staffMemberId: "mai", startAt: "2026-12-08T02:30:00Z" },
    ];
    expect(seriesRowStatus(undefined, null, "09:00", vn)).toBe("loading");
    expect(seriesRowStatus(null, null, "09:00", vn)).toBe("error");
    expect(seriesRowStatus([], null, "09:00", vn)).toBe("closed");
    expect(seriesRowStatus(slots, null, "09:30", vn)).toBe("free");
    expect(seriesRowStatus(slots, "lan", "09:30", vn)).toBe("busy");
    expect(seriesRowStatus(slots, "lan", "09:00", vn)).toBe("free");
    expect(seriesRowStatus(slots, "hoa", "09:00", vn)).toBe("closed");
  });
});

describe("waitlist window", () => {
  // 2026-12-02 là thứ tư.
  it("limits one day to a part of the day, several days to any time", () => {
    expect(waitlistWindow("2026-12-02", "1", "afternoon")).toEqual({ from: "2026-12-02T12:00", to: "2026-12-02T17:00" });
    expect(waitlistWindow("2026-12-02", "1", "all")).toEqual({ from: "2026-12-02T00:00", to: "2026-12-02T23:59" });
    expect(waitlistWindow("2026-12-02", "7", "morning")).toEqual({ from: "2026-12-02T00:00", to: "2026-12-08T23:59" });
  });

  it("reads back in plain words", () => {
    expect(waitlistSummary("2026-12-02", "1", "afternoon")).toBe("Chiều T4 02/12 (12:00–17:00)");
    expect(waitlistSummary("2026-12-02", "1", "all")).toBe("Cả ngày T4 02/12");
    expect(waitlistSummary("2026-12-02", "3", "evening")).toBe("Từ T4 02/12 đến T6 04/12, giờ nào cũng được");
  });
});

describe("appointmentHref", () => {
  it("opens the right day and branch and asks the page to focus the appointment", () => {
    const href = appointmentHref({ id: "a1", startAt: "2026-12-01T17:30:00Z", branchId: "b1", status: "booked" }, "Asia/Ho_Chi_Minh");
    expect(href).toBe("/appointments?date=2026-12-02&focus=a1&branch=b1");
  });

  it("shows cancelled appointments so the focused one is on the grid", () => {
    expect(appointmentHref({ id: "a2", startAt: "2026-12-02T02:00:00Z", branchId: "b1", status: "cancelled" }, "Asia/Ho_Chi_Minh")).toContain("&cancelled=1");
  });
});
