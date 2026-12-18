import { describe, expect, it } from "vitest";
import { diffWords, isShortValue } from "./text-diff";

describe("word diff", () => {
  it("marks only the words that changed", () => {
    const { before, after } = diffWords("Giá 550.000 đ một buổi", "Giá 560.000 đ một buổi");
    expect(before).toEqual([
      { text: "Giá ", changed: false },
      { text: "550.000", changed: true },
      { text: " đ một buổi", changed: false },
    ]);
    expect(after.filter((s) => s.changed).map((s) => s.text)).toEqual(["560.000"]);
  });

  it("treats an empty side as all added or all removed", () => {
    expect(diffWords("", "Uống nước ấm")).toEqual({ before: [], after: [{ text: "Uống nước ấm", changed: true }] });
    expect(diffWords("Nghỉ ngơi sớm", "")).toEqual({ before: [{ text: "Nghỉ ngơi sớm", changed: true }], after: [] });
  });

  it("keeps the text whole when it is too long to compare", () => {
    const long = Array.from({ length: 600 }, (_, i) => `w${i}`).join(" ");
    const { after } = diffWords(long, `${long} thêm`);
    expect(after).toHaveLength(1);
    expect(after[0].changed).toBe(true);
  });

  it("joins segments back into the original text", () => {
    const before = "Buổi đầu hơi ê nhẹ.\nNên uống nước ấm.";
    const after = "Buổi đầu có thể hơi ê nhẹ.\nNên uống nhiều nước ấm, nghỉ sớm.";
    const diff = diffWords(before, after);
    expect(diff.before.map((s) => s.text).join("")).toBe(before);
    expect(diff.after.map((s) => s.text).join("")).toBe(after);
  });

  it("knows short one-line values", () => {
    expect(isShortValue("550.000 đ", "560.000 đ")).toBe(true);
    expect(isShortValue("a\nb")).toBe(false);
    expect(isShortValue("x".repeat(41))).toBe(false);
  });
});
