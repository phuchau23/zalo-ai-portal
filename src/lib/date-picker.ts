/**
 * Tính toán thuần cho ô chọn ngày (`DateInput`, lịch kiểu iOS — chủ dự án 2026-12-01: ô ngày của trình duyệt hiện "mm/dd/yyyy", tuần bắt
 * đầu Chủ nhật, chữ tiếng Anh). Ngày dạng "yyyy-MM-dd"; tuần bắt đầu thứ Hai như lịch Việt Nam.
 */

import { addDays, dayOfWeekOf } from "./appointments";
import { dayLongNames, dayNames } from "./crm";

const pad = (n: number) => String(n).padStart(2, "0");

export type YearMonth = { year: number; month: number }; // month 1–12

export function toKey(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function monthOf(key: string): YearMonth {
  const [year, month] = key.split("-").map(Number);
  return { year, month };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Cùng ngày ở tháng khác, ngày lớn hơn số ngày của tháng đích thì lùi về ngày cuối (31/1 + 1 tháng → 28/2). */
export function shiftMonthKeepDay(key: string, delta: number): string {
  const day = Number(key.slice(8, 10));
  const target = shiftMonth(monthOf(key), delta);
  return toKey(target.year, target.month, Math.min(day, daysInMonth(target.year, target.month)));
}

/** Các tuần của tháng (T2 → CN), ô ngoài tháng là null. */
export function calendarWeeks(year: number, month: number): (string | null)[][] {
  const first = toKey(year, month, 1);
  const lead = (dayOfWeekOf(first) + 6) % 7; // số ô trống trước ngày 1 (tuần bắt đầu thứ Hai)
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth(year, month); d++) cells.push(toKey(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Tiêu đề cột T2 → CN. */
export const weekdayHeaders = [1, 2, 3, 4, 5, 6, 0].map((d) => dayNames[d]);

/** "Tháng 12, 2026". */
export function monthTitle({ year, month }: YearMonth): string {
  return `Tháng ${month}, ${year}`;
}

/** Chữ trên ô: "T4, 02/12/2026". */
export function formatDateLabel(key: string): string {
  const [y, m, d] = key.split("-");
  return `${dayNames[dayOfWeekOf(key)]}, ${d}/${m}/${y}`;
}

/** Cho trình đọc màn hình: "Thứ tư, 2 tháng 12 năm 2026". */
export function longDateLabel(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return `${dayLongNames[dayOfWeekOf(key)]}, ${d} tháng ${m} năm ${y}`;
}

export function inRange(key: string, min?: string, max?: string): boolean {
  return (!min || key >= min) && (!max || key <= max);
}

/** Tháng có ngày nào chọn được trong [min, max] không. */
export function monthInRange({ year, month }: YearMonth, min?: string, max?: string): boolean {
  return inRange(toKey(year, month, daysInMonth(year, month)), min, undefined) && inRange(toKey(year, month, 1), undefined, max);
}

/** Hôm nay theo giờ máy. */
export function todayLocalKey(now: Date = new Date()): string {
  return toKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Ngày đi tới bằng phím: ←→ một ngày, ↑↓ một tuần, PageUp/PageDown một tháng. null = phím khác. */
export function keyStep(key: string, keyName: string): string | null {
  switch (keyName) {
    case "ArrowLeft":
      return addDays(key, -1);
    case "ArrowRight":
      return addDays(key, 1);
    case "ArrowUp":
      return addDays(key, -7);
    case "ArrowDown":
      return addDays(key, 7);
    case "PageUp":
      return shiftMonthKeepDay(key, -1);
    case "PageDown":
      return shiftMonthKeepDay(key, 1);
    default:
      return null;
  }
}
