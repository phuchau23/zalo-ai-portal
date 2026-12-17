"use client";

import { useState } from "react";
import { CircleAlert, CircleCheck, LoaderCircle, Plus, Trash2, type LucideIcon } from "lucide-react";
import { IconTile } from "@/components/common/icon-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { dayLongNames, dayOrder, findWindowProblem, groupHoursByDay, type DayWindow } from "@/lib/crm";
import { cn } from "@/lib/utils";

type Row = DayWindow & { key: number };

let rowKey = 0;
const toRows = (value: DayWindow[]): Row[] => value.map((w) => ({ key: ++rowKey, ...w }));

/**
 * Ô giờ: nhiều trình duyệt hiện kiểu 12 giờ ("08:00 AM") dù trang tiếng Việt → cần ~8,5rem (máy tính, chữ 14px).
 * Điện thoại chữ 16px nên hai ô không vừa một hàng: mỗi ô dãn hết dòng (bắt đầu + "đến" / kết thúc + nút xóa), không cắt chữ.
 */
const timeInputClass = "h-11 min-w-36 grow basis-36 sm:h-9 sm:w-34 sm:min-w-0 sm:grow-0 sm:basis-auto";

/**
 * Khung giờ theo thứ trong tuần (giờ mở cửa chi nhánh, ca cố định nhân viên).
 * Mỗi ngày có thể nhiều khung; không có khung = nghỉ. Kiểm tra định dạng, thứ tự, chồng nhau trước khi gọi `onSave`.
 * Mỗi ngày một hàng: tên thứ · các khung giờ · nút "+" thêm khung (máy tính ở cột phải, điện thoại cạnh tên thứ) — không lặp
 * dòng chữ "Thêm khung giờ" bảy lần. Ngày nghỉ hiện viên "Nghỉ" thay cho chữ mờ.
 */
