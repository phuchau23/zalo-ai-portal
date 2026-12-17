import { describe, expect, it } from "vitest";
import {
  aboveAdvisory,
  advisoryFor,
  alwaysOnRules,
  brakeInfo,
  initialCustomValues,
  modeLabel,
  needsRiskConfirm,
  newNickLine,
  nextSendLabel,
  parseLimit,
  proxyLine,
  ratePercent,
  ratesInfo,
  safeToday,
  safetyModel,
  usagePercent,
  usageRows,
  type PacingBounds,
} from "./zalo-pacing";

describe("ratesInfo (7-day rates)", () => {
  it("rounds percentages and handles a zero denominator", () => {
    expect(ratePercent(12, 20)).toBe(60);
    expect(ratePercent(1, 3)).toBe(33);
    expect(ratePercent(2, 0)).toBe(0);
  });

  it("shows acceptance and refusal with percentages once there are 20 contacts", () => {
    const info = ratesInfo({ invites: 20, accepted: 12, firstMessages: 5, negatives: 1 });
    expect(info.line).toBe("7 ngày qua: 12/20 người chấp nhận kết bạn (60%), 1/25 từ chối (4%)");
    expect(info.enough).toBe(true);
    expect(info.note).toBeNull();
    expect(info.band?.label).toBe("Trong mức bình thường");
  });

  it("omits the acceptance part when no invite was sent", () => {
    expect(ratesInfo({ invites: 0, accepted: 0, firstMessages: 20, negatives: 2 }).line).toBe("7 ngày qua: 2/20 từ chối (10%)");
  });

  it("shows raw counts and the not-enough note below 20 contacts", () => {
    const info = ratesInfo({ invites: 10, accepted: 1, firstMessages: 9, negatives: 6 });
    expect(info.enough).toBe(false);
    expect(info.line).toBe("7 ngày qua: mời kết bạn 10 người (1 chấp nhận), nhắn chào 9 người, 6 từ chối");
    expect(info.note).toContain("Chưa đủ 20 lượt để phanh tự động đánh giá");
    expect(info.band).toBeNull();
    expect(ratesInfo({ invites: 0, accepted: 0, firstMessages: 0, negatives: 0 }).line).toBe("7 ngày qua: chưa mời kết bạn hay nhắn chào ai");
  });

  it("hints the brake band from the plan thresholds", () => {
    // Từ chối: 15% → chậm lại, 30% → dừng nhắn trước (so trên tỷ lệ thật).
    expect(ratesInfo({ invites: 0, accepted: 0, firstMessages: 20, negatives: 3 }).band?.label).toContain("Chậm lại");
    expect(ratesInfo({ invites: 0, accepted: 0, firstMessages: 20, negatives: 2 }).band?.tone).toBe("success");
    const pause = ratesInfo({ invites: 10, accepted: 5, firstMessages: 10, negatives: 6 }).band;
    expect(pause?.label).toContain("Dừng nhắn trước");
    expect(pause?.tone).toBe("destructive");
    // Chấp nhận < 20% chỉ tính khi đã mời ≥ 20 người.
    expect(ratesInfo({ invites: 20, accepted: 3, firstMessages: 0, negatives: 0 }).band?.label).toContain("dưới 20% người chấp nhận");
    expect(ratesInfo({ invites: 19, accepted: 0, firstMessages: 1, negatives: 0 }).band?.tone).toBe("success");
  });
});

const bounds: PacingBounds = {
  maxInvitesPerDay: 20,
  maxNewContactsPerDay: 40,
  maxMessagesPerDay: 300,
  safeInvitesPerDay: 10,
  safeNewContactsPerDay: 20,
  safeMessagesPerDay: 200,
};

describe("advisory thresholds", () => {
  it("is stricter on invites for a new nick", () => {
    expect(advisoryFor("invitesPerDay", true).max).toBe(5);
    expect(advisoryFor("invitesPerDay", false).max).toBe(10);
    expect(aboveAdvisory("invitesPerDay", 6, true)).toBe(true);
    expect(aboveAdvisory("invitesPerDay", 6, false)).toBe(false);
    expect(aboveAdvisory("invitesPerDay", 11, false)).toBe(true);
  });

  it("warns above 20 new people and 200 messages", () => {
    expect(aboveAdvisory("newContactsPerDay", 20, false)).toBe(false);
    expect(aboveAdvisory("newContactsPerDay", 21, false)).toBe(true);
    expect(aboveAdvisory("messagesPerDay", 200, true)).toBe(false);
    expect(aboveAdvisory("messagesPerDay", 201, true)).toBe(true);
    expect(advisoryFor("messagesPerDay", false).warning).toContain("chuyển cho nhân viên");
  });
});

