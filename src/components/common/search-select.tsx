"use client";

import { useEffect, useId, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { groupSearchOptions, type SearchGroup, type SearchOption } from "@/lib/search-options";
import { cn } from "@/lib/utils";

export type { SearchGroup, SearchOption };

/**
 * Ô chọn có tìm kiếm, thay cho dropdown dài (danh mục 30–60 món phải cuộn tìm — chủ dự án báo ở hóa đơn 2026-11-30, hàng chờ 2026-12-01).
 * Bấm mở bảng có ô tìm (gõ không dấu), nhóm theo loại, chữ phụ canh phải, dấu ✓ ở mục đang chọn; ↑↓ chọn, Enter chốt, Esc đóng.
 * - `options`: danh sách phẳng, tự lọc + nhóm theo `group`. Hoặc `getGroups(query)` khi người gọi tự lọc (vd luôn kèm "Dòng tự nhập").
 * - `triggerContent` + `triggerClassName`: nút kiểu khác (vd "+ Thêm dòng" không hiện giá trị đã chọn).
 * `modal`: hộp thoại cha chặn cuộn chuột ngoài nó, bảng chọn nằm ngoài DOM của hộp (portal) nên phải tự giữ quyền cuộn.
 */
export function SearchSelect({
  id,
  value,
  onChange,
  options,
  getGroups,
  placeholder,
  searchPlaceholder = "Tìm theo tên…",
  listLabel,
  emptyText = "Không có mục nào khớp",
  disabled,
  invalid,
  describedBy,
  triggerClassName,
  triggerContent,
}: {
  id?: string;
  value: string | null;
  onChange: (value: string) => void;
  options?: readonly SearchOption[];
  getGroups?: (query: string) => SearchGroup[];
  placeholder: string;
  searchPlaceholder?: string;
  listLabel: string;
  emptyText?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  triggerClassName?: string;
  triggerContent?: ReactNode;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  // Đánh số liên tục qua các nhóm để điều hướng bằng phím.
  const { groups, flat } = useMemo(() => {
    let n = 0;
    const source = getGroups ? getGroups(query) : groupSearchOptions(options ?? [], query);
    const gs = source.map((g) => ({ ...g, options: g.options.map((o) => ({ ...o, index: n++ })) }));
    return { groups: gs, flat: gs.flatMap((g) => g.options) };
  }, [getGroups, options, query]);
  const activeIndex = flat.length === 0 ? -1 : Math.min(active, flat.length - 1);
  const activeId = activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined;
  const selected = options?.find((o) => o.value === value) ?? null;

  useEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [open, activeId]);

  function changeOpen(next: boolean) {
    setOpen(next);
    setQuery("");
    // Mở lại: con trỏ đứng ở mục đang chọn (thấy ngay mình đang chọn gì).
    setActive(next ? Math.max(0, (options ?? []).findIndex((o) => o.value === value)) : 0);
  }

  function pick(next: string) {
    onChange(next);
    changeOpen(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (flat.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + flat.length) % flat.length);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      const option = flat[activeIndex];
      if (option) pick(option.value);
    }
  }

  return (
    <Popover open={open} onOpenChange={changeOpen} modal>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          "flex h-11 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md border border-input bg-background pr-2.5 pl-3 text-left text-sm shadow-xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 sm:h-9 dark:bg-input/30",
          triggerClassName,
        )}
      >
        {triggerContent ?? (
          <>
            <span className={cn("line-clamp-1 flex-1 break-all", !selected && "text-muted-foreground")}>{selected?.label ?? placeholder}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} className="w-(--radix-popover-trigger-width) min-w-[min(20rem,calc(100vw-2rem))] gap-0 overflow-hidden p-0">
        <div className="relative border-b">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label={searchPlaceholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={searchPlaceholder}
            className="h-11 w-full bg-transparent pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
        </div>
        <span className="sr-only" aria-live="polite">
          {flat.length > 0 ? `${flat.length} mục.` : emptyText}
        </span>
        {/* ~7 dòng: đủ thấp để bảng mở xuống dưới ô (không lật lên che tiêu đề hộp) trên màn máy tính thường. */}
        <div
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className="scrollbar-thin max-h-[min(18rem,calc(var(--radix-popover-content-available-height)-5.5rem))] overflow-y-auto overscroll-contain px-1 pb-1"
        >
          {flat.length === 0 && <p className="px-2.5 py-3 text-sm text-pretty text-muted-foreground">{query.trim() ? `${emptyText} “${query.trim()}”.` : emptyText}</p>}
          {groups.map((g, gi) => (
            <div key={g.label ?? `g${gi}`} role="group" aria-labelledby={g.label ? `${listId}-g${gi}` : undefined}>
              {g.label ? (
                <p id={`${listId}-g${gi}`} className="sticky top-0 z-10 bg-popover px-2.5 pt-2.5 pb-1 text-xs font-medium text-muted-foreground">
                  {g.label}
                </p>
              ) : (
                <div className="h-1" aria-hidden />
              )}
              {g.options.map((o) => {
                const isSelected = o.value === value;
                return (
                  <div
                    key={o.value}
                    id={`${listId}-opt-${o.index}`}
                    role="option"
                    aria-selected={o.index === activeIndex}
                    aria-current={isSelected || undefined}
                    // Giữ focus ở ô tìm khi bấm chuột.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(o.value)}
                    onMouseMove={() => o.index !== activeIndex && setActive(o.index)}
                    className="flex min-h-10 cursor-pointer items-baseline gap-3 rounded-lg px-2.5 py-2 text-sm aria-selected:bg-muted"
                  >
                    <span className={cn("min-w-0 flex-1 text-pretty", isSelected && "font-medium")}>{o.label}</span>
                    {o.meta && <span className={cn("shrink-0 tabular", o.muted ? "text-xs text-muted-foreground" : "font-medium")}>{o.meta}</span>}
                    <Check className={cn("size-4 shrink-0 self-center", isSelected ? "text-foreground" : "invisible")} aria-hidden />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="hidden border-t px-3 py-1.5 text-xs text-muted-foreground sm:block">↑↓ chọn · Enter chọn · Esc đóng</p>
      </PopoverContent>
    </Popover>
  );
}
