/**
 * Logic thuần của kênh "Zalo cá nhân" (docs/ZALO-PERSONAL-PLAN.md mục 6.1, 6.5 ở repo BE): trạng thái nick, phiên quét QR,
 * cài đặt, người quen. Tách khỏi giao diện để test được.
 */
import type { ChannelConnection, ChannelsInfo, Schemas } from "@/lib/api/client";

export type ZaloPeer = Schemas["ZaloPeerResponse"];

export function isPersonal(c: Pick<ChannelConnection, "channel">): boolean {
  return c.channel === "zalopersonal";
}

/** Số nick đã kết nối so với giới hạn mỗi doanh nghiệp. `full` = không thêm được nick mới. */
export function personalSlots(info: Pick<ChannelsInfo, "connections" | "personalMaxAccounts">): { used: number; max: number; full: boolean } {
  const used = info.connections.filter(isPersonal).length;
  return { used, max: info.personalMaxAccounts, full: used >= info.personalMaxAccounts };
}

// ---------------------------------------------------------------------------------------------------------------------
// Trạng thái một nick
// ---------------------------------------------------------------------------------------------------------------------

export type NickStatusKey =
  | "running"
  | "starting"
  | "reconnecting"
  | "stale"
  | "stopped"
  | "opened_elsewhere"
  | "session_expired"
  | "proxy_failing"
  | "disconnected";

export type NickStatus = {
  key: NickStatusKey;
  /** Chữ trên nhãn trạng thái. */
  label: string;
  /** Một dòng: chuyện gì đang xảy ra và chủ doanh nghiệp cần làm gì (hoặc không cần làm gì). */
  hint: string;
  tone: "success" | "warning" | "muted";
  /** Nút cần hiện: kết nối lại bằng phiên đã lưu, hoặc quét QR lại (phiên hết hạn). */
  action: "reconnect" | "rescan" | null;
  /** Đang chạy ổn định → không cần hỏi lại trạng thái thường xuyên. */
  settled: boolean;
  /** Đang chuyển trạng thái (hiện vòng xoay). */
  busy: boolean;
};

const statuses: Record<NickStatusKey, Omit<NickStatus, "key">> = {
  running: { label: "Đang chạy", hint: "Bot đang trả lời khách nhắn vào nick này.", tone: "success", action: null, settled: true, busy: false },
  starting: { label: "Đang kết nối", hint: "Đang đăng nhập nick, thường mất vài giây.", tone: "muted", action: null, settled: false, busy: true },
  reconnecting: {
    label: "Đang kết nối lại",
    hint: "Mạng chập chờn, hệ thống đang tự nối lại. Bạn không cần làm gì.",
    tone: "warning",
    action: null,
    settled: false,
    busy: true,
  },
  stale: {
    label: "Mất liên lạc với máy chủ kết nối",
    hint: "Sự cố phía Remi, hệ thống đang tự xử lý. Bạn không cần làm gì.",
    tone: "warning",
    action: null,
    settled: false,
    busy: false,
  },
  stopped: { label: "Đang tạm dừng", hint: "Hệ thống sẽ tự chạy lại nick trong ít phút.", tone: "muted", action: null, settled: false, busy: false },
  opened_elsewhere: {
    label: "Bị ngắt vì mở Zalo Web",
    hint: "Đã ngắt vì nick vừa mở Zalo trên trình duyệt ở nơi khác — đóng Zalo Web rồi bấm Kết nối lại.",
    tone: "warning",
    action: "reconnect",
    settled: false,
    busy: false,
  },
  session_expired: {
    label: "Cần quét lại mã QR",
    hint: "Phiên đăng nhập hết hạn — quét lại mã QR bằng đúng nick này. Cài đặt và người quen được giữ nguyên.",
    tone: "warning",
    action: "rescan",
    settled: false,
    busy: false,
  },
  proxy_failing: {
    label: "Đường kết nối riêng đang lỗi",
    hint: "Đường kết nối riêng (IP) đang lỗi — Remi đang xử lý. Bot tạm dừng ở nick này tới khi sửa xong.",
    tone: "warning",
    action: "reconnect",
    settled: false,
    busy: false,
  },
  disconnected: {
    label: "Đã ngắt",
    hint: "Bot đã dừng ở nick này. Bấm Kết nối lại để chạy tiếp.",
    tone: "warning",
    action: "reconnect",
    settled: false,
    busy: false,
  },
};

