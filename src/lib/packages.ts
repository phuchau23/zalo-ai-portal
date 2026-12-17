import { formatDay } from "@/lib/customers";
import { formatMoney } from "@/lib/format";
import { vnToday } from "@/lib/reports";

/**
 * Trang "Gói liệu trình" (2026-12-02): gói của mọi khách. BE (GET /customer-packages/overview) lọc, tìm, sắp xếp, phân trang;
 * ở đây là nhãn và các câu chữ hiển thị (hàm thuần, có test).
 */

/** Bộ lọc — cùng khóa với BE. "low" và "expiring" là phần nhỏ của "usable"; "owing" = gói mà hóa đơn bán gói còn nợ tiền. */
export type PackageFilter = "usable" | "low" | "expiring" | "owing" | "paused" | "used_up" | "expired" | "ended" | "all";

export const packageFilters: { value: PackageFilter; label: string }[] = [
  { value: "usable", label: "Đang dùng" },
  { value: "low", label: "Sắp hết buổi" },
  { value: "expiring", label: "Sắp hết hạn" },
  { value: "owing", label: "Còn nợ" },
  { value: "paused", label: "Bảo lưu" },
  { value: "used_up", label: "Đã dùng hết" },
  { value: "expired", label: "Hết hạn" },
  { value: "ended", label: "Đã hủy / chuyển" },
  { value: "all", label: "Tất cả" },
];

/** Cách sắp xếp — cùng khóa với BE. */
export type PackageSort = "expiry" | "remaining" | "idle" | "recent";

export const packageSorts: { value: PackageSort; label: string }[] = [
  { value: "expiry", label: "Hạn gần nhất trước" },
  { value: "remaining", label: "Còn ít buổi trước" },
  { value: "idle", label: "Lâu chưa đến trước" },
  { value: "recent", label: "Mua gần đây trước" },
];

/** Tình trạng một gói (BE: usable | paused | used_up | expired | ended) → chữ hiển thị. */
export function packageStateLabel(state: string): string {
  switch (state) {
    case "usable":
      return "Đang dùng";
    case "paused":
      return "Bảo lưu";
    case "used_up":
      return "Đã dùng hết";
    case "expired":
      return "Hết hạn";
    case "ended":
      return "Đã hủy / chuyển";
    default:
      return state;
  }
}

/** Tiền của hóa đơn bán gói (BE PackagePaymentResponse). */
export type PackagePayment = { invoiceId: string; invoiceNumber: number; total: number; paid: number; due: number };

export type PaymentView = { owing: boolean; headline: string; detail: string };

/**
 * Đã thu / còn nợ của gói (2026-12-02: khách trả góp vẫn có gói). Số tính trên CẢ hóa đơn bán gói nên luôn ghi số hóa đơn.
 * null = gói không đến từ hóa đơn.
 */
export function paymentView(payment: PackagePayment | null | undefined): PaymentView | null {
  if (!payment) return null;
  const invoice = `HĐ #${payment.invoiceNumber}`;
  if (payment.due > 0) {
    return { owing: true, headline: `Còn nợ ${formatMoney(payment.due)}`, detail: `${invoice}: đã thu ${formatMoney(payment.paid)} / ${formatMoney(payment.total)}` };
  }
  return { owing: false, headline: "Đã thu đủ", detail: `${invoice}: ${formatMoney(payment.paid)}` };
}

/** Số ngày lịch (giờ Việt Nam) từ hôm nay tới ngày của `iso`: 0 = hôm nay, âm = đã qua. */
export function daysFromToday(iso: string, now: number): number {
  const day = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((day(vnToday(new Date(iso).getTime())) - day(vnToday(now))) / 86_400_000);
}

export type ExpiryView = { text: string; date: string | null; tone: "muted" | "warning" | "destructive" };

/**
 * Hạn dùng: không hạn → "Không giới hạn"; đã qua → "Đã hết hạn"; hôm nay → "Hết hạn hôm nay"; trong `soonDays` ngày → "Còn N ngày" (cam);
 * xa hơn → "Đến dd/MM/yyyy". `date` là ngày hết hạn để hiện dòng phụ.
 */
