/** Nhãn, màu và tính toán thuần cho Lịch hẹn (CRM C2): trạng thái, nguồn, giờ theo múi giờ doanh nghiệp, xếp khối trên lịch ngày. */

import type { BadgeVariant } from "./customers";
import { dayNames } from "./crm";

export const defaultTimeZone = "Asia/Ho_Chi_Minh";

export type AppointmentStatus = "booked" | "confirmed" | "arrived" | "in_progress" | "done" | "no_show" | "cancelled";

export const appointmentStatuses: AppointmentStatus[] = ["booked", "confirmed", "arrived", "in_progress", "done", "no_show", "cancelled"];

export const statusLabels: Record<AppointmentStatus, { label: string; variant: BadgeVariant }> = {
  booked: { label: "Đã đặt", variant: "secondary" },
  confirmed: { label: "Đã xác nhận", variant: "default" },
  arrived: { label: "Đã đến", variant: "info" },
  in_progress: { label: "Đang làm", variant: "info" },
  done: { label: "Hoàn thành", variant: "success" },
  no_show: { label: "Không đến", variant: "destructive" },
  cancelled: { label: "Đã hủy", variant: "destructive" },
};

export function statusLabel(value: string): { label: string; variant: BadgeVariant } {
  return statusLabels[value as AppointmentStatus] ?? { label: value, variant: "outline" };
}

/**
 * Lớp Tailwind (token màu) cho khối lịch theo trạng thái (chủ dự án 2026-11-17: bỏ nền pha màu — thẻ trắng gọn, trạng thái đọc qua
 * chấm + chữ). Đang làm nổi bằng viền đậm; đã xong lùi xuống nền xám nhạt; hủy / không đến gạch ngang.
 */
export const statusBlockClasses: Record<AppointmentStatus, string> = {
  booked: "bg-card text-foreground",
  confirmed: "bg-card text-foreground",
  arrived: "bg-card text-foreground",
  in_progress: "bg-card text-foreground ring-2 ring-foreground/80",
  done: "bg-muted text-muted-foreground",
  no_show: "bg-muted text-muted-foreground line-through",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export function statusBlockClass(value: string): string {
  return statusBlockClasses[value as AppointmentStatus] ?? "bg-card text-foreground";
}

/** Màu chấm trạng thái đi cùng nhãn chữ (không chỉ dựa vào màu: luôn có chữ hoặc aria-label). */
export const statusDotClasses: Record<AppointmentStatus, string> = {
  booked: "bg-muted-foreground/60",
  confirmed: "bg-primary",
  arrived: "bg-chart-2",
  in_progress: "bg-success animate-pulse motion-reduce:animate-none",
  done: "bg-success",
  no_show: "bg-destructive",
  cancelled: "bg-destructive",
};

export function statusDotClass(value: string): string {
  return statusDotClasses[value as AppointmentStatus] ?? "bg-muted-foreground/60";
}

export const sourceLabels: Record<string, string> = {
  bot: "Bot đặt qua chat",
  staff: "Nhân viên đặt",
  online: "Khách đặt online",
  walk_in: "Khách đến trực tiếp",
};

export function sourceLabel(value: string): string {
  return sourceLabels[value] ?? value;
}

export const eventKindLabels: Record<string, string> = {
  created: "Đã tạo",
  rescheduled: "Đã dời",
  cancelled: "Đã hủy",
  status_changed: "Đổi trạng thái",
  reminder_sent: "Đã nhắc",
  reminder_skipped: "Không nhắc được (khách chỉ có SĐT)",
  confirmed: "Khách xác nhận",
  brief_written: "AI đã tóm tắt",
  assigned: "Đã xếp người",
};

export function eventKindLabel(value: string): string {
  return eventKindLabels[value] ?? value;
}

export const actorLabels: Record<string, string> = {
  staff: "Nhân viên",
  bot: "Bot",
  customer: "Khách",
  system: "Hệ thống",
};

export function actorLabel(value: string): string {
  return actorLabels[value] ?? value;
}

/** Lỗi từng lần trong chuỗi lịch lặp (POST /appointments/series). */
export const seriesErrorLabels: Record<string, string> = {
  slot_unavailable: "Kín giờ",
  too_soon: "Quá gần",
  too_far: "Quá xa",
  branch_inactive: "Chi nhánh ngừng hoạt động",
  not_found: "Không tìm thấy",
};

export function seriesErrorLabel(value: string | null | undefined): string {
  if (!value) return "";
  return seriesErrorLabels[value] ?? value;
}

/** Trạng thái kết thúc: không còn thao tác (trừ ghi chú). */
export function isTerminal(status: string): boolean {
  return status === "done" || status === "no_show" || status === "cancelled";
}

/** Các trạng thái có thể chuyển tới từ trạng thái hiện tại (thứ tự = thứ tự nút). */
export function nextStatuses(status: string): AppointmentStatus[] {
  switch (status) {
    case "booked":
    case "confirmed":
      return ["arrived", "no_show"];
    case "arrived":
      return ["in_progress", "done"];
    case "in_progress":
      return ["done"];
    default:
      return [];
  }
}

/** Còn dời/hủy được không (chưa làm, chưa kết thúc). */
export function canReschedule(status: string): boolean {
  return status === "booked" || status === "confirmed";
}

export function canCancel(status: string): boolean {
  return status === "booked" || status === "confirmed" || status === "arrived";
}

// ---------- Múi giờ ----------

const formatterCache = new Map<string, Intl.DateTimeFormat>();

/** Múi giờ hợp lệ theo Intl; sai → múi giờ Việt Nam. */
export function safeTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return defaultTimeZone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return defaultTimeZone;
  }
}

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  const tz = safeTimeZone(timeZone);
  let f = formatterCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatterCache.set(tz, f);
  }
  return f;
}

