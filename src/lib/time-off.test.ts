import { describe, expect, it } from "vitest";
import { leaveLabel, leaveRange } from "./time-off";

// Giờ máy (test chạy theo múi giờ của máy): dựng mốc bằng new Date(y, m, d, h) để không phụ thuộc múi giờ.
const at = (d: number, h = 0) => new Date(2026, 11, d, h).toISOString(); // tháng 12/2026; 02/12 là thứ tư

describe("leaveRange", () => {
  it("covers whole days from midnight to the midnight after the last day", () => {
    expect(leaveRange("2026-12-02", "2026-12-04", "full")).toEqual({ fromAt: at(2), toAt: at(5) });
    expect(leaveRange("2026-12-02", "2026-12-02", "full")).toEqual({ fromAt: at(2), toAt: at(3) });
  });

  it("allows a half day only when it is a single day", () => {
    expect(leaveRange("2026-12-02", "2026-12-02", "morning")).toEqual({ fromAt: at(2), toAt: at(2, 12) });
    expect(leaveRange("2026-12-02", "2026-12-02", "afternoon")).toEqual({ fromAt: at(2, 12), toAt: at(3) });
    expect(leaveRange("2026-12-02", "2026-12-03", "morning")).toEqual({ fromAt: at(2), toAt: at(4) });
  });

  it("rejects missing dates and an end before the start", () => {
    expect(leaveRange("", "2026-12-02", "full")).toBeNull();
    expect(leaveRange("2026-12-04", "2026-12-02", "full")).toBeNull();
  });
});

describe("leaveLabel", () => {
  it("reads leave in days", () => {
    expect(leaveLabel(at(2), at(3))).toBe("Cả ngày T4 02/12");
    expect(leaveLabel(at(2), at(5))).toBe("T4 02/12 → T6 04/12 · 3 ngày");
    expect(leaveLabel(at(2), at(2, 12))).toBe("Buổi sáng T4 02/12");
    expect(leaveLabel(at(2, 12), at(3))).toBe("Buổi chiều T4 02/12");
  });

  it("falls back to exact times for odd ranges entered before", () => {
    expect(leaveLabel(at(2, 9), at(2, 15))).toContain("→");
    expect(leaveLabel(at(2, 9), at(2, 15))).not.toContain("ngày");
  });
});