export function expiryView(expiresAt: string | null | undefined, now: number, soonDays = 30): ExpiryView {
  if (!expiresAt) return { text: "Không giới hạn", date: null, tone: "muted" };
  const date = formatDay(vnToday(new Date(expiresAt).getTime()));
  const days = daysFromToday(expiresAt, now);
  if (days < 0) return { text: "Đã hết hạn", date, tone: "destructive" };
  if (days === 0) return { text: "Hết hạn hôm nay", date, tone: "warning" };
  if (days <= soonDays) return { text: `Còn ${days} ngày`, date, tone: "warning" };
  return { text: `Đến ${date}`, date: null, tone: "muted" };
}

/** Số buổi thêm / bớt tối đa trong một lần sửa (chặn gõ nhầm thêm số 0). */
export const SESSION_ADJUST_MAX = 999;

export type SessionAdjustView = {
  /** Số buổi đổi: dương = thêm, âm = bớt, 0 = giữ nguyên. */
  delta: number;
  /** Tổng buổi sau khi lưu (gửi BE làm `totalSessions`). */
  total: number;
  /** Buổi còn lại sau khi lưu. */
  remaining: number;
  /** Lớn nhất được bớt (= số buổi còn lại hiện tại). */
  maxRemove: number;
  /** Câu xem trước dưới ô nhập. */
  preview: string;
  error: string | null;
};

/**
 * Hộp "Gia hạn / sửa gói" (chủ dự án 2026-12-11): nhập số buổi THÊM hoặc BỚT thay vì gõ lại tổng. Trước đây ô là "Tổng số buổi", chủ DN gõ
 * 10 → 15 → 20 tưởng là cộng thêm 15 nên tính sai số buổi còn. `deltaText` nhận "5", "+5", "-2", "−2"; trống = giữ nguyên.
 * Bớt không quá số buổi còn lại (BE cũng chặn tổng < đã dùng).
 */
export function sessionAdjustView(pkg: { totalSessions: number; usedSessions: number }, deltaText: string): SessionAdjustView {
  const maxRemove = Math.max(0, pkg.totalSessions - pkg.usedSessions);
  const keep = { delta: 0, total: pkg.totalSessions, remaining: maxRemove, maxRemove, preview: `Giữ nguyên: còn ${maxRemove} / tổng ${pkg.totalSessions} buổi.` };
  const text = deltaText.trim().replace(/^[−–]/, "-").replace(/^\+/, "");
  if (text === "" || text === "-") return { ...keep, error: null };
  if (!/^-?\d+$/.test(text)) return { ...keep, error: "Nhập số nguyên: 5 là thêm 5 buổi, -2 là bớt 2 buổi." };
  const delta = Number(text) || 0;
  if (delta > SESSION_ADJUST_MAX) return { ...keep, error: `Mỗi lần thêm tối đa ${SESSION_ADJUST_MAX} buổi.` };
  if (delta < -maxRemove) {
    return { ...keep, error: maxRemove ? `Chỉ bớt được tối đa ${maxRemove} buổi (số buổi còn lại).` : "Gói đã dùng hết buổi, không bớt được nữa." };
  }
  if (delta === 0) return { ...keep, error: null };
  const total = pkg.totalSessions + delta;
  const remaining = maxRemove + delta;
  const change = delta > 0 ? `thêm ${delta}` : `bớt ${-delta}`;
  return { delta, total, remaining, maxRemove, preview: `Sau khi lưu: còn ${remaining} / tổng ${total} buổi (${change}).`, error: null };
}

/** Lần trừ buổi gần nhất: "Chưa dùng buổi nào" / "Hôm nay" / "Hôm qua" / "N ngày trước". */
export function lastUsedText(lastUsedAt: string | null | undefined, now: number): string {
  if (!lastUsedAt) return "Chưa dùng buổi nào";
  const days = -daysFromToday(lastUsedAt, now);
  if (days <= 0) return "Hôm nay";
  if (days === 1) return "Hôm qua";
  return `${days} ngày trước`;
}
