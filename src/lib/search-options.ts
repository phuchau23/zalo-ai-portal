/** Lọc + nhóm cho ô chọn có tìm kiếm (`SearchSelect`): gõ không dấu, mọi từ phải có trong tên, không cần đúng thứ tự. */

import { filterByName } from "./appointments";

export type SearchOption = {
  value: string;
  label: string;
  /** Chữ phụ canh phải (giá, thời lượng, tồn kho...). */
  meta?: string;
  /** Chữ phụ màu nhạt (vd "Liên hệ"). */
  muted?: boolean;
  /** Tên nhóm (Dịch vụ / Gói liệu trình / Sản phẩm...). Giữ thứ tự xuất hiện đầu tiên. */
  group?: string;
  /** Luôn hiện dù không khớp từ gõ (vd "Mọi sản phẩm"). */
  pinned?: boolean;
};

export type SearchGroup = { label?: string; options: SearchOption[] };

export function groupSearchOptions(options: readonly SearchOption[], query: string): SearchGroup[] {
  const matched = new Set(filterByName(options.map((o) => ({ name: o.label, value: o.value })), query).map((o) => o.value));
  const groups = new Map<string, SearchOption[]>();
  for (const option of options) {
    if (!option.pinned && !matched.has(option.value)) continue;
    const key = option.group ?? "";
    groups.set(key, [...(groups.get(key) ?? []), option]);
  }
  return [...groups].map(([label, opts]) => ({ label: label || undefined, options: opts }));
}