describe("parseLimit", () => {
  it("accepts integers within the ceiling", () => {
    expect(parseLimit("invitesPerDay", " 7 ", 20)).toEqual({ ok: true, value: 7 });
    expect(parseLimit("invitesPerDay", "0", 20)).toEqual({ ok: true, value: 0 });
  });

  it("rejects empty, non-numeric, above-ceiling and zero messages", () => {
    expect(parseLimit("invitesPerDay", "", 20).ok).toBe(false);
    expect(parseLimit("invitesPerDay", "5.5", 20).ok).toBe(false);
    const over = parseLimit("newContactsPerDay", "41", 40);
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toContain("40");
    expect(parseLimit("messagesPerDay", "0", 300).ok).toBe(false);
  });
});

describe("initialCustomValues", () => {
  it("prefers saved custom numbers, else safe defaults, clamped to the ceiling", () => {
    expect(initialCustomValues({}, bounds)).toEqual({ invitesPerDay: 10, newContactsPerDay: 20, messagesPerDay: 200 });
    expect(initialCustomValues({ customInvitesPerDay: 4, customNewContactsPerDay: 99, customMessagesPerDay: null }, bounds)).toEqual({
      invitesPerDay: 4,
      newContactsPerDay: 40,
      messagesPerDay: 200,
    });
  });
});

describe("needsRiskConfirm", () => {
  it("asks when moving from safe to custom", () => {
    expect(needsRiskConfirm({ mode: "safe", autoBrake: true }, { mode: "custom", autoBrake: true })).toBe(true);
  });

  it("asks when turning the brake off, not when already off or staying safe", () => {
    expect(needsRiskConfirm({ mode: "custom", autoBrake: true }, { mode: "custom", autoBrake: false })).toBe(true);
    expect(needsRiskConfirm({ mode: "custom", autoBrake: false }, { mode: "custom", autoBrake: false })).toBe(false);
    expect(needsRiskConfirm({ mode: "custom", autoBrake: true }, { mode: "custom", autoBrake: true })).toBe(false);
    expect(needsRiskConfirm({ mode: "custom", autoBrake: false }, { mode: "safe", autoBrake: true })).toBe(false);
  });
});

