import { describe, expect, it } from "vitest";
import { formatBytes, formatFieldValue, formatMoney, formatVnDayMonth, formatVnDayTime } from "./format";

describe("Vietnam day formats", () => {
  it("uses Vietnam time and a slash between day and month", () => {
    expect(formatVnDayMonth("2026-11-19T18:00:00Z")).toBe("20/11");
    expect(formatVnDayTime("2026-11-16T03:05:00Z")).toBe("16/11 10:05");
    expect(formatVnDayTime(Date.parse("2026-01-01T00:00:00Z"))).toBe("01/01 07:00");
    expect(formatVnDayMonth("nope")).toBe("");
  });
});

describe("format", () => {
  it("formats VND", () => {
    expect(formatMoney(450000).replace(/\s/g, " ")).toBe("450.000 đ");
    expect(formatMoney("13000000").replace(/\s/g, " ")).toBe("13.000.000 đ");
    expect(formatMoney(null)).toBe("Liên hệ");
  });

  it("formats field values by type", () => {
    expect(formatFieldValue("money", "490000").replace(/\s/g, " ")).toBe("490.000 đ");
    expect(formatFieldValue("number", "60")).toBe("60");
    expect(formatFieldValue("text", null)).toBe("(trống)");
  });

  it("formats bytes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});