/**
 * Gộp ba nguồn BE trả về thành một trạng thái dễ hiểu:
 * `status` (active | needsreauth | disconnected) — kết nối còn dùng được không;
 * `personal.listenerState` — sidecar đang làm gì với nick;
 * `lastError` (zp:opened_elsewhere | zp:session_expired | zp:proxy_failing) — vì sao bị ngắt.
 */
export function nickStatus(c: Pick<ChannelConnection, "status" | "lastError" | "personal">): NickStatus {
  const listener = c.personal?.listenerState ?? "starting";
  const error = c.lastError;
  const pick = (key: NickStatusKey): NickStatus => ({ key, ...statuses[key] });

  if (c.status === "needsreauth" || error === "zp:session_expired" || listener === "sessionexpired") return pick("session_expired");
  if (error === "zp:opened_elsewhere" || listener === "openedelsewhere") return pick("opened_elsewhere");
  if (error === "zp:proxy_failing" || listener === "proxyfailing") return pick("proxy_failing");
  if (c.status !== "active") return pick("disconnected");

  switch (listener) {
    case "connected":
      return pick("running");
    case "reconnecting":
      return pick("reconnecting");
    case "stale":
      return pick("stale");
    case "stopped":
      return pick("stopped");
    default:
      return pick("starting");
  }
}

