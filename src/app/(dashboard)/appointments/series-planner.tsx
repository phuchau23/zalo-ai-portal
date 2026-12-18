"use client";

/* Hallmark · component: recurring-booking (mode switch + 4 fields + session grid) · genre: modern-minimal (Remi Bento, design.md) · theme: design.md tokens
 * states: default · hover · focus · active · disabled · selected · loading · error · success(free)
 * contrast: tokens from globals.css (ink on card, background on foreground)
 */

import { useEffect, useRef, useState } from "react";
import { CircleCheck, LoaderCircle, Minus, Pencil, Plus, TriangleAlert, Undo2, X } from "lucide-react";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { call } from "@/lib/api/call";
import { api, type AvailableSlot } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import {
  addDays,
  formatDayShort,
  SERIES_MIN_SESSIONS,
  seriesMaxSessions,
  seriesRowStatus,
  seriesSentence,
  seriesTooLong,
  seriesWeekdayOrder,
  todayKey,
  type SeriesOverride,
  type SeriesRow,
  type SeriesRowStatus,
} from "@/lib/appointments";
import { dayNames } from "@/lib/crm";
import { cn } from "@/lib/utils";

// Lần 3 (chủ dự án 2026-12-01: "nhức đầu, bỏ bớt thời gian, đơn giản thôi"). Chế độ nhiều buổi chỉ còn 4 ô theo đúng câu khách nói:
// "đến T4, T7 · lúc 9h · từ 02/12 · 8 buổi". Bỏ ô chọn nhanh (nói khác hàng thứ → rối), bỏ chu kỳ 2 tuần / hằng tháng, bỏ lưới 20 giờ của một
// ngày; giờ chọn từ danh sách theo bước lịch của DN (gõ tay 10:32 lệch lưới → buổi nào cũng "kín" sai).

const WEEKLY = "weekly" as const;

