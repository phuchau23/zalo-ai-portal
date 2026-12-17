import { describe, expect, it } from "vitest";
import { pageCountOf, pageRange, pageWindow } from "./pagination";

describe("pageWindow", () => {
  it("shows every page when there are few", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("collapses long gaps around the current page", () => {
    expect(pageWindow(5, 10)).toEqual([1, "…", 4, 5, 6, "…", 10]);
    expect(pageWindow(1, 10)).toEqual([1, 2, "…", 10]);
    expect(pageWindow(10, 10)).toEqual([1, "…", 9, 10]);
  });

  it("draws a single missing page instead of an ellipsis", () => {
    expect(pageWindow(4, 10)).toEqual([1, 2, 3, 4, 5, "…", 10]);
  });

  it("clamps an out-of-range page", () => {
    expect(pageWindow(99, 3)).toEqual([1, 2, 3]);
  });
});

describe("pageRange", () => {
  it("tells which rows are on screen", () => {
    expect(pageRange(1, 25, 114)).toBe("1–25");
    expect(pageRange(5, 25, 114)).toBe("101–114");
    expect(pageRange(5, 25, 101)).toBe("101");
    expect(pageRange(1, 25, 0)).toBe("0");
  });
});

describe("pageCountOf", () => {
  it("rounds up and never returns zero", () => {
    expect(pageCountOf(114, 25)).toBe(5);
    expect(pageCountOf(0, 25)).toBe(1);
  });
});
