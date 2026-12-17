import { BarChart3, ChartColumn, PhoneCall, TriangleAlert } from "lucide-react";
import { describe, expect, it } from "vitest";
import { ART_SHADOW, arts, gemBody, scopeIds } from "./art-icons";
import { artFor } from "./icon-tile";

describe("scopeIds", () => {
  it("prefixes every id and every url(#id) reference", () => {
    const svg = '<defs><linearGradient id="ct"/></defs><rect fill="url(#ct)"/>';
    expect(scopeIds(svg, "p_")).toBe('<defs><linearGradient id="p_ct"/></defs><rect fill="url(#p_ct)"/>');
  });

  it("leaves no reference pointing at an id the art does not define", () => {
    for (const [name, body] of Object.entries(arts)) {
      const svg = scopeIds(ART_SHADOW + body, "x_");
      const ids = new Set([...svg.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
      const refs = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
      for (const ref of refs) expect(ids.has(ref), `${name} → #${ref}`).toBe(true);
    }
  });
});

describe("artFor", () => {
  it("maps old and new Lucide names to the same art", () => {
    expect(artFor(BarChart3)).toBe("bars");
    expect(artFor(ChartColumn)).toBe("bars");
    expect(artFor(TriangleAlert)).toBe("warn");
  });

  it("returns nothing for icons drawn on the tone block", () => {
    expect(artFor(PhoneCall)).toBeUndefined();
    expect(gemBody("warning")).toContain('id="gm"');
  });
});