/** Hai nút đầu cột Thời gian: Một buổi / Nhiều buổi. Radio thật để phím mũi tên chuyển được. */
export function BookingModeSwitch({ idPrefix, repeat, disabled, onChange }: { idPrefix: string; repeat: boolean; disabled: boolean; onChange: (repeat: boolean) => void }) {
  const options = [
    { value: false, label: "Một buổi" },
    { value: true, label: "Nhiều buổi" },
  ];
  return (
    <div role="radiogroup" aria-label="Kiểu đặt lịch" className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1 sm:w-fit">
      {options.map((o) => (
        <label key={o.label} className="relative">
          <input type="radio" name={`${idPrefix}-mode`} className="peer sr-only" checked={repeat === o.value} disabled={disabled} onChange={() => onChange(o.value)} />
          <span className="flex h-10 cursor-pointer items-center justify-center rounded-full px-5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors select-none hover:text-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 sm:h-8">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

/** Chế độ Nhiều buổi: Khách đến vào (thứ) · Lúc · Bắt đầu từ · Số buổi. */
export function SeriesRepeatFields({
  idPrefix: p,
  weekdays,
  onWeekdaysChange,
  time,
  timeOptions,
  onTimeChange,
  startDate,
  minDate,
  onStartDateChange,
  total,
  onTotalChange,
  packageSessions,
  dateError,
  disabled,
}: {
  idPrefix: string;
  weekdays: number[];
  onWeekdaysChange: (weekdays: number[]) => void;
  /** "" = chưa chọn (hoặc giờ đang có không nằm trên lưới). */
  time: string;
  timeOptions: string[];
  onTimeChange: (time: string) => void;
  startDate: string;
  minDate: string;
  onStartDateChange: (date: string) => void;
  total: number;
  onTotalChange: (total: number) => void;
  /** Số buổi của gói liệu trình đang chọn (gợi ý "Dùng N buổi"). */
  packageSessions: number | null;
  dateError?: string;
  disabled: boolean;
}) {
  const max = seriesMaxSessions(WEEKLY);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium" id={`${p}-days-label`}>
          Khách đến vào
        </span>
        <div role="group" aria-labelledby={`${p}-days-label`} className="flex flex-wrap gap-1.5">
          {seriesWeekdayOrder.map((d) => {
            const on = weekdays.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                disabled={disabled}
                onClick={() => onWeekdaysChange(on ? weekdays.filter((x) => x !== d) : [...weekdays, d])}
                className="flex size-10 cursor-pointer items-center justify-center rounded-full border bg-background text-sm font-medium shadow-xs transition-[background-color,border-color,transform] duration-150 outline-none hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-transparent aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:active:scale-100 sm:size-9"
              >
                {dayNames[d]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field id={`${p}-series-time`} label="Lúc">
          <Select value={time || undefined} onValueChange={onTimeChange} disabled={disabled}>
            <SelectTrigger id={`${p}-series-time`} className="h-11 w-full tabular sm:h-9">
              <SelectValue placeholder="Chọn giờ" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {timeOptions.map((t) => (
                <SelectItem key={t} value={t} className="tabular">
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id={`${p}-series-start`} label="Bắt đầu từ" error={dateError}>
          <DateInput
            id={`${p}-series-start`}
            value={startDate}
            min={minDate}
            disabled={disabled}
            onChange={(value) => onStartDateChange(value)}
            aria-invalid={Boolean(dateError)}
            className="h-11 sm:h-9"
          />
        </Field>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${p}-occ`} className="text-sm font-medium">
          Số buổi
        </label>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon-sm" aria-label="Bớt một buổi" disabled={disabled || total <= SERIES_MIN_SESSIONS} onClick={() => onTotalChange(total - 1)}>
            <Minus aria-hidden />
          </Button>
          <Input
            id={`${p}-occ`}
            type="number"
            inputMode="numeric"
            min={SERIES_MIN_SESSIONS}
            max={max}
            value={total}
            disabled={disabled}
            onChange={(e) => onTotalChange(Math.trunc(Number(e.target.value) || SERIES_MIN_SESSIONS))}
            className="h-10 w-16 text-center tabular [appearance:textfield] sm:h-9 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <Button type="button" variant="outline" size="icon-sm" aria-label="Thêm một buổi" disabled={disabled || total >= max} onClick={() => onTotalChange(total + 1)}>
            <Plus aria-hidden />
          </Button>
          {packageSessions && packageSessions !== total && packageSessions <= max ? (
            <button type="button" className="ml-1 cursor-pointer text-sm font-medium underline underline-offset-2" onClick={() => onTotalChange(packageSessions)}>
              Gói có {packageSessions} buổi: dùng
            </button>
          ) : (
            <span className="ml-1 text-sm text-muted-foreground">tối đa {max}</span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Lưới các buổi sẽ đặt (máy tính rộng: dưới Khách + Dịch vụ). Mỗi buổi kiểm tra trống/kín theo khung giờ trống của ngày đó (chỉ tham khảo,
 * BE kiểm tra lại khi đặt), dời ngày/giờ hoặc bỏ riêng được. Trạng thái (quy tắc + ngoại lệ) nằm ở hộp cha vì nút "Đặt N buổi" cần danh sách buổi.
 */
export function SeriesSessions({
  timeZone,
  branchId,
  catalogItemIds,
  staffId,
  startDate,
  time,
  timeOptions,
  weekdays,
  total,
  overrides,
  onOverridesChange,
  plan,
  error,
  disabled,
}: {
  timeZone: string;
  branchId: string;
  catalogItemIds: string[];
  staffId: string | null;
  startDate: string;
  /** "" = chưa chọn giờ. */
  time: string;
  timeOptions: string[];
  weekdays: number[];
  total: number;
  overrides: Record<string, SeriesOverride>;
  onOverridesChange: (overrides: Record<string, SeriesOverride>) => void;
  plan: { rows: SeriesRow[]; removed: string[] } | null;
  error?: string;
  disabled: boolean;
}) {
  const [editingKey, setEditingKey] = useState<string | null>(null);

  // Khung giờ trống theo ngày (khóa: chi nhánh + dịch vụ + ngày). undefined = chưa tải; lỗi thì giữ problem để báo lý do một lần.
  const [days, setDays] = useState<Record<string, AvailableSlot[] | ApiProblem>>({});
  const inflight = useRef(new Set<string>());
  const base = `${branchId}|${catalogItemIds.join(",")}`;
  const canCheck = Boolean(branchId) && catalogItemIds.length > 0;
  const datesKey = plan ? [...new Set(plan.rows.map((r) => r.date))].sort().join(",") : "";

  useEffect(() => {
    if (!datesKey || !canCheck) return;
    for (const date of datesKey.split(",")) {
      const key = `${base}|${date}`;
      if (key in days || inflight.current.has(key)) continue;
      inflight.current.add(key);
      void call(() => api.GET("/appointments/availability", { params: { query: { branchId, date, catalogItemIds: catalogItemIds.join(",") } } })).then((result) => {
        inflight.current.delete(key);
        setDays((d) => ({ ...d, [key]: result.ok ? result.data : result.problem }));
      });
    }
  }, [datesKey, base, days, branchId, catalogItemIds, canCheck]);

  const dayOf = (date: string) => days[`${base}|${date}`];
  const statusOf = (row: SeriesRow): SeriesRowStatus | null => {
    if (!canCheck || !row.time) return null;
    const day = dayOf(row.date);
    return seriesRowStatus(day === undefined ? undefined : Array.isArray(day) ? day : null, staffId, row.time, timeZone);
  };
  // Lỗi kiểm tra (ví dụ dịch vụ chưa có thời lượng) thường giống nhau mọi ngày → báo một lần, không lặp từng thẻ.
  const checkProblem = canCheck && plan ? plan.rows.map((r) => dayOf(r.date)).find((d): d is ApiProblem => d !== undefined && !Array.isArray(d)) : undefined;
  const today = todayKey(timeZone);

  function move(row: SeriesRow, patch: { date?: string; time?: string }) {
    onOverridesChange({ ...overrides, [row.key]: { date: patch.date ?? row.date, time: patch.time ?? row.time } });
  }
  function reset(key: string) {
    const next = { ...overrides };
    delete next[key];
    onOverridesChange(next);
  }

  if (!plan || plan.rows.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed px-4 py-5 text-sm text-muted-foreground">
        {weekdays.length === 0 ? "Chọn các thứ khách đến ở cột Thời gian để xem các buổi." : "Chọn ngày bắt đầu để xem các buổi."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium text-pretty">{seriesSentence(plan.rows, weekdays, WEEKLY, time)}</p>
      {(!time || !canCheck || checkProblem) && (
        <p className={cn("text-xs text-pretty", checkProblem ? "text-warning" : "text-muted-foreground")}>
          {!time
            ? "Chọn giờ (ô Lúc) để kiểm tra buổi nào còn trống."
            : !canCheck
              ? `Chọn ${branchId ? "dịch vụ" : "chi nhánh"} để kiểm tra buổi nào còn trống.`
              : `Chưa kiểm tra được trống/kín: ${problemMessage(checkProblem!)}`}
        </p>
      )}

      {/* items-start: mở sửa một thẻ không kéo cao các thẻ cùng hàng. */}
      <ol className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {plan.rows.map((row, i) => {
          const editing = editingKey === row.key;
          return (
            <li
              key={row.key}
              className={cn(
                "flex min-w-0 flex-col gap-1.5 rounded-2xl border bg-card p-3 shadow-card animate-in fade-in-0 duration-200 motion-reduce:animate-none",
                row.duplicate && "border-destructive/50 bg-destructive/[0.04]",
              )}
            >
              <div className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-semibold text-muted-foreground tabular" aria-label={`Buổi ${i + 1}`}>
                  {i + 1}
                </span>
                <span className="font-semibold tabular">{formatDayShort(row.date)}</span>
                <span className={cn("ml-auto tabular", row.time ? "font-medium" : "text-muted-foreground")}>{row.time || "--:--"}</span>
              </div>
              <div className="flex min-h-8 items-center gap-1">
                <RowStatus status={statusOf(row)} duplicate={row.duplicate} staffChosen={Boolean(staffId)} />
                {row.edited && <span className="rounded-md bg-primary/10 px-1.5 py-px text-[11px] font-medium">đã dời</span>}
                <span className="ml-auto flex items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Dời buổi ${i + 1}`}
                    aria-expanded={editing}
                    disabled={disabled}
                    onClick={() => setEditingKey(editing ? null : row.key)}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={`Bỏ buổi ${i + 1}`} disabled={disabled} onClick={() => onOverridesChange({ ...overrides, [row.key]: "removed" })}>
                    <X aria-hidden />
                  </Button>
                </span>
              </div>
              {editing && (
                <div className="flex flex-col gap-2 border-t border-dashed pt-2">
                  <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                    <DateInput
                      aria-label={`Ngày buổi ${i + 1}`}
                      value={row.date}
                      min={today}
                      max={addDays(startDate, 366)}
                      disabled={disabled}
                      onChange={(value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && move(row, { date: value })}
                      className="h-10 px-2 sm:h-8"
                    />
                    <Select value={row.time || undefined} onValueChange={(t) => move(row, { time: t })} disabled={disabled}>
                      <SelectTrigger aria-label={`Giờ buổi ${i + 1}`} className="h-10 w-full px-2 tabular sm:h-8">
                        <SelectValue placeholder="Giờ" />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {timeOptions.map((t) => (
                          <SelectItem key={t} value={t} className="tabular">
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-1.5">
                    {row.edited && (
                      <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => reset(row.key)}>
                        <Undo2 aria-hidden />
                        Như cũ
                      </Button>
                    )}
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditingKey(null)}>
                      Xong
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {plan.removed.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          Đã bỏ:
          {plan.removed.map((k) => (
            <button
              key={k}
              type="button"
              disabled={disabled}
              onClick={() => reset(k)}
              aria-label={`Lấy lại buổi ${formatDayShort(k)}`}
              className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full border bg-background px-2 tabular transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {formatDayShort(k)}
              <Undo2 className="size-3" aria-hidden />
            </button>
          ))}
          <span>· đã thêm buổi ở cuối cho đủ {total} buổi.</span>
        </p>
      )}
      {plan.rows.some((r) => r.duplicate) && <p className="text-sm text-destructive">Có hai buổi trùng ngày giờ. Dời một buổi đi trước khi đặt.</p>}
      {seriesTooLong(plan.rows) && <p className="text-sm text-destructive">Buổi cuối cách buổi đầu quá 1 năm. Bớt số buổi hoặc dời buổi lại gần hơn.</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-pretty text-muted-foreground">Trống/kín chỉ để tham khảo. Khi bấm đặt, hệ thống kiểm tra lại từng buổi; buổi nào kẹt sẽ báo riêng, các buổi khác vẫn đặt.</p>
    </div>
  );
}

function RowStatus({ status, duplicate, staffChosen }: { status: SeriesRowStatus | null; duplicate: boolean; staffChosen: boolean }) {
  if (duplicate) return <span className="text-xs font-medium text-destructive">Trùng buổi khác</span>;
  switch (status) {
    case null:
      return null;
    case "loading":
      return (
        <span role="status" className="text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          <span className="sr-only">Đang kiểm tra</span>
        </span>
      );
    case "free":
      return (
        <span className="flex items-center gap-1 text-xs text-success">
          <CircleCheck className="size-3.5" aria-hidden />
          Trống
        </span>
      );
    case "busy":
    case "closed":
      return (
        <span className="flex items-center gap-1 text-xs font-medium text-warning">
          <TriangleAlert className="size-3.5" aria-hidden />
          {status === "busy" ? "Kín giờ này" : staffChosen ? "Người này kín/nghỉ" : "Kín cả ngày"}
        </span>
      );
    default:
      // Lỗi: lý do đã báo một lần phía trên lưới.
      return (
        <span className="text-xs text-muted-foreground" aria-label="Chưa kiểm tra được">
          —
        </span>
      );
  }
}
