const money = new Intl.NumberFormat("vi-VN");
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

/** "450000" → "450.000 đ". Giá trống → "Liên hệ". */
export function formatMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "Liên hệ";
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? `${money.format(n)} đ` : String(value);
}

/** Hiển thị giá trị một trường theo kiểu (money | number | text); null → "(trống)". */
export function formatFieldValue(fieldType: string, value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "(trống)";
  return fieldType === "money" ? formatMoney(value) : value;
}

export function formatDateTime(iso: string | null | undefined): string {
  return iso ? dateTime.format(new Date(iso)) : "";
}

const vnParts = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Ho_Chi_Minh",
});

function partsOf(value: number | string): Record<"day" | "month" | "hour" | "minute", string> | null {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const out = { day: "", month: "", hour: "", minute: "" };
  for (const p of vnParts.formatToParts(date)) if (p.type in out) out[p.type as keyof typeof out] = p.value;
  return out;
}

/**
 * "20/11" theo giờ Việt Nam. Ghép từ từng phần vì định dạng ngày–tháng của "vi-VN" khác nhau giữa các trình duyệt
 * (có nơi ra "20-11").
 */
export function formatVnDayMonth(value: number | string): string {
  const p = partsOf(value);
  return p ? `${p.day}/${p.month}` : "";
}

/** "16/11 10:00" theo giờ Việt Nam. */
export function formatVnDayTime(value: number | string): string {
  const p = partsOf(value);
  return p ? `${p.day}/${p.month} ${p.hour}:${p.minute}` : "";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