/** Chữ viết tắt của tên nick cho ô nhận diện ("Remi Hau" → "RH", "Lan" → "L"). */
export function nickInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "Z";
  const first = words[0][0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export type CustomerDayBar = { value: number; percent: number; label: string; isToday: boolean };

export type CustomerDays = {
  /** Khách có tin qua lại hôm nay (phần tử cuối). */
  today: number;
  /** Ngày nhiều khách nhất trong 7 ngày. */
  peak: number;
  /** Cũ → mới; `percent` theo ngày nhiều nhất (ngày 0 khách vẫn có vạch thấp 6% để thấy là có ngày đó). */
  bars: CustomerDayBar[];
  /** Câu cho trình đọc màn hình. */
  summary: string;
};

/**
 * Số khách 7 ngày của một nick (`personal.customersDaily`, BE trả cũ → mới, phần tử cuối = hôm nay) cho thẻ nick.
 * Thiếu / sai độ dài → coi như 0 để thẻ vẫn vẽ đủ 7 cột. Nhãn thứ tính lùi từ `now`.
 */
export function customerDays(daily: readonly number[] | null | undefined, now: Date = new Date()): CustomerDays {
  const values = Array.from({ length: 7 }, (_, i) => {
    const v = daily && daily.length === 7 ? daily[i] : 0;
    return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
  });
  const peak = Math.max(0, ...values);
  const bars = values.map((value, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
    return {
      value,
      percent: peak > 0 ? Math.max(6, Math.round((value / peak) * 100)) : 6,
      label: i === 6 ? "Hôm nay" : weekdays[day.getDay()],
      isToday: i === 6,
    };
  });
  const summary = `7 ngày qua: ${bars.map((b) => `${b.label} ${b.value}`).join(", ")} khách`;
  return { today: values[6], peak, bars, summary };
}

// ---------------------------------------------------------------------------------------------------------------------
// Phiên quét QR
// ---------------------------------------------------------------------------------------------------------------------

export type LoginState = "starting" | "qr" | "scanned" | "success" | "expired" | "declined" | "error";

const loginStates: readonly LoginState[] = ["starting", "qr", "scanned", "success", "expired", "declined", "error"];

export function toLoginState(state: string): LoginState {
  return (loginStates as readonly string[]).includes(state) ? (state as LoginState) : "error";
}

/** Trạng thái cuối: dừng hỏi máy chủ. */
export function isTerminalLogin(state: LoginState): boolean {
  return state === "success" || state === "expired" || state === "declined" || state === "error";
}

/**
 * Kết quả một lượt hỏi trạng thái → trạng thái hiển thị. 404 = phiên không còn (quá 6 phút hoặc đã hủy) → coi như mã hết hạn.
 * Lỗi tạm (mất mạng, máy chủ bận) → null: giữ trạng thái đang có và hỏi lại lượt sau.
 */
export function loginStateFromPoll(result: { ok: true; state: string } | { ok: false; status: number }): LoginState | null {
  if (result.ok) return toLoginState(result.state);
  return result.status === 404 ? "expired" : null;
}

/** Ảnh QR từ BE là PNG base64 không có tiền tố. Chuỗi lạ (không phải base64) → null, không đưa vào thẻ img. */
export function qrImageSrc(qrPng: string | null | undefined): string | null {
  const data = qrPng?.replace(/\s/g, "") ?? "";
  return /^[A-Za-z0-9+/]+={0,2}$/.test(data) ? `data:image/png;base64,${data}` : null;
}

export function loginCopy(state: LoginState, error?: string | null): { title: string; text: string } {
  switch (state) {
    case "starting":
      return { title: "Đang tạo mã QR...", text: "Chờ vài giây." };
    case "qr":
      return { title: "Quét mã này bằng Zalo trên điện thoại", text: "Mã có hiệu lực vài phút." };
    case "scanned":
      return { title: "Đã quét — bấm xác nhận trên điện thoại", text: "Zalo trên điện thoại đang hỏi bạn có đăng nhập không. Bấm Đăng nhập để hoàn tất." };
    case "success":
      return { title: "Đã kết nối", text: "Bot bắt đầu trả lời khách nhắn vào nick này." };
    case "expired":
      return { title: "Mã đã hết hạn", text: "Bấm Tạo mã mới rồi quét lại." };
    case "declined":
      return { title: "Bạn đã từ chối đăng nhập trên điện thoại", text: "Nếu bấm nhầm, tạo mã mới rồi quét lại." };
    case "error":
      return { title: "Chưa kết nối được", text: error?.trim() || "Có lỗi khi đăng nhập Zalo. Vui lòng thử lại." };
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Cài đặt nick
// ---------------------------------------------------------------------------------------------------------------------

export const maxPauseMinutes = 1440;

/** Ô "Bot tạm im (phút)": số nguyên 0–1440. Trả về số, hoặc câu lỗi hiện dưới ô. */
export function parsePauseMinutes(text: string): { ok: true; value: number } | { ok: false; error: string } {
  const value = text.trim();
  if (!value) return { ok: false, error: "Nhập số phút (0 nếu không muốn bot tạm im)." };
  if (!/^\d+$/.test(value)) return { ok: false, error: "Chỉ nhập số nguyên từ 0 đến 1440." };
  const minutes = Number(value);
  if (minutes > maxPauseMinutes) return { ok: false, error: "Tối đa 1440 phút (1 ngày)." };
  return { ok: true, value: minutes };
}

// ---------------------------------------------------------------------------------------------------------------------
// Người quen nhắn
// ---------------------------------------------------------------------------------------------------------------------

export type PeerKind = "pending" | "customer" | "private";

export const peerTabs: { value: PeerKind; label: string; empty: string }[] = [
  { value: "pending", label: "Chờ phân loại", empty: "Chưa có bạn bè nào nhắn vào nick. Ai nhắn sẽ hiện ở đây để bạn chọn là khách hay riêng tư." },
  { value: "customer", label: "Khách", empty: "Chưa có ai. Người lạ nhắn vào nick được coi là khách ngay; bạn bè thì cần bạn đánh dấu." },
  { value: "private", label: "Riêng tư", empty: "Chưa có ai. Người được đánh dấu riêng tư sẽ không bao giờ được bot đọc hay trả lời." },
];

/** Nút phân loại cho từng tab: chờ → khách / riêng tư; khách → riêng tư; riêng tư → khách. */
export function peerActions(kind: PeerKind): ("customer" | "private")[] {
  if (kind === "pending") return ["customer", "private"];
  return kind === "customer" ? ["private"] : ["customer"];
}

export function peerName(p: Pick<ZaloPeer, "displayName" | "externalUserId">): string {
  return p.displayName?.trim() || p.externalUserId;
}

/** Câu xác nhận ngắn sau khi phân loại. */
export function peerDecisionText(name: string, kind: "customer" | "private"): string {
  return kind === "customer"
    ? `Đã đánh dấu ${name} là khách. Bot trả lời từ tin nhắn tiếp theo của người này.`
    : `Đã để ${name} ở mục riêng tư. Bot sẽ bỏ qua mọi tin của người này.`;
}
