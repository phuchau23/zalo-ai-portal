import { formatDateTime } from "./format";

/**
 * Trạng thái "duyệt chuyên môn" của một mục dữ liệu / tài liệu (chỉ ngành có bộ an toàn y tế):
 * - `reviewed`: người có chuyên môn đã duyệt → bot được dùng phần giải thích về sức khỏe.
 * - `stale`: từng duyệt nhưng nội dung sức khỏe vừa đổi (nhập file, tải lại tài liệu) → cần duyệt lại; bot tạm không dùng phần đó.
 * - `none`: chưa duyệt, hoặc chủ doanh nghiệp tự bỏ đánh dấu.
 * BE trả chuỗi (`medicalReview`); giá trị lạ coi như `none` để không hiện nhầm "đã duyệt".
 */
export type MedicalReviewState = "reviewed" | "stale" | "none";

/** Bộ lọc ở tab Dữ liệu (`?review=` trên đường dẫn). */
export type MedicalReviewFilter = "all" | MedicalReviewState;

const states: readonly string[] = ["reviewed", "stale", "none"] satisfies MedicalReviewState[];

export function parseMedicalReview(value: unknown): MedicalReviewState {
  return typeof value === "string" && states.includes(value) ? (value as MedicalReviewState) : "none";
}

/** Đọc `?review=` (có thể là mảng hoặc thiếu) → bộ lọc; giá trị lạ → "all". */
export function parseMedicalReviewFilter(value: unknown): MedicalReviewFilter {
  return typeof value === "string" && states.includes(value) ? (value as MedicalReviewState) : "all";
}

export const medicalReviewLabels: Record<MedicalReviewState, string> = {
  reviewed: "Đã duyệt chuyên môn",
  stale: "Cần duyệt lại",
  none: "Chưa duyệt chuyên môn",
};

/** Thứ tự + nhãn ngắn của bộ lọc: việc cần làm (cần duyệt lại) đứng đầu. */
export const medicalReviewFilters: { value: MedicalReviewFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "stale", label: "Cần duyệt lại" },
  { value: "none", label: "Chưa duyệt" },
  { value: "reviewed", label: "Đã duyệt" },
];

export function matchesMedicalReview(value: string, filter: MedicalReviewFilter): boolean {
  return filter === "all" || parseMedicalReview(value) === filter;
}

/** Đếm theo trạng thái cho số trên bộ lọc. */
export function countMedicalReview(list: readonly { medicalReview: string }[]): Record<MedicalReviewFilter, number> {
  const counts: Record<MedicalReviewFilter, number> = { all: list.length, reviewed: 0, stale: 0, none: 0 };
  for (const entry of list) counts[parseMedicalReview(entry.medicalReview)]++;
  return counts;
}

/** "mục" cho dữ liệu, "tài liệu" cho tài liệu tham khảo. */
export type MedicalReviewTarget = "items" | "documents";

const noun: Record<MedicalReviewTarget, string> = { items: "mục", documents: "tài liệu" };

/** Câu giải thích cho mục cần duyệt lại. */
export function staleNote(target: MedicalReviewTarget, updatedAt: string): string {
  return `Nội dung đổi lúc ${formatDateTime(updatedAt)}. Bot tạm không dùng phần giải thích về sức khỏe của ${noun[target]} này cho tới khi duyệt lại.`;
}

/** "Duyệt bởi … lúc …" (đã duyệt) / "Duyệt lần trước: …, …" (cần duyệt lại); thiếu tên thì bỏ phần tên. */
export function reviewerNote(state: MedicalReviewState, reviewedAt: string | null, reviewedByName: string | null): string | null {
  const name = reviewedByName?.trim() || null;
  const date = reviewedAt ? formatDateTime(reviewedAt) : null;
  if (state === "stale") {
    const parts = [name, date].filter(Boolean);
    return parts.length > 0 ? `Duyệt lần trước: ${parts.join(", ")}` : null;
  }

  if (state === "reviewed") {
    if (name && date) return `Duyệt bởi ${name} lúc ${date}`;
    if (name) return `Duyệt bởi ${name}`;
    if (date) return `Duyệt lúc ${date}`;
  }

  return null;
}

type StaleSummary = { enabled: boolean; itemsStale: number; documentsStale: number };

/** Tổng số mục + tài liệu cần duyệt lại (0 khi ngành không dùng bộ an toàn y tế). */
export function staleTotal(summary: StaleSummary | null | undefined): number {
  return summary?.enabled ? summary.itemsStale + summary.documentsStale : 0;
}

/** Nút trên thông báo đầu trang: tới tab Dữ liệu (lọc cần duyệt lại) và/hoặc tab Tài liệu. */
export function staleLinks(summary: StaleSummary | null | undefined): { tab: MedicalReviewTarget; count: number; label: string }[] {
  if (!summary?.enabled) return [];
  const links: { tab: MedicalReviewTarget; count: number; label: string }[] = [];
  if (summary.itemsStale > 0) links.push({ tab: "items", count: summary.itemsStale, label: `Xem ${summary.itemsStale} mục` });
  if (summary.documentsStale > 0) links.push({ tab: "documents", count: summary.documentsStale, label: `Xem ${summary.documentsStale} tài liệu` });
  return links;
}

/** Đường dẫn trang Kho kiến thức; `review` chỉ có nghĩa ở tab Dữ liệu. */
export function knowledgeHref(tab: string, review: MedicalReviewFilter = "all"): string {
  return tab === "items" && review !== "all" ? `/knowledge?tab=items&review=${review}` : `/knowledge?tab=${tab}`;
}
