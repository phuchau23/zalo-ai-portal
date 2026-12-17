"use client";

import { useCallback } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { SearchSelect } from "@/components/common/search-select";
import { linePickerGroups } from "@/lib/sales";

type Props = {
  id: string;
  packages: readonly { id: string; name: string; remaining: number; totalSessions: number; serviceIds?: readonly string[] }[];
  catalog: readonly { id: string; name: string; kind: string; price: number | null }[];
  loading: boolean;
  disabled: boolean;
  onPick: (value: string) => void;
};

/**
 * Ô "Thêm dòng" của hóa đơn (chủ dự án báo 2026-11-30: dropdown dài, giá dính tên). Dùng ô chọn có tìm kiếm chung (`SearchSelect`):
 * nhóm gói của khách → Dịch vụ → Gói liệu trình → Sản phẩm → Khác; "Dòng tự nhập" luôn còn dù không khớp từ gõ.
 */
export function LinePicker({ id, packages, catalog, loading, disabled, onPick }: Props) {
  const getGroups = useCallback(
    (query: string) =>
      linePickerGroups({ packages, catalog, query }).map((g) => ({
        label: g.label,
        options: g.options.map((o) => ({ value: o.value, label: o.name, meta: o.meta, muted: o.muted })),
      })),
    [packages, catalog],
  );

  return (
    <SearchSelect
      id={id}
      value={null}
      onChange={onPick}
      getGroups={getGroups}
      placeholder="Chọn dịch vụ, gói, sản phẩm…"
      searchPlaceholder="Tìm dịch vụ, gói, sản phẩm…"
      listLabel="Món thêm vào hóa đơn"
      disabled={disabled || loading}
      triggerClassName="border-dashed border-primary/40 bg-primary/[0.03] text-muted-foreground hover:bg-primary/[0.06] sm:h-10 sm:max-w-md"
      triggerContent={
        <>
          <Plus className="size-4 shrink-0" aria-hidden />
          <span className="line-clamp-1 flex-1">{loading ? "Đang tải danh mục..." : "Chọn dịch vụ, gói, sản phẩm…"}</span>
          <ChevronDown className="size-4 shrink-0" aria-hidden />
        </>
      }
    />
  );
}
