import { describe, expect, it } from "vitest";
import { fitFontSize } from "./fit-text";

describe("fitFontSize", () => {
  it("chia bề ngang khung theo độ dài chuỗi, chặn trên/dưới", () => {
    expect(fitFontSize("170.338.000 đ", 44)).toBe("clamp(18px, calc(100cqi / 7.28), 44px)");
    expect(fitFontSize("12", 36, 20)).toBe("clamp(20px, calc(100cqi / 1.12), 36px)");
  });

  it("chuỗi rỗng không chia cho 0", () => {
    expect(fitFontSize("", 36)).toBe("clamp(18px, calc(100cqi / 0.56), 36px)");
  });
});
