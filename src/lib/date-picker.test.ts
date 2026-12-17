import { describe, expect, it } from "vitest";
import {
  calendarWeeks,
  formatDateLabel,
  inRange,
  keyStep,
  longDateLabel,
  monthInRange,
  monthTitle,
  shiftMonth,
  shiftMonthKeepDay,
  todayLocalKey,
  weekdayHeaders,
} from "./date-picker";

describe("date picker", () => {
  it("lays out a month in Monday-first weeks", () => {
    // 01/12/2026 là thứ ba → 1 ô trống (T2) trước ngày 1; tháng có 31 ngày → 5 tuần.
    const weeks = calendarWeeks(2026, 12);
    expect(weekdayHeaders).toEqual(["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);
    expect(weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks).toHaveLength(5);
    expect(weeks[4]).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null, null]);
    // 01/02/2027 là thứ hai → không ô trống, 28 ngày → đúng 4 tuần.
    expect(calendarWeeks(2027, 2)).toHaveLength(4);
  });

  it("moves between months and keeps the day when possible", () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonthKeepDay("2027-01-31", 1)).toBe("2027-02-28");
    expect(shiftMonthKeepDay("2026-12-15", -1)).toBe("2026-11-15");
  });

  it("steps with the keyboard", () => {
    expect(keyStep("2026-12-31", "ArrowRight")).toBe("2027-01-01");
    expect(keyStep("2026-12-01", "ArrowUp")).toBe("2026-11-24");
    expect(keyStep("2026-12-31", "PageDown")).toBe("2027-01-31");
    expect(keyStep("2026-12-31", "Enter")).toBeNull();
  });

  it("reads dates in Vietnamese", () => {
    expect(formatDateLabel("2026-12-02")).toBe("T4, 02/12/2026");
    expect(longDateLabel("2026-12-02")).toBe("Thứ tư, 2 tháng 12 năm 2026");
    expect(monthTitle({ year: 2026, month: 12 })).toBe("Tháng 12, 2026");
  });

  it("respects min and max", () => {
    expect(inRange("2026-12-02", "2026-12-01", "2026-12-31")).toBe(true);
    expect(inRange("2026-11-30", "2026-12-01")).toBe(false);
    expect(monthInRange({ year: 2026, month: 11 }, "2026-11-30")).toBe(true);
    expect(monthInRange({ year: 2026, month: 10 }, "2026-11-30")).toBe(false);
    expect(monthInRange({ year: 2027, month: 1 }, undefined, "2026-12-31")).toBe(false);
    expect(todayLocalKey(new Date(2026, 11, 2, 23, 0))).toBe("2026-12-02");
  });
});
