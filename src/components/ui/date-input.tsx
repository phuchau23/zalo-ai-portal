"use client";

/* Hallmark · component: date-input (iOS-style inline calendar in a popover) · genre: modern-minimal (Remi Bento, design.md) · theme: design.md tokens
 * states: default · hover · focus · active · disabled · selected · today · out-of-range
 */

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  calendarWeeks,
  daysInMonth,
  formatDateLabel,
  inRange,
  keyStep,
  longDateLabel,
  monthInRange,
  monthOf,
  monthTitle,
  shiftMonth,
  toKey,
  todayLocalKey,
  weekdayHeaders,
  type YearMonth,
} from "@/lib/date-picker";
import { cn } from "@/lib/utils";

const isKey = (v: string | null | undefined): v is string => Boolean(v) && /^\d{4}-\d{2}-\d{2}$/.test(v as string);

const navButton =
  "flex size-9 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-30";

/**
 * Ô chọn ngày thay cho `<input type="date">` (chủ dự án 2026-12-01: ô của trình duyệt hiện "mm/dd/yyyy", tuần bắt đầu Chủ nhật, chữ
 * tiếng Anh, nhìn thô). Lịch kiểu iOS trong popover: tiêu đề tháng (bấm để chọn nhanh tháng/năm), ‹ › đổi tháng, tuần T2 → CN, ngày đang
 * chọn là vòng tròn mực, hôm nay viền nhạt, ngày ngoài [min, max] mờ. Phím: ←→ ngày, ↑↓ tuần, PageUp/PageDown tháng, Enter chọn, Esc đóng.
 * Giá trị vẫn là "yyyy-MM-dd" ("" = chưa chọn) như ô cũ, nên thay thế không đổi logic của form.
 */
