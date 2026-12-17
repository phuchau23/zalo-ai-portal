import { describe, expect, it } from "vitest";
import { defaultAppearance, parseAppearance } from "./appearance";

describe("kiểu giao diện", () => {
  it("đọc đúng hai kiểu đã lưu", () => {
    expect(parseAppearance("glass")).toBe("glass");
    expect(parseAppearance("classic")).toBe("classic");
  });

  it("chưa chọn hoặc giá trị lạ thì dùng mặc định", () => {
    expect(parseAppearance(null)).toBe(defaultAppearance);
    expect(parseAppearance(undefined)).toBe(defaultAppearance);
    expect(parseAppearance("dark")).toBe(defaultAppearance);
    expect(parseAppearance("")).toBe(defaultAppearance);
  });
});