describe("safety card", () => {
  it("lists six always-on rules with the ceiling", () => {
    const rules = alwaysOnRules(bounds);
    expect(rules).toHaveLength(6);
    expect(rules[5]).toContain("20 lời mời");
    expect(alwaysOnRules(null)[5]).toBe("Không vượt trần hệ thống.");
  });

  it("describes the brake level in plain words", () => {
    expect(brakeInfo({ level: "normal", mode: "safe", autoBrake: true }).label).toBe("Bình thường");
    const slow = brakeInfo({ level: "slow", reason: "accept_rate", mode: "safe", autoBrake: false });
    expect(slow.label).toBe("Chậm lại");
    expect(slow.text).toContain("ít người chấp nhận");
    const paused = brakeInfo({ level: "paused", reason: "negative_rate", pausedUntil: "2026-11-16T03:00:00Z", mode: "custom", autoBrake: true });
    expect(paused.label).toBe("Dừng nhắn trước");
    expect(paused.tone).toBe("destructive");
    expect(paused.text).toContain("16/11");
    expect(paused.text).toContain("vẫn trả lời khách");
  });

  it("says the brake is off in custom mode without auto brake", () => {
    const off = brakeInfo({ level: "slow", mode: "custom", autoBrake: false });
    expect(off.brakeOn).toBe(false);
    expect(off.label).toBe("Phanh đang tắt");
  });

  it("shows the new-nick step with the date of the next step", () => {
    expect(newNickLine(1, "2026-11-13T02:00:00Z")).toBe("Nick mới tuần 1: tối đa 3 lời mời/ngày, lên 5 từ 20/11");
    expect(newNickLine(2, "2026-11-06T02:00:00Z")).toBe("Nick mới tuần 2: tối đa 5 lời mời/ngày, lên mức đầy đủ từ 20/11");
    expect(newNickLine(1, null)).toBe("Nick mới tuần 1: tối đa 3 lời mời/ngày");
    expect(newNickLine(null, "2026-11-01T00:00:00Z")).toBeNull();
  });

  it("labels the private IP state", () => {
    expect(proxyLine("active").text).toBe("IP riêng: đang hoạt động");
    expect(proxyLine("failing").text).toBe("IP riêng: đang lỗi — Remi đang xử lý");
    expect(proxyLine("none").text).toBe("IP riêng: chưa có");
    expect(proxyLine(undefined).state).toBe("none");
  });

  it("builds usage rows and bar percentages", () => {
    const rows = usageRows(
      { invitesPerDay: 10, newContactsPerDay: 20, messagesPerDay: 200, messagesPerHour: 60, findUserPerDay: 30, newNickWeek: null },
      { invites: 10, newContacts: 5, messages: 0, findUser: 2 },
    );
    expect(rows.map((r) => r.percent)).toEqual([100, 25, 0]);
    expect(rows[0].full).toBe(true);
    expect(usagePercent(3, 0)).toBe(100);
    expect(usagePercent(0, 0)).toBe(0);
    expect(usagePercent(50, 10)).toBe(100);
  });

  it("computes safe-mode numbers by nick age", () => {
    expect(safeToday(1, bounds)).toEqual({ invitesPerDay: 3, newContactsPerDay: 20, messagesPerDay: 200 });
    expect(safeToday(2, bounds).invitesPerDay).toBe(5);
    expect(safeToday(null, bounds).invitesPerDay).toBe(10);
  });

  it("merges the nick and the outreach summary into one safety model", () => {
    const limits = { invitesPerDay: 3, newContactsPerDay: 20, messagesPerDay: 200, messagesPerHour: 60, findUserPerDay: 30, newNickWeek: 1 };
    const usage = { invites: 1, newContacts: 2, messages: 3, findUser: 0 };
    const nick = {
      id: "n1",
      name: "Spa Hoa",
      createdAt: "2026-11-12T00:00:00Z",
      personal: {
        listenerState: "connected",
        lastStateCode: null,
        listenerStateChangedAt: null,
        lastSeenAt: null,
        treatFriendsAsCustomers: false,
        staffPauseMinutes: 30,
        pendingPeers: 0,
        pacingMode: "custom",
        autoBrake: false,
        outreachLevel: "slow",
        outreachLevelReason: "accept_rate",
        proxy: "active",
        limits,
        usage,
        rates7d: { invites: 4, accepted: 2, firstMessages: 3, negatives: 0 },
      },
    };
    const model = safetyModel(nick, { connectionId: "n1", nickName: "Spa Hoa", limits, usage, queued: 12, etaDays: 1, level: "slow", nextSendAt: "2026-11-16T01:00:00Z" });
    expect(model).toMatchObject({ mode: "custom", autoBrake: false, level: "slow", levelReason: "accept_rate", proxy: "active", queued: 12, etaDays: 1, nextSendAt: "2026-11-16T01:00:00Z" });
    expect(model?.connectedAt).toBe("2026-11-12T00:00:00Z");
    expect(model?.rates).toEqual({ invites: 4, accepted: 2, firstMessages: 3, negatives: 0 });
    expect(safetyModel(null, null)).toBeNull();
    expect(safetyModel(null, { connectionId: "n2", nickName: null, limits, usage, queued: 0, etaDays: 0, level: "normal", nextSendAt: null })?.nickName).toBe("Nick Zalo");
  });

  it("says when an out-of-hours queue starts again (Vietnam time)", () => {
    // 08:00 VN = 01:00Z. Lúc 23:30 VN hôm trước → "mai"; lúc 06:00 VN cùng ngày → không có "mai".
    expect(nextSendLabel("2026-11-16T01:00:00Z", new Date("2026-11-15T16:30:00Z"))).toBe("Bắt đầu lúc 08:00 mai");
    expect(nextSendLabel("2026-11-16T01:00:00Z", new Date("2026-11-15T23:00:00Z"))).toBe("Bắt đầu lúc 08:00");
  });

  it("names the mode", () => {
    expect(modeLabel("custom")).toBe("Tùy chỉnh");
    expect(modeLabel("safe")).toBe("An toàn");
    expect(modeLabel("weird")).toBe("An toàn");
  });
});
