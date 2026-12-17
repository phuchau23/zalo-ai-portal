import { describe, expect, it } from "vitest";
import type { KnowledgeDiffItem } from "@/lib/api/client";
import { countLostReview, decide, initialDecisions, lockedMissingKeys, plannedCounts, setAll, showsLostReview, toSelections } from "./selection";

function item(partial: Partial<KnowledgeDiffItem> & Pick<KnowledgeDiffItem, "key" | "type" | "code">): KnowledgeDiffItem {
  return {
    kind: "service",
    kindLabel: "Dịch vụ",
    title: partial.code,
    existingCode: null,
    existingTitle: null,
    similarity: null,
    defaultSelected: partial.type === "added" || partial.type === "changed",
    changes: [],
    losesMedicalReview: false,
    ...partial,
  };
}

const items: KnowledgeDiffItem[] = [
  item({ key: "DV-60", type: "changed", code: "DV-60" }),
  item({ key: "DV-NEW", type: "added", code: "DV-NEW" }),
  item({ key: "DV-90P", type: "possibleDuplicate", code: "DV-90P", existingCode: "DV-90" }),
  item({ key: "missing:DV-90", type: "missing", code: "DV-90", existingCode: "DV-90" }),
  item({ key: "missing:DV-XONG", type: "missing", code: "DV-XONG", existingCode: "DV-XONG" }),
];

describe("import selection", () => {
  it("defaults match backend: added/changed selected, duplicate and missing not", () => {
    const d = initialDecisions(items);
    expect(toSelections(items, d)).toEqual([{ key: "DV-60", resolution: null }, { key: "DV-NEW", resolution: null }]);
  });

  it("choosing merge locks and unselects deleting the merge target", () => {
    let d = setAll(items, initialDecisions(items), "missing", "apply");
    expect(d["missing:DV-90"]).toBe("apply");

    d = decide(items, d, "DV-90P", "merge");

    expect(lockedMissingKeys(items, d)).toEqual(new Set(["missing:DV-90"]));
    expect(d["missing:DV-90"]).toBe("skip");
    expect(d["missing:DV-XONG"]).toBe("apply");
    expect(toSelections(items, d)).toEqual([
      { key: "DV-60", resolution: null },
      { key: "DV-NEW", resolution: null },
      { key: "DV-90P", resolution: "merge" },
      { key: "missing:DV-XONG", resolution: null },
    ]);
  });

  it("select all skips locked items", () => {
    let d = decide(items, initialDecisions(items), "DV-90P", "merge");
    d = setAll(items, d, "missing", "apply");

    expect(d["missing:DV-90"]).toBe("skip");
    expect(d["missing:DV-XONG"]).toBe("apply");
  });

  it("counts planned changes", () => {
    let d = decide(items, initialDecisions(items), "DV-90P", "keepBoth");
    d = decide(items, d, "missing:DV-XONG", "apply");

    expect(plannedCounts(items, d)).toEqual({ added: 2, updated: 1, merged: 0, deleted: 1 });
  });
});

describe("medical review loss", () => {
  const medical: KnowledgeDiffItem[] = [
    item({ key: "DV-60", type: "changed", code: "DV-60", losesMedicalReview: true }),
    item({ key: "DV-75", type: "changed", code: "DV-75" }),
    item({ key: "DV-90P", type: "possibleDuplicate", code: "DV-90P", existingCode: "DV-90", losesMedicalReview: true }),
    item({ key: "DV-NEW", type: "added", code: "DV-NEW" }),
  ];

  it("flags changed rows always, possible duplicates only when merging", () => {
    expect(showsLostReview(medical[0], "apply")).toBe(true);
    expect(showsLostReview(medical[0], "skip")).toBe(true);
    expect(showsLostReview(medical[1], "apply")).toBe(false);
    expect(showsLostReview(medical[2], "merge")).toBe(true);
    expect(showsLostReview(medical[2], "keepBoth")).toBe(false);
    expect(showsLostReview(medical[2], "skip")).toBe(false);
  });

  it("counts only selected changes that drop the review mark", () => {
    const d = initialDecisions(medical);
    expect(countLostReview(medical, d)).toBe(1);
    expect(countLostReview(medical, decide(medical, d, "DV-90P", "merge"))).toBe(2);
    expect(countLostReview(medical, decide(medical, d, "DV-90P", "keepBoth"))).toBe(1);
    expect(countLostReview(medical, decide(medical, d, "DV-60", "skip"))).toBe(0);
  });
});
