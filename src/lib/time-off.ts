/**
 * Nghỉ phép của nhân viên theo NGÀY (chủ dự án 2026-12-01: "nghỉ ngày mấy đến ngày mấy", không chọn giờ phút). Nghỉ cả ngày gửi BE
 * 0h ngày đầu → 0h ngày sau ngày cuối (BE coi nghỉ trùm ca là không đi làm); một ngày thì chọn được thêm buổi sáng (0h–12h) / chiều (12h–24h).
 * Theo giờ máy người dùng, cùng cách phần còn lại của hồ sơ nhân viên đang hiển thị giờ.
 */

import { addDays, formatDayShort, isDateKey } from "./appointments";
import { formatDateTime } from "./format";

export type LeavePart = "full" | "morning" | "afternoon";

export const leaveParts: { value: LeavePart; label: string }[] = [
  { value: "full", label: "Cả ngày" },
  { value: "morning", label: "Buổi sáng" },
  { value: "afternoon", label: "Buổi chiều" },
];

const pad = (n: number) => String(n).padStart(2, "0");

function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localIso(dateKey: string, hour: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d, hour).toISOString();
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Khoảng nghỉ gửi BE (ISO). Buổi chỉ áp dụng khi nghỉ một ngày. null = ngày chưa hợp lệ / ngày cuối trước ngày đầu. */
export function leaveRange(fromDate: string, toDate: string, part: LeavePart): { fromAt: string; toAt: string } | null {
  if (!isDateKey(fromDate) || !isDateKey(toDate) || toDate < fromDate) return null;
  if (fromDate === toDate && part === "morning") return { fromAt: localIso(fromDate, 0), toAt: localIso(fromDate, 12) };
  if (fromDate === toDate && part === "afternoon") return { fromAt: localIso(fromDate, 12), toAt: localIso(addDays(fromDate, 1), 0) };
  return { fromAt: localIso(fromDate, 0), toAt: localIso(addDays(toDate, 1), 0) };
}

/** "Cả ngày T4 02/12" · "T4 02/12 → T6 04/12 · 3 ngày" · "Buổi sáng T4 02/12"; lần nghỉ giờ lẻ (nhập trước đây) hiện giờ cụ thể. */
export function leaveLabel(fromAt: string, toAt: string): string {
  const from = new Date(fromAt);
  const to = new Date(toAt);
  const fm = from.getHours() * 60 + from.getMinutes();
  const tm = to.getHours() * 60 + to.getMinutes();
  const fk = localDateKey(from);
  const tk = localDateKey(to);
  if (fm === 0 && tm === 0) {
    const days = daysBetween(fk, tk);
    if (days === 1) return `Cả ngày ${formatDayShort(fk)}`;
    if (days > 1) return `${formatDayShort(fk)} → ${formatDayShort(addDays(tk, -1))} · ${days} ngày`;
  }
  if (fm === 0 && tm === 12 * 60 && fk === tk) return `Buổi sáng ${formatDayShort(fk)}`;
  if (fm === 12 * 60 && tm === 0 && tk === addDays(fk, 1)) return `Buổi chiều ${formatDayShort(fk)}`;
  return `${formatDateTime(fromAt)} → ${formatDateTime(toAt)}`;
}
