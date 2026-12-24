import { describe, expect, it } from "vitest";
import { batchTitle, reachLine, replyRate, reportParts, reportTotals, telegramStatus, type BatchReport } from "./zalo-outreach-report";

function report(patch: Partial<BatchReport> = {}): BatchReport {
  return {
    id: "b1",
    createdAt: "2026-12-12T01:15:00Z", // 08:15 giờ Việt Nam
    origin: "customer",
    referrerName: null,
    connectionIds: [],
    total: 20,
    reached: 15,
    replied: 6,
    converted: 2,
    waiting: 7,
    silent: 0,
    noZalo: 3,
    notYet: 2,
    declined: 2,
    other: 0,
    reportDueAt: "2026-12-13T01:15:00Z",
    reportSentAt: null,
    ...patch,
  };
}

describe("reportParts", () => {
  it("lists the three main boxes always, the rest only when non-zero, and adds up to the total", () => {
    const parts = reportParts(report());
    expect(parts.map((p) => [p.key, p.value])).toEqual([
      ["replied", 6],
      ["waiting", 7],
      ["toCall", 3],
      ["notYet", 2],
      ["declined", 2],
    ]);
    expect(parts.reduce((a, p) => a + p.value, 0)).toBe(20);
    expect(parts[0].hint).toBe("Khách tiềm năng, 2 đã đặt lịch / mua");
    expect(parts[2].hint).toBe("3 không có Zalo, 0 nhắn mà im lặng");
  });

  it("keeps the main boxes at zero for an empty batch", () => {
    const parts = reportParts(report({ total: 0, reached: 0, replied: 0, converted: 0, waiting: 0, noZalo: 0, notYet: 0, declined: 0 }));
    expect(parts.map((p) => p.key)).toEqual(["replied", "waiting", "toCall"]);
  });
});

describe("reachLine", () => {
  it("gives reached over total and the reply rate", () => {
    expect(reachLine(report())).toBe("Liên lạc được 15/20 số · tỷ lệ trả lời 40%");
  });

  it("has no rate before anyone is reached", () => {
    expect(reachLine({ total: 5, reached: 0, replied: 0 })).toBe("Chưa liên lạc được số nào trong 5 số");
    expect(reachLine({ total: 0, reached: 0, replied: 0 })).toBe("Đợt không còn số nào");
  });
});

describe("replyRate", () => {
  it("is replied over reached, rounded", () => {
    expect(replyRate({ reached: 3, replied: 1 })).toBe(33);
    expect(replyRate({ reached: 4, replied: 3 })).toBe(75);
    expect(replyRate({ reached: 2, replied: 0 })).toBe(0);
  });

  it("is null, not 0, before anyone is reached", () => {
    expect(replyRate({ reached: 0, replied: 0 })).toBeNull();
    expect(replyRate({ reached: null, replied: 2 })).toBeNull();
  });
});

describe("batchTitle", () => {
  it("shows paste time, source and count", () => {
    expect(batchTitle(report())).toBe("12/12 08:15 · Khách cũ · 20 số");
    expect(batchTitle(report({ origin: "referral", referrerName: " chị Lan " }))).toBe("12/12 08:15 · Khách giới thiệu (chị Lan) · 20 số");
  });
});

describe("telegramStatus", () => {
  const due = Date.parse("2026-12-13T01:15:00Z");

  it("says when it was sent", () => {
    expect(telegramStatus(report({ reportSentAt: "2026-12-13T01:20:00Z" }), true, due)).toBe("Đã báo Telegram 13/12 08:20");
  });

  it("explains a missing Telegram group", () => {
    expect(telegramStatus(report(), false, due - 1000)).toBe("Chưa nối Telegram, chỉ xem ở đây");
  });

  it("shows the planned time, then waiting, then too late", () => {
    expect(telegramStatus(report(), true, due - 60_000)).toBe("Báo Telegram lúc 13/12 08:15");
    expect(telegramStatus(report(), true, due + 60_000)).toBe("Sắp gửi Telegram (trong giờ được nhắn)");
    expect(telegramStatus(report(), true, due + 27 * 3_600_000)).toBe("Quá hạn, không gửi Telegram");
  });
});

describe("reportTotals", () => {
  it("adds batches up", () => {
    expect(reportTotals([report(), report({ total: 5, reached: 2, replied: 1, noZalo: 1, silent: 1 })])).toEqual({
      batches: 2,
      total: 25,
      reached: 17,
      replied: 7,
      toCall: 5,
    });
  });
});
