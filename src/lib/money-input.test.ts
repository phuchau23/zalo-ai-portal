import { describe, expect, it } from "vitest";
import { caretAfterDigits, digitsBefore, formatMoneyDigits, MONEY_MAX_DIGITS, moneyDigits } from "./money-input";

describe("moneyDigits", () => {
  it("keeps only digits from typed or pasted text", () => {
    expect(moneyDigits("1.000.000")).toBe("1000000");
    expect(moneyDigits("1,000,000 đ")).toBe("1000000");
    expect(moneyDigits(" 550 000đ ")).toBe("550000");
    expect(moneyDigits("abc")).toBe("");
    expect(moneyDigits("")).toBe("");
  });

  it("drops leading zeros but keeps a single zero", () => {
    expect(moneyDigits("01")).toBe("1");
    expect(moneyDigits("000")).toBe("0");
    expect(moneyDigits("0")).toBe("0");
  });

  it("ignores the minus sign unless negatives are allowed", () => {
    expect(moneyDigits("-50.000")).toBe("50000");
    expect(moneyDigits("-50.000", true)).toBe("-50000");
    expect(moneyDigits("−50.000", true)).toBe("-50000");
    expect(moneyDigits("-", true)).toBe("-");
    expect(moneyDigits("5-0", true)).toBe("50");
  });

  it("caps the number of digits", () => {
    expect(moneyDigits("9".repeat(20))).toHaveLength(MONEY_MAX_DIGITS);
  });
});

describe("formatMoneyDigits", () => {
  it("groups thousands with dots, Vietnamese style", () => {
    expect(formatMoneyDigits("0")).toBe("0");
    expect(formatMoneyDigits("999")).toBe("999");
    expect(formatMoneyDigits("1000")).toBe("1.000");
    expect(formatMoneyDigits("10000")).toBe("10.000");
    expect(formatMoneyDigits("1500000")).toBe("1.500.000");
    expect(formatMoneyDigits("13000000")).toBe("13.000.000");
  });

  it("handles empty, minus-only and negative values", () => {
    expect(formatMoneyDigits("")).toBe("");
    expect(formatMoneyDigits("-")).toBe("-");
    expect(formatMoneyDigits("-50000")).toBe("-50.000");
  });

  it("uses only the whole part of a decimal number string", () => {
    expect(formatMoneyDigits("666666.67")).toBe("666.666");
  });
});

describe("caret helpers", () => {
  it("counts digits before the caret, skipping dots", () => {
    expect(digitsBefore("1.000.000", 0)).toBe(0);
    expect(digitsBefore("1.000.000", 2)).toBe(1);
    expect(digitsBefore("1.000.000", 5)).toBe(4);
  });

  it("puts the caret right after the same digit once dots move", () => {
    // Gõ "1" vào giữa "10000" (thành "101000" → "101.000"): con trỏ đứng sau chữ số thứ 3.
    expect(caretAfterDigits("101.000", 3)).toBe(3);
    expect(caretAfterDigits("1.000.000", 1)).toBe(1);
    expect(caretAfterDigits("1.000.000", 4)).toBe(5);
    expect(caretAfterDigits("1.000.000", 7)).toBe(9);
    expect(caretAfterDigits("1.000", 99)).toBe(5);
  });

  it("starts after the minus sign when no digit is before the caret", () => {
    expect(caretAfterDigits("-50.000", 0)).toBe(1);
    expect(caretAfterDigits("50.000", 0)).toBe(0);
  });
});
