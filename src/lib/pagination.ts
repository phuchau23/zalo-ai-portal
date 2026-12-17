/**
 * Phân trang (2026-12-01, trang Khách hàng — dùng lại được cho bảng khác).
 * `pageWindow`: các nút trang cần vẽ — luôn có trang đầu, trang cuối, trang hiện tại ± 1; khoảng trống thay bằng "…".
 * Ví dụ 10 trang, đang ở 5 → [1, "…", 4, 5, 6, "…", 10]. Khoảng trống chỉ 1 trang thì vẽ luôn số đó (không vẽ "…" thay 1 số).
 */
export type PageItem = number | "…";

export function pageWindow(page: number, pageCount: number): PageItem[] {
  if (pageCount <= 1) return [1];
  const current = Math.min(Math.max(1, page), pageCount);
  const keep = new Set([1, pageCount, current - 1, current, current + 1].filter((p) => p >= 1 && p <= pageCount));
  const sorted = [...keep].sort((a, b) => a - b);
  const items: PageItem[] = [];
  for (const p of sorted) {
    const prev = items.at(-1);
    if (typeof prev === "number" && p - prev === 2) items.push(prev + 1);
    else if (typeof prev === "number" && p - prev > 2) items.push("…");
    items.push(p);
  }
  return items;
}

/** "1–25" (khách thứ mấy đến thứ mấy đang hiện); không có ai → "0". */
export function pageRange(page: number, pageSize: number, total: number): string {
  if (total <= 0) return "0";
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return from >= to ? `${to}` : `${from}–${to}`;
}

export function pageCountOf(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
}
