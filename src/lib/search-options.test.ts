import { describe, expect, it } from "vitest";
import { groupSearchOptions } from "./search-options";

describe("groupSearchOptions", () => {
  const options = [
    { value: "all", label: "Mọi sản phẩm", pinned: true },
    { value: "s1", label: "Châm cứu", group: "Dịch vụ", meta: "300.000 đ" },
    { value: "s2", label: "Trị liệu cổ vai gáy 60 phút", group: "Dịch vụ" },
    { value: "p1", label: "Chăm sóc phục hồi stress", group: "Gói liệu trình" },
    { value: "x1", label: "Dầu xoa bóp", group: "Sản phẩm" },
  ];

  it("keeps first-seen group order and ungrouped options first", () => {
    expect(groupSearchOptions(options, "").map((g) => g.label)).toEqual([undefined, "Dịch vụ", "Gói liệu trình", "Sản phẩm"]);
  });

  it("filters without accents, in any word order, and keeps pinned options", () => {
    const groups = groupSearchOptions(options, "cham");
    expect(groups.map((g) => [g.label, g.options.map((o) => o.value)])).toEqual([
      [undefined, ["all"]],
      ["Dịch vụ", ["s1"]],
      ["Gói liệu trình", ["p1"]],
    ]);
    expect(groupSearchOptions(options, "60 vai").flatMap((g) => g.options.map((o) => o.value))).toEqual(["all", "s2"]);
    expect(groupSearchOptions(options, "noi mi").flatMap((g) => g.options.map((o) => o.value))).toEqual(["all"]);
  });
});