export type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

/** Các phần ngày giờ của một thời điểm theo múi giờ cho trước. */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = partsFormatter(timeZone).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  // Một số bản ICU trả giờ "24" lúc 0h dù đã đặt h23.
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24, minute: get("minute"), second: get("second") };
}

/** Chênh lệch (phút) giữa múi giờ và UTC tại thời điểm `date`; Việt Nam = 420. */
export function tzOffsetMinutes(timeZone: string, date: Date): number {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - date.getTime()) / 60_000);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Thời điểm ISO → "yyyy-MM-ddTHH:mm" theo múi giờ doanh nghiệp (giá trị cho <input type="datetime-local">). */
export function toLocalInput(iso: string | Date, timeZone: string): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "";
  const p = zonedParts(date, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/**
 * "yyyy-MM-ddTHH:mm" (giờ địa phương doanh nghiệp) → ISO có offset cố định, ví dụ "2026-10-15T09:30:00+07:00".
 * Offset lấy từ Intl cho múi giờ đó tại thời điểm ấy (xấp xỉ; phút chuyển DST hiếm có thể lệch 1 giờ). Sai định dạng → null.
 */
export function fromLocalInput(value: string, timeZone: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const guess = new Date(`${value}:00Z`);
  if (Number.isNaN(guess.getTime())) return null;
  const first = tzOffsetMinutes(timeZone, guess);
  const offset = tzOffsetMinutes(timeZone, new Date(guess.getTime() - first * 60_000));
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `${value}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Ngày "yyyy-MM-dd" của một thời điểm theo múi giờ doanh nghiệp. */
export function dateKeyOf(iso: string | Date, timeZone: string): string {
  return toLocalInput(iso, timeZone).slice(0, 10);
}

/** Hôm nay theo múi giờ doanh nghiệp. */
export function todayKey(timeZone: string, now = Date.now()): string {
  return dateKeyOf(new Date(now), timeZone);
}

/** Số phút kể từ 0h (theo múi giờ doanh nghiệp) của một thời điểm. */
export function minutesOfDay(iso: string, timeZone: string): number {
  const p = zonedParts(new Date(iso), timeZone);
  return p.hour * 60 + p.minute;
}

/** "HH:mm" theo múi giờ doanh nghiệp. */
export function formatTime(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return "";
  const p = zonedParts(new Date(iso), timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** "09:30 – 10:30". */
export function formatTimeRange(startIso: string, endIso: string, timeZone: string): string {
  return `${formatTime(startIso, timeZone)} – ${formatTime(endIso, timeZone)}`;
}

/** "HH:mm dd/MM/yyyy" theo múi giờ doanh nghiệp. */
export function formatDateTimeTz(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return "";
  const p = zonedParts(new Date(iso), timeZone);
  return `${pad(p.hour)}:${pad(p.minute)} ${pad(p.day)}/${pad(p.month)}/${p.year}`;
}

// ---------- Ngày dạng "yyyy-MM-dd" (không phụ thuộc múi giờ) ----------

export function isDateKey(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime());
}

export function addDays(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Thứ trong tuần (0 = Chủ nhật) của ngày "yyyy-MM-dd". */
export function dayOfWeekOf(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

/** Thứ hai của tuần chứa ngày này. */
export function weekStart(key: string): string {
  const dow = dayOfWeekOf(key);
  return addDays(key, -((dow + 6) % 7));
}

/** 7 ngày T2 → CN của tuần chứa ngày này. */
export function weekDays(key: string): string[] {
  const start = weekStart(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** "T3 14/10" từ "2026-10-14". */
export function formatDayShort(key: string): string {
  const [, m, d] = key.split("-");
  return `${dayNames[dayOfWeekOf(key)]} ${d}/${m}`;
}

/** "Thứ ba, 14/10/2026". */
export function formatDayLong(key: string): string {
  const [y, m, d] = key.split("-");
  const names = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
  return `${names[dayOfWeekOf(key)]}, ${d}/${m}/${y}`;
}

/** Thời điểm ISO (offset doanh nghiệp) của 0h ngày `key`. */
export function startOfDayIso(key: string, timeZone: string): string {
  return fromLocalInput(`${key}T00:00`, timeZone) ?? `${key}T00:00:00Z`;
}

// ---------- Lưới lịch ngày ----------

export type GridRange = { startMinutes: number; endMinutes: number };

/** Khung giờ của lưới ngày: từ giờ mở sớm nhất tới giờ đóng muộn nhất trong tuần của chi nhánh; không có → 08:00–20:00. */
export function gridRange(hours: { openTime: string; closeTime: string }[] | null | undefined): GridRange {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const h of hours ?? []) {
    const o = hhmm(h.openTime);
    const c = hhmm(h.closeTime);
    if (o === null || c === null) continue;
    start = Math.min(start, o);
    end = Math.max(end, c);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) return { startMinutes: 8 * 60, endMinutes: 20 * 60 };
  return { startMinutes: Math.floor(start / 60) * 60, endMinutes: Math.ceil(end / 60) * 60 };
}

function hhmm(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 24 || mi > 59) return null;
  return h * 60 + mi;
}

/** Các mốc phút của lưới theo bước `slotMinutes`: [start, start+slot, ...) < end. */
export function gridSlots(range: GridRange, slotMinutes: number): number[] {
  const step = slotMinutes > 0 ? slotMinutes : 30;
  const result: number[] = [];
  for (let m = range.startMinutes; m < range.endMinutes; m += step) result.push(m);
  return result;
}

export function minutesToHHmm(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export type BlockLayout = { id: string; top: number; height: number };

/**
 * Vị trí khối lịch trên cột ngày: `top`, `height` tính bằng % chiều cao lưới. Khối ngoài khung bị cắt bớt; khối quá ngắn giữ tối thiểu 2% để bấm được.
 */
export function layoutBlocks(
  appointments: { id: string; startAt: string; endAt: string }[],
  range: GridRange,
  timeZone: string,
): BlockLayout[] {
  const total = range.endMinutes - range.startMinutes;
  if (total <= 0) return [];
  const result: BlockLayout[] = [];
  for (const a of appointments) {
    const sameDay = dateKeyOf(a.startAt, timeZone) === dateKeyOf(a.endAt, timeZone);
    const start = Math.max(range.startMinutes, minutesOfDay(a.startAt, timeZone));
    const rawEnd = sameDay ? minutesOfDay(a.endAt, timeZone) : range.endMinutes;
    const end = Math.min(range.endMinutes, rawEnd);
    if (end <= start) continue;
    const top = ((start - range.startMinutes) / total) * 100;
    const height = Math.max(((end - start) / total) * 100, 2);
    result.push({ id: a.id, top: round2(top), height: round2(height) });
  }
  return result;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Tên dịch vụ nối bằng dấu phẩy. */
export function serviceNames(items: { name: string }[]): string {
  return items.map((i) => i.name).join(", ");
}

export type SlotGroup = { startAt: string; staff: { id: string | null; name: string | null }[] };

/** Gom khung giờ trống theo giờ bắt đầu (một giờ có thể nhiều nhân viên rảnh), sắp theo giờ. */
export function groupSlots(slots: { staffMemberId: string | null; staffName: string | null; startAt: string }[]): SlotGroup[] {
  const map = new Map<string, SlotGroup>();
  for (const s of slots) {
    const key = new Date(s.startAt).toISOString();
    let g = map.get(key);
    if (!g) {
      g = { startAt: key, staff: [] };
      map.set(key, g);
    }
    if (!g.staff.some((x) => x.id === s.staffMemberId)) g.staff.push({ id: s.staffMemberId, name: s.staffName });
  }
  return [...map.values()].sort((a, b) => a.startAt.localeCompare(b.startAt));
}

/** Bot đặt, chưa có tóm tắt và mới tạo dưới 5 phút → AI đang viết. */
export function isBriefPending(appointment: { source: string; aiBrief: string | null }, createdAt: string | null | undefined, now: number): boolean {
  if (appointment.aiBrief || appointment.source !== "bot" || !createdAt) return false;
  return now - new Date(createdAt).getTime() < 5 * 60_000;
}

/** Tách lịch của một khách thành sắp tới (tăng dần) và đã qua (mới nhất trước, tối đa `pastLimit`). */
export function splitByNow<T extends { startAt: string }>(appointments: T[], now: number, pastLimit = 5): { upcoming: T[]; past: T[] } {
  const upcoming = appointments.filter((a) => new Date(a.startAt).getTime() >= now).sort((a, b) => a.startAt.localeCompare(b.startAt));
  const past = appointments
    .filter((a) => new Date(a.startAt).getTime() < now)
    .sort((a, b) => b.startAt.localeCompare(a.startAt))
    .slice(0, pastLimit);
  return { upcoming, past };
}

/** Chữ thường, bỏ dấu tiếng Việt (kể cả đ) để gõ "cham soc" tìm ra "Chăm sóc". */
function foldSearch(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
}

/** Lọc dịch vụ/gói trong hộp đặt lịch theo tên: mọi từ gõ vào phải có trong tên (không phân biệt dấu, thứ tự). Rỗng → giữ nguyên. */
export function filterByName<T extends { name: string }>(items: readonly T[], query: string): T[] {
  const words = foldSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...items];
  return items.filter((item) => {
    const name = foldSearch(item.name);
    return words.every((w) => name.includes(w));
  });
}

/**
 * Diễn giải `data` (JSON) của một dòng lịch sử lịch hẹn thành câu dễ đọc. Trước đây hiện nguyên "staff: null · start: 2026-…Z"
 * (chủ dự án báo 2026-11-29). Khóa BE gửi: start, from, to, staff, source, reason, status, kind. Khóa lạ thì bỏ qua, không hiện thô.
 */
export function describeEventData(
  data: string | null | undefined,
  timeZone: string,
  staffName: (id: string) => string | null | undefined,
): string | null {
  if (!data) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const d = parsed as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const parts: string[] = [];

  const start = text(d.start);
  if (start) parts.push(`Hẹn ${formatDateTimeTz(start, timeZone)}`);
  const from = text(d.from);
  const to = text(d.to);
  if (from && to) parts.push(`${formatDateTimeTz(from, timeZone)} → ${formatDateTimeTz(to, timeZone)}`);
  if ("staff" in d) {
    const id = text(d.staff);
    parts.push(id ? `Nhân viên: ${staffName(id) ?? "nhân viên khác"}` : "Nhân viên: tự xếp");
  }
  const source = text(d.source);
  if (source) parts.push(`Nguồn: ${sourceLabel(source)}`);
  const status = text(d.status);
  if (status) parts.push(`Trạng thái: ${statusLabel(status).label}`);
  const kind = text(d.kind);
  if (kind === "reminder1" || kind === "reminder2") parts.push(kind === "reminder1" ? "Nhắc lần 1" : "Nhắc lần 2");
  const reason = text(d.reason);
  if (reason) parts.push(`Lý do: ${reason}`);

  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Kỹ thuật viên làm được hết các dịch vụ đã chọn (không khai dịch vụ / chưa biết = làm được tất cả). */
export function canDoAll(serviceIds: readonly string[] | null | undefined, selected: readonly string[]): boolean {
  return !serviceIds || serviceIds.length === 0 || selected.every((id) => serviceIds.includes(id));
}

/**
 * Lý do cụ thể khi không có giờ trống, thay cho câu chung "ngày này không còn giờ trống" (chủ dự án yêu cầu 2026-11-29):
 * người được chọn không làm dịch vụ / chi nhánh chưa ai làm dịch vụ / người được chọn kín hoặc nghỉ. null = dùng câu chung.
 */
export function noSlotReason(
  selected: readonly string[],
  staffId: string | null,
  branchStaff: readonly { id: string; displayName: string; serviceIds?: readonly string[] | null }[],
): string | null {
  if (selected.length === 0 || branchStaff.length === 0) return null;
  if (staffId) {
    const chosen = branchStaff.find((s) => s.id === staffId);
    if (!chosen) return null;
    return canDoAll(chosen.serviceIds, selected)
      ? `${chosen.displayName} không còn giờ trống ngày này (kín lịch, nghỉ phép hoặc không có ca). Chọn ngày khác, người khác hoặc “Tự xếp”.`
      : `${chosen.displayName} chưa làm dịch vụ đã chọn. Chọn người khác hoặc “Tự xếp”.`;
  }

  return null;
}

/**
 * Không chỉ định ai mà hôm đó không kỹ thuật viên nào làm được (nghỉ, không ca, không làm dịch vụ) → vẫn đặt được nhưng lịch "chưa xếp người"
 * (chủ dự án chốt 2026-11-29: DN chưa khai kỹ thuật viên vẫn đặt được). Trả câu nhắc khi chi nhánh CÓ kỹ thuật viên mà mọi giờ trống đều chưa có người.
 */
export function unassignedNote(groups: readonly SlotGroup[], staffId: string | null, branchStaffCount: number): string | null {
  if (staffId || branchStaffCount === 0 || groups.length === 0) return null;
  return groups.every((g) => g.staff.every((s) => !s.id))
    ? "Hôm đó chưa có kỹ thuật viên nào làm được dịch vụ này (nghỉ, không có ca hoặc chưa khai dịch vụ làm được) — lịch sẽ để “Chưa xếp người”, xếp sau ở trang Lịch hẹn."
    : null;
}

// ---------- Lịch định kỳ (liệu trình nhiều buổi) ----------
//
// Kiểu "quy tắc lặp + ngoại lệ" như lịch iCalendar / Google Calendar: quy tắc (chu kỳ + các thứ + ngày bắt đầu + tổng số buổi) sinh ra
// danh sách buổi; từng buổi có thể dời hoặc bỏ riêng. Ngoại lệ gắn theo NGÀY GỐC quy tắc sinh ra (giống RECURRENCE-ID), nên đổi tổng
// số buổi không làm lệch các buổi đã chỉnh. Buổi bị bỏ thì quy tắc sinh thêm buổi ở cuối để vẫn đủ tổng số buổi.
// Lặp theo tuần: buổi đầu = ngày đầu tiên từ "ngày bắt đầu" rơi đúng một thứ đã chọn (không khóa thứ nào). Giao diện hiện chỉ dùng hằng tuần
// (chủ dự án 2026-12-01: "đơn giản thôi"); 2 tuần một lần / hằng tháng vẫn còn ở đây, có test, bật lại giao diện khi cần.

export type SeriesCycle = "weekly" | "biweekly" | "monthly";

const cycleDays: Record<SeriesCycle, number> = { weekly: 7, biweekly: 14, monthly: 30 };

/** Số ngày chu kỳ gửi BE (chỉ để lưu lại). */
export function seriesCycleDays(cycle: SeriesCycle): number {
  return cycleDays[cycle];
}

export const SERIES_MIN_SESSIONS = 2;

/** Tối đa 24 buổi (chủ dự án chốt 2026-12-01); hằng tháng tối đa 12 vì BE chỉ nhận chuỗi trong vòng 1 năm. */
export function seriesMaxSessions(cycle: SeriesCycle): number {
  return cycle === "monthly" ? 12 : 24;
}

/** Thứ hiện trên các nút chọn, T2 → CN. */
export const seriesWeekdayOrder = [1, 2, 3, 4, 5, 6, 0] as const;

/** "T2, T4, T6" theo thứ tự T2 → CN. */
export function weekdayList(weekdays: readonly number[], separator = ", "): string {
  return seriesWeekdayOrder
    .filter((d) => weekdays.includes(d))
    .map((d) => dayNames[d])
    .join(separator);
}

// ---- Sinh danh sách buổi ----

/** Ngoại lệ của một buổi (khóa = ngày gốc quy tắc sinh ra): dời sang ngày/giờ khác, hoặc bỏ. */
export type SeriesOverride = { date: string; time: string } | "removed";

export type SeriesRow = {
  /** Ngày gốc quy tắc sinh ra (khóa ngoại lệ). */
  key: string;
  date: string;
  /** "" = chưa chọn giờ. */
  time: string;
  /** Đã dời so với quy tắc. */
  edited: boolean;
  /** Trùng ngày giờ với một buổi khác trong chuỗi. */
  duplicate: boolean;
};

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Ngày buổi đầu theo quy tắc: lặp theo tuần = ngày đầu tiên từ `startDate` rơi đúng thứ đã chọn; hằng tháng = `startDate`. */
export function firstSeriesDate(startDate: string, weekdays: readonly number[], cycle: SeriesCycle): string | null {
  if (cycle === "monthly") return startDate;
  for (let i = 0; i < 7; i++) {
    const date = addDays(startDate, i);
    if (weekdays.includes(dayOfWeekOf(date))) return date;
  }
  return null; // chưa chọn thứ nào
}

/** Ngày các buổi theo quy tắc (chưa áp ngoại lệ). Dừng sau ~2 năm để không lặp vô hạn. */
function* seriesRuleDates(startDate: string, weekdays: readonly number[], cycle: SeriesCycle): Generator<string> {
  if (cycle === "monthly") {
    const [y, m, d] = startDate.split("-").map(Number);
    for (let k = 0; k < 25; k++) {
      const month = m - 1 + k;
      const year = y + Math.floor(month / 12);
      const monthIndex = month % 12;
      const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate(); // 31/1 → 28/2 (hoặc 29/2)
      yield `${year}-${pad(monthIndex + 1)}-${pad(Math.min(d, lastDay))}`;
    }
    return;
  }
  const first = firstSeriesDate(startDate, weekdays, cycle);
  if (!first) return;
  const everyWeeks = cycle === "biweekly" ? 2 : 1;
  const offset = (dayOfWeekOf(first) + 6) % 7; // số ngày từ thứ hai của tuần buổi đầu → tuần chẵn/lẻ tính từ tuần buổi đầu
  for (let i = 0; i <= 730; i++) {
    const date = addDays(first, i);
    if (Math.floor((i + offset) / 7) % everyWeeks === 0 && weekdays.includes(dayOfWeekOf(date))) yield date;
  }
}

/**
 * Danh sách buổi của chuỗi lịch: quy tắc + ngoại lệ, xếp theo ngày giờ thật. Buổi bị bỏ nằm trong `removed` (ngày gốc) và được bù
 * bằng buổi kế tiếp của quy tắc. `time` = "" vẫn sinh được danh sách ngày (chưa chọn giờ).
 */
export function buildSeriesPlan({
  startDate,
  time,
  weekdays,
  cycle,
  total,
  overrides,
}: {
  startDate: string;
  time: string;
  weekdays: readonly number[];
  cycle: SeriesCycle;
  total: number;
  overrides: Readonly<Record<string, SeriesOverride>>;
}): { rows: SeriesRow[]; removed: string[] } {
  const rows: SeriesRow[] = [];
  const removed: string[] = [];
  for (const key of seriesRuleDates(startDate, weekdays, cycle)) {
    if (rows.length >= total) break;
    const override = overrides[key];
    if (override === "removed") {
      removed.push(key);
      continue;
    }
    const date = override?.date ?? key;
    const at = override?.time ?? time;
    rows.push({ key, date, time: at, edited: Boolean(override) && (date !== key || at !== time), duplicate: false });
  }
  rows.sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  const count = new Map<string, number>();
  for (const row of rows) if (row.time) count.set(`${row.date}T${row.time}`, (count.get(`${row.date}T${row.time}`) ?? 0) + 1);
  for (const row of rows) row.duplicate = (count.get(`${row.date}T${row.time}`) ?? 0) > 1;
  return { rows, removed };
}

/** Câu đọc lại cho khách: "T4, T7 hằng tuần · 09:00 · 8 buổi · T4 03/12 → T7 26/12 (khoảng 4 tuần)". */
export function seriesSentence(rows: readonly SeriesRow[], weekdays: readonly number[], cycle: SeriesCycle, time: string): string {
  if (rows.length === 0) return "";
  const first = rows[0].date;
  const last = rows[rows.length - 1].date;
  const rhythm =
    cycle === "monthly" ? `Ngày ${rows[0].key.slice(8, 10)} hằng tháng` : `${weekdayList(weekdays)} ${cycle === "biweekly" ? "2 tuần một lần" : "hằng tuần"}`;
  const length = cycle === "monthly" ? "" : ` (khoảng ${Math.max(1, Math.ceil((daysBetween(first, last) + 1) / 7))} tuần)`;
  return [rhythm, time, `${rows.length} buổi`, `${formatDayShort(first)} → ${formatDayShort(last)}${length}`].filter(Boolean).join(" · ");
}

/** Buổi cuối cách buổi đầu quá 1 năm → BE từ chối. */
export function seriesTooLong(rows: readonly SeriesRow[]): boolean {
  if (rows.length < 2) return false;
  return daysBetween(rows[0].date, rows[rows.length - 1].date) > 366;
}

export type SeriesRowStatus = "loading" | "free" | "busy" | "closed" | "error";

/**
 * Buổi có trống không, theo khung giờ trống của ngày đó (GET /appointments/availability): `undefined` = đang tải, `null` = lỗi.
 * Chọn nhân viên → chỉ xét giờ người đó rảnh. Chỉ để tham khảo: khi đặt, BE kiểm tra lại từng buổi.
 */
export function seriesRowStatus(
  slots: readonly { staffMemberId: string | null; startAt: string }[] | null | undefined,
  staffId: string | null,
  time: string,
  timeZone: string,
): SeriesRowStatus {
  if (slots === undefined) return "loading";
  if (slots === null) return "error";
  const mine = staffId ? slots.filter((s) => s.staffMemberId === staffId) : slots;
  if (mine.length === 0) return "closed";
  return mine.some((s) => formatTime(s.startAt, timeZone) === time) ? "free" : "busy";
}

// ---------- Hàng chờ: khoảng thời gian khách muốn ----------
//
// Trước đây hai ô ngày-giờ "Muốn từ / Đến" chọn tới từng phút (12:33 PM) — chủ dự án thấy khó dùng (2026-12-01). Giờ: Ngày + Chờ trong
// (chỉ ngày này / 3 ngày / 1 tuần / 2 tuần) + Khung giờ (cả ngày / sáng / chiều / tối, chỉ khi một ngày). BE so một khoảng liền mạch với chỗ
// vừa trống, nên chờ nhiều ngày = giờ nào cũng được (không lọc theo buổi từng ngày).

export type WaitlistPart = "all" | "morning" | "afternoon" | "evening";

export const waitlistParts: { value: WaitlistPart; label: string; from: string; to: string }[] = [
  { value: "all", label: "Cả ngày", from: "00:00", to: "23:59" },
  { value: "morning", label: "Sáng", from: "08:00", to: "12:00" },
  { value: "afternoon", label: "Chiều", from: "12:00", to: "17:00" },
  { value: "evening", label: "Tối", from: "17:00", to: "21:00" },
];

export type WaitlistSpan = "1" | "3" | "7" | "14";

export const waitlistSpans: { value: WaitlistSpan; label: string }[] = [
  { value: "1", label: "Chỉ ngày này" },
  { value: "3", label: "3 ngày" },
  { value: "7", label: "1 tuần" },
  { value: "14", label: "2 tuần" },
];

/** Khoảng "yyyy-MM-ddTHH:mm" (giờ doanh nghiệp) gửi BE. */
export function waitlistWindow(date: string, span: WaitlistSpan, part: WaitlistPart): { from: string; to: string } {
  const days = Number(span);
  if (days > 1) return { from: `${date}T00:00`, to: `${addDays(date, days - 1)}T23:59` };
  const p = waitlistParts.find((x) => x.value === part) ?? waitlistParts[0];
  return { from: `${date}T${p.from}`, to: `${date}T${p.to}` };
}

/** "Chiều T4 02/12 (12:00–17:00)" · "Cả ngày T4 02/12" · "Từ T4 02/12 đến T3 08/12, giờ nào cũng được". */
export function waitlistSummary(date: string, span: WaitlistSpan, part: WaitlistPart): string {
  const days = Number(span);
  if (days > 1) return `Từ ${formatDayShort(date)} đến ${formatDayShort(addDays(date, days - 1))}, giờ nào cũng được`;
  const p = waitlistParts.find((x) => x.value === part) ?? waitlistParts[0];
  return p.value === "all" ? `Cả ngày ${formatDayShort(date)}` : `${p.label} ${formatDayShort(date)} (${p.from}–${p.to})`;
}

/**
 * Link mở đúng một lịch trên trang Lịch hẹn: đúng ngày, đúng chi nhánh, cuộn tới + nháy sáng ô lịch (?focus=). Lịch đã hủy → bật sẵn
 * "hiện lịch đã hủy" để ô lịch có mặt trên lưới.
 */
export function appointmentHref(appointment: { id: string; startAt: string; branchId: string; status: string }, timeZone: string): string {
  const query = new URLSearchParams({ date: dateKeyOf(appointment.startAt, timeZone), focus: appointment.id, branch: appointment.branchId });
  if (appointment.status === "cancelled") query.set("cancelled", "1");
  return `/appointments?${query}`;
}