export function DateInput({
  id,
  value,
  onChange,
  min,
  max,
  disabled,
  required,
  placeholder = "Chọn ngày",
  clearable,
  className,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  /** Hiện nút "Xóa ngày" (trường không bắt buộc, vd hạn dùng: trống = không giới hạn). */
  clearable?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}) {
  const selected = isKey(value) ? value : null;
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState(() => todayLocalKey());
  const [view, setView] = useState<YearMonth>(() => monthOf(selected ?? todayLocalKey()));
  const [mode, setMode] = useState<"days" | "months">("days");
  const [focus, setFocus] = useState(() => selected ?? todayLocalKey());
  const gridRef = useRef<HTMLDivElement>(null);
  // Chỉ dời focus vào ô ngày khi mở lịch hoặc đi bằng phím — bấm ‹ › thì focus ở lại nút đó.
  const focusDay = useRef(false);

  useEffect(() => {
    if (!open || mode !== "days" || !focusDay.current) return;
    focusDay.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focus}"]`)?.focus();
  }, [open, mode, focus, view]);

  function changeOpen(next: boolean) {
    if (next) {
      const now = todayLocalKey();
      const start = selected ?? (inRange(now, min, max) ? now : min && now < min ? min : (max ?? now));
      setToday(now);
      setFocus(start);
      setView(monthOf(start));
      setMode("days");
    }
    setOpen(next);
  }

  function pick(key: string) {
    if (!inRange(key, min, max)) return;
    onChange(key);
    setOpen(false);
  }

  function onDayKeyDown(event: KeyboardEvent<HTMLButtonElement>, key: string) {
    const next = keyStep(key, event.key);
    if (!next) return;
    event.preventDefault();
    focusDay.current = true;
    setFocus(next);
    setView(monthOf(next));
  }

  function moveView(delta: number) {
    const next = shiftMonth(view, mode === "days" ? delta : delta * 12);
    setView(next);
    // Ô có tabIndex 0 phải nằm trong tháng đang xem (Tab vào lưới là tới đúng ngày).
    if (mode === "days") setFocus(toKey(next.year, next.month, Math.min(Number(focus.slice(8, 10)), daysInMonth(next.year, next.month))));
  }

  const weeks = calendarWeeks(view.year, view.month);
  const prevDisabled = mode === "days" ? !monthInRange(shiftMonth(view, -1), min, max) : !monthInRange({ year: view.year - 1, month: 12 }, min, max);
  const nextDisabled = mode === "days" ? !monthInRange(shiftMonth(view, 1), min, max) : !monthInRange({ year: view.year + 1, month: 1 }, min, max);

  return (
    <Popover open={open} onOpenChange={changeOpen} modal>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        aria-label={ariaLabel ?? (selected ? undefined : placeholder)}
        aria-required={required || undefined}
        className={cn(
          "flex h-9 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-left text-sm shadow-xs transition-colors outline-none pointer-coarse:h-11 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[state=open]:border-ring dark:bg-input/30",
          className,
        )}
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className={cn("min-w-0 flex-1 truncate tabular", !selected && "text-muted-foreground")}>{selected ? formatDateLabel(selected) : placeholder}</span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        // Mở lịch: focus vào ngày đang chọn / hôm nay (portal vẽ sau lần render đầu, nên làm ở đây chứ không ở effect).
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          focusDay.current = false;
          gridRef.current?.querySelector<HTMLButtonElement>('[data-date][tabindex="0"]')?.focus();
        }}
        className="w-[min(20.5rem,calc(100vw-2rem))] gap-0 rounded-2xl p-3"
      >
        <div className="flex items-center justify-between pb-2">
          <button
            type="button"
            onClick={() => setMode((m) => (m === "days" ? "months" : "days"))}
            aria-expanded={mode === "months"}
            className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[15px] font-semibold transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {mode === "days" ? monthTitle(view) : `Năm ${view.year}`}
            <ChevronRight className={cn("size-4 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none", mode === "months" && "rotate-90")} aria-hidden />
          </button>
          <div className="flex items-center">
            <button type="button" className={navButton} aria-label={mode === "days" ? "Tháng trước" : "Năm trước"} disabled={prevDisabled} onClick={() => moveView(-1)}>
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button type="button" className={navButton} aria-label={mode === "days" ? "Tháng sau" : "Năm sau"} disabled={nextDisabled} onClick={() => moveView(1)}>
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        {mode === "days" ? (
          <div ref={gridRef} role="grid" aria-label={monthTitle(view)}>
            <div role="row" className="grid grid-cols-7 pb-1">
              {weekdayHeaders.map((d) => (
                <span key={d} role="columnheader" className="text-center text-[11px] font-medium text-muted-foreground">
                  {d}
                </span>
              ))}
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} role="row" className="grid grid-cols-7">
                {week.map((key, di) =>
                  key ? (
                    <span key={key} role="gridcell" className="flex justify-center py-0.5">
                      <button
                        type="button"
                        data-date={key}
                        tabIndex={key === focus ? 0 : -1}
                        aria-pressed={key === selected}
                        aria-disabled={!inRange(key, min, max) || undefined}
                        aria-current={key === today ? "date" : undefined}
                        aria-label={longDateLabel(key)}
                        onClick={() => pick(key)}
                        onKeyDown={(e) => onDayKeyDown(e, key)}
                        className={cn(
                          "flex size-10 cursor-pointer items-center justify-center rounded-full text-[15px] tabular transition-colors outline-none select-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 motion-reduce:active:scale-100",
                          key === today && "font-semibold ring-1 ring-foreground/25 ring-inset",
                          "aria-pressed:bg-foreground aria-pressed:font-semibold aria-pressed:text-background aria-pressed:ring-0 aria-pressed:hover:bg-foreground",
                          "aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground/40 aria-disabled:hover:bg-transparent aria-disabled:active:scale-100",
                        )}
                      >
                        {Number(key.slice(8, 10))}
                      </button>
                    </span>
                  ) : (
                    <span key={`e${wi}-${di}`} role="gridcell" aria-hidden className="py-0.5" />
                  ),
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 py-1" role="group" aria-label={`Chọn tháng năm ${view.year}`}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
              const ym = { year: view.year, month: m };
              const current = selected ? monthOf(selected).year === view.year && monthOf(selected).month === m : false;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={current}
                  disabled={!monthInRange(ym, min, max)}
                  onClick={() => {
                    setView(ym);
                    setFocus(toKey(view.year, m, Math.min(Number(focus.slice(8, 10)), daysInMonth(view.year, m))));
                    focusDay.current = true;
                    setMode("days");
                  }}
                  className="h-11 cursor-pointer rounded-full text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-30 aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  Tháng {m}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-2 flex items-center justify-between border-t pt-2">
          <button
            type="button"
            disabled={!inRange(today, min, max)}
            onClick={() => pick(today)}
            className="cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Hôm nay
          </button>
          {clearable && selected && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="cursor-pointer rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Xóa ngày
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