export function WeekWindowsEditor({
  idPrefix,
  value,
  canEdit,
  title,
  description,
  icon,
  emptyLabel = "Nghỉ",
  saveLabel = "Lưu",
  onSave,
}: {
  idPrefix: string;
  value: DayWindow[];
  canEdit: boolean;
  title: string;
  description?: string;
  /** Ô biểu tượng cạnh tiêu đề, như các khối khác trong cùng màn (SubCard). Bỏ trống khi khung bao bên ngoài đã có biểu tượng. */
  icon?: LucideIcon;
  emptyLabel?: string;
  saveLabel?: string;
  /** Trả về problem nếu BE từ chối, null nếu lưu xong. */
  onSave: (rows: DayWindow[]) => Promise<ApiProblem | null>;
}) {
  const [rows, setRows] = useState<Row[]>(() => toRows(value));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Khung gây lỗi (tô đỏ ô giờ), xóa khi người dùng sửa bất kỳ ô nào. */
  const [badKeys, setBadKeys] = useState<ReadonlySet<number>>(new Set());
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  // Dữ liệu từ BE đổi (tải lại) → thay danh sách đang sửa. Mẫu "điều chỉnh state khi prop đổi" của React, không dùng effect.
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    setPrevValue(value);
    setRows(toRows(value));
  }

  const byDay = groupHoursByDay(rows);
  const touch = (next: Row[]) => {
    setRows(next);
    setSaved(false);
    setError(null);
    setBadKeys(new Set());
    setProblem(null);
  };

  function addRow(day: number) {
    const last = byDay[day].at(-1);
    touch([...rows, { key: ++rowKey, dayOfWeek: day, start: last ? last.end : "08:00", end: last ? "21:00" : "17:00" }]);
  }

  async function save() {
    const invalid = findWindowProblem(rows);
    if (invalid) {
      setBadKeys(new Set(invalid.rows.map((r) => r.key)));
      return setError(invalid.message);
    }
    setSaving(true);
    setProblem(null);
    const result = await onSave(rows.map(({ dayOfWeek, start, end }) => ({ dayOfWeek, start, end })));
    setSaving(false);
    if (result) return setProblem(result);
    setSaved(true);
  }

  const addButton = (day: number, className: string) =>
    canEdit && (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={cn("size-11 text-muted-foreground hover:text-foreground sm:size-8", className)}
        aria-label={`Thêm khung giờ ${dayLongNames[day]}`}
        title="Thêm khung giờ"
        onClick={() => addRow(day)}
      >
        <Plus />
      </Button>
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {icon && <IconTile icon={icon} size="sm" />}
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="text-sm font-semibold">{title}</h3>
          {description && <p className="text-sm text-pretty text-muted-foreground">{description}</p>}
        </div>
      </div>
      <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-background">
        {dayOrder.map((day) => {
          const off = byDay[day].length === 0;
          return (
            // Cột khung giờ rộng cố định (vừa 2 ô giờ + "đến" + nút xóa) → nút "+" đứng ngay sau, thẳng hàng cả 7 ngày, không trôi ra mép phải.
            <li key={day} className="flex flex-col gap-2 px-3 py-2.5 sm:grid sm:grid-cols-[6.5rem_minmax(0,23rem)_auto] sm:items-start sm:gap-3">
              {/* Điện thoại: tên thứ + nút "+" chung một dòng. Máy tính: `contents` để tên thứ vào cột đầu của lưới. */}
              <div className="flex items-center justify-between gap-2 sm:contents">
                <span className={cn("text-sm font-medium sm:pt-2", off && "text-muted-foreground")}>{dayLongNames[day]}</span>
                {addButton(day, "-my-1.5 sm:hidden")}
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                {off && (
                  <span className="w-fit rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground sm:mt-1.5">{emptyLabel}</span>
                )}
                {byDay[day].map((row) => (
                  <div key={row.key} className="flex flex-wrap items-center gap-2">
                    <Label htmlFor={`${idPrefix}-${row.key}-start`} className="sr-only">
                      Bắt đầu {dayLongNames[day]}
                    </Label>
                    <Input
                      id={`${idPrefix}-${row.key}-start`}
                      type="time"
                      step={300}
                      value={row.start}
                      disabled={!canEdit}
                      aria-invalid={badKeys.has(row.key) || undefined}
                      aria-describedby={badKeys.has(row.key) ? `${idPrefix}-error` : undefined}
                      onChange={(e) => touch(rows.map((r) => (r.key === row.key ? { ...r, start: e.target.value } : r)))}
                      className={timeInputClass}
                    />
                    {/* Điện thoại: rộng bằng nút xóa (44px) để hai ô giờ ở hai dòng thẳng hàng nhau. */}
                    <span className="w-11 shrink-0 text-center text-sm text-muted-foreground sm:w-auto">đến</span>
                    <Label htmlFor={`${idPrefix}-${row.key}-end`} className="sr-only">
                      Kết thúc {dayLongNames[day]}
                    </Label>
                    <Input
                      id={`${idPrefix}-${row.key}-end`}
                      type="time"
                      step={300}
                      value={row.end}
                      disabled={!canEdit}
                      aria-invalid={badKeys.has(row.key) || undefined}
                      aria-describedby={badKeys.has(row.key) ? `${idPrefix}-error` : undefined}
                      onChange={(e) => touch(rows.map((r) => (r.key === row.key ? { ...r, end: e.target.value } : r)))}
                      className={timeInputClass}
                    />
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-11 text-muted-foreground hover:text-destructive sm:size-8"
                        aria-label={`Bỏ khung giờ ${dayLongNames[day]} ${row.start}–${row.end}`}
                        title="Bỏ khung giờ"
                        onClick={() => touch(rows.filter((r) => r.key !== row.key))}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {addButton(day, "hidden sm:inline-flex")}
            </li>
          );
        })}
      </ul>
      {(error || problem) && (
        <p id={`${idPrefix}-error`} role="alert" className="flex items-start gap-1.5 text-sm text-pretty text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error ?? (problem && (Object.values(problem.fieldErrors)[0] ?? problemMessage(problem)))}
        </p>
      )}
      {canEdit && (
        <div className="flex items-center gap-3">
          <Button type="button" size="sm" className="h-11 sm:h-8" disabled={saving} onClick={() => void save()}>
            {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {saving ? "Đang lưu..." : saveLabel}
          </Button>
          {saved && (
            <span role="status" className="inline-flex items-center gap-1.5 text-sm text-success">
              <CircleCheck className="size-4" aria-hidden />
              Đã lưu
            </span>
          )}
        </div>
      )}
    </div>
  );
}
