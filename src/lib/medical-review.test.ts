import { describe, expect, it } from "vitest";
import { formatDateTime } from "./format";
import {
  countMedicalReview,
  knowledgeHref,
  matchesMedicalReview,
  medicalReviewFilters,
  medicalReviewLabels,
  parseMedicalReview,
  parseMedicalReviewFilter,
  reviewerNote,
  staleLinks,
  staleNote,
  staleTotal,
} from "./medical-review";

const at = "2026-11-20T03:15:00Z";

describe("parseMedicalReview", () => {
  it("keeps known states and treats anything else as not reviewed", () => {
    expect(parseMedicalReview("reviewed")).toBe("reviewed");
    expect(parseMedicalReview("stale")).toBe("stale");
    expect(parseMedicalReview("none")).toBe("none");
    expect(parseMedicalReview("Reviewed")).toBe("none");
    expect(parseMedicalReview("")).toBe("none");
    expect(parseMedicalReview(undefined)).toBe("none");
    expect(parseMedicalReview(null)).toBe("none");
  });
});

describe("parseMedicalReviewFilter", () => {
  it("reads the review query param, falling back to all", () => {
    expect(parseMedicalReviewFilter("stale")).toBe("stale");
    expect(parseMedicalReviewFilter("none")).toBe("none");
    expect(parseMedicalReviewFilter("reviewed")).toBe("reviewed");
    expect(parseMedicalReviewFilter("all")).toBe("all");
    expect(parseMedicalReviewFilter("xyz")).toBe("all");
    expect(parseMedicalReviewFilter(["stale", "none"])).toBe("all");
    expect(parseMedicalReviewFilter(undefined)).toBe("all");
  });
});

describe("labels", () => {
  it("names every state and filter in Vietnamese", () => {
    expect(medicalReviewLabels).toEqual({ reviewed: "Đã duyệt chuyên môn", stale: "Cần duyệt lại", none: "Chưa duyệt chuyên môn" });
    expect(medicalReviewFilters.map((f) => f.value)).toEqual(["all", "stale", "none", "reviewed"]);
    expect(medicalReviewFilters.map((f) => f.label)).toEqual(["Tất cả", "Cần duyệt lại", "Chưa duyệt", "Đã duyệt"]);
  });
});

describe("filter and counts", () => {
  const list = [{ medicalReview: "reviewed" }, { medicalReview: "stale" }, { medicalReview: "stale" }, { medicalReview: "none" }, { medicalReview: "weird" }];

  it("matches by state; unknown values count as not reviewed", () => {
    expect(list.filter((x) => matchesMedicalReview(x.medicalReview, "all"))).toHaveLength(5);
    expect(list.filter((x) => matchesMedicalReview(x.medicalReview, "stale"))).toHaveLength(2);
    expect(list.filter((x) => matchesMedicalReview(x.medicalReview, "none"))).toHaveLength(2);
    expect(list.filter((x) => matchesMedicalReview(x.medicalReview, "reviewed"))).toHaveLength(1);
  });

  it("counts each state", () => {
    expect(countMedicalReview(list)).toEqual({ all: 5, reviewed: 1, stale: 2, none: 2 });
    expect(countMedicalReview([])).toEqual({ all: 0, reviewed: 0, stale: 0, none: 0 });
  });
});

describe("notes", () => {
  it("explains why a stale item is not used for health explanations", () => {
    expect(staleNote("items", at)).toBe(
      `Nội dung đổi lúc ${formatDateTime(at)}. Bot tạm không dùng phần giải thích về sức khỏe của mục này cho tới khi duyệt lại.`,
    );
    expect(staleNote("documents", at)).toContain("của tài liệu này");
  });

  it("names the previous reviewer of a stale item, omitting missing parts", () => {
    expect(reviewerNote("stale", at, "BS. Lan")).toBe(`Duyệt lần trước: BS. Lan, ${formatDateTime(at)}`);
    expect(reviewerNote("stale", at, null)).toBe(`Duyệt lần trước: ${formatDateTime(at)}`);
    expect(reviewerNote("stale", at, "  ")).toBe(`Duyệt lần trước: ${formatDateTime(at)}`);
    expect(reviewerNote("stale", null, null)).toBeNull();
  });

  it("names the reviewer of a reviewed item", () => {
    expect(reviewerNote("reviewed", at, "BS. Lan")).toBe(`Duyệt bởi BS. Lan lúc ${formatDateTime(at)}`);
    expect(reviewerNote("reviewed", at, null)).toBe(`Duyệt lúc ${formatDateTime(at)}`);
    expect(reviewerNote("reviewed", null, "BS. Lan")).toBe("Duyệt bởi BS. Lan");
    expect(reviewerNote("reviewed", null, null)).toBeNull();
  });

  it("says nothing for items never reviewed", () => {
    expect(reviewerNote("none", at, "BS. Lan")).toBeNull();
  });
});

describe("stale banner", () => {
  it("adds items and documents only when the medical kit is on", () => {
    expect(staleTotal({ enabled: true, itemsStale: 2, documentsStale: 1 })).toBe(3);
    expect(staleTotal({ enabled: false, itemsStale: 2, documentsStale: 1 })).toBe(0);
    expect(staleTotal(undefined)).toBe(0);
  });

  it("links to the items list first, then documents", () => {
    expect(staleLinks({ enabled: true, itemsStale: 2, documentsStale: 1 })).toEqual([
      { tab: "items", count: 2, label: "Xem 2 mục" },
      { tab: "documents", count: 1, label: "Xem 1 tài liệu" },
    ]);
    expect(staleLinks({ enabled: true, itemsStale: 0, documentsStale: 3 })).toEqual([{ tab: "documents", count: 3, label: "Xem 3 tài liệu" }]);
    expect(staleLinks({ enabled: true, itemsStale: 0, documentsStale: 0 })).toEqual([]);
    expect(staleLinks({ enabled: false, itemsStale: 4, documentsStale: 0 })).toEqual([]);
  });
});

describe("knowledgeHref", () => {
  it("keeps the review filter only on the items tab", () => {
    expect(knowledgeHref("items", "stale")).toBe("/knowledge?tab=items&review=stale");
    expect(knowledgeHref("items")).toBe("/knowledge?tab=items");
    expect(knowledgeHref("items", "all")).toBe("/knowledge?tab=items");
    expect(knowledgeHref("documents", "stale")).toBe("/knowledge?tab=documents");
  });
});
