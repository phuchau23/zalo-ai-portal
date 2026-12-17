"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pageCountOf, pageRange, pageWindow } from "@/lib/pagination";
import { cn } from "@/lib/utils";

/**
 * Thanh phân trang ở chân bảng (2026-12-01): trái "Hiện 1–25 trong 114 khách"; phải: số dòng / trang + ‹ 1 … 4 5 6 … 10 ›.
 * Trang đang xem = viên mực (`aria-current="page"`). Điện thoại: bỏ các số trang, chỉ còn ‹ "Trang 2/5" › cho đủ chỗ bấm.
 */
export function Pagination({
  page,
  pageSize,
  total,
  noun = "mục",
  pageSizes = [25, 50, 100],
  onPageChange,
  onPageSizeChange,
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** Danh từ sau tổng số, ví dụ "khách". */
  noun?: string;
  pageSizes?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  className?: string;
}) {
  const pageCount = pageCountOf(total, pageSize);
  const items = pageWindow(page, pageCount);
  const navButton = "size-11 rounded-full sm:size-9";

  return (
    <nav aria-label="Phân trang" className={cn("flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between", className)}>
      <p className="tabular text-sm text-muted-foreground" aria-live="polite">
        Hiện <span className="font-medium text-foreground">{pageRange(page, pageSize, total)}</span> trong{" "}
        <span className="font-medium text-foreground">{total}</span> {noun}
      </p>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        {onPageSizeChange && (
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger aria-label="Số dòng mỗi trang" className="h-11 w-[7.5rem] rounded-full sm:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizes.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size} / trang
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className={navButton} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Trang trước">
            <ChevronLeft aria-hidden />
          </Button>
          <span className="tabular px-2 text-sm text-muted-foreground sm:hidden">
            Trang <span className="font-medium text-foreground">{Math.min(page, pageCount)}</span>/{pageCount}
          </span>
          <ul className="hidden items-center gap-1 sm:flex">
            {items.map((item, i) =>
              item === "…" ? (
                <li key={`gap-${i}`} className="w-6 text-center text-sm text-muted-foreground" aria-hidden>
                  …
                </li>
              ) : (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => onPageChange(item)}
                    aria-current={item === page ? "page" : undefined}
                    aria-label={`Trang ${item}`}
                    className={cn(
                      "tabular min-w-9 cursor-pointer rounded-full px-2.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:h-9",
                      item === page ? "bg-foreground text-background" : "text-foreground/80 hover:bg-muted",
                    )}
                  >
                    {item}
                  </button>
                </li>
              ),
            )}
          </ul>
          <Button variant="ghost" size="icon" className={navButton} disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} aria-label="Trang sau">
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
    </nav>
  );
}
