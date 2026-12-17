/**
 * Trang "Zalo cá nhân" (hub nick + thêm số + đang chăm sóc) và trang chi tiết một nick: logic thuần, tách khỏi giao diện để test.
 * Phễu chăm sóc từ `stateCounts`, trạng thái nick nhìn là hiểu, câu "vừa xong", cách chia số cho các nick, số tổng đầu trang.
 * Nguồn: GET /zalo-outreach/summary (hàng đợi, số theo trạng thái, việc gần nhất) + GET /channels (kết nối của nick).
 */
import type { ChannelConnection, Schemas } from "@/lib/api/client";
import { isPersonal, nickStatus } from "@/lib/zalo-personal";
import { nextSendLabel, usagePercent } from "@/lib/zalo-pacing";
import { formatVnDayTime } from "@/lib/format";

export type OutreachSummary = Schemas["OutreachSummaryResponse"];
export type OutreachActivity = Schemas["OutreachActivityResponse"];
export type OutreachAllocation = Schemas["OutreachAllocationResponse"];

type NickConnection = Pick<ChannelConnection, "status" | "lastError" | "personal">;

// ---------------------------------------------------------------------------------------------------------------------
// Phễu chăm sóc
// ---------------------------------------------------------------------------------------------------------------------

export type FunnelKey = "queued" | "reached" | "messaged" | "replied";

export type FunnelSegment = { key: FunnelKey; label: string; value: number; percent: number };

export type EndedKey = "nozalo" | "noreply" | "declined" | "expired" | "stopped" | "failed" | "archived";

export type Funnel = {
  /** Chờ lượt → Đã mời/kết bạn → Đã nhắn → Đã trả lời (giá trị 0 vẫn có, để chú thích đủ 4 bước). */
  segments: FunnelSegment[];
  /** Đang chăm sóc = còn bước để làm: chờ lượt + đã mời + đã kết bạn + đã nhắn (chưa trả lời). */
  caring: number;
  /** Tổng các bước trên thanh (đang chăm sóc + đã trả lời). */
  total: number;
  /** Kết thúc không thành (chỉ mục > 0), theo thứ tự cố định. */
  ended: { key: EndedKey; label: string; value: number }[];
  endedTotal: number;
  /** Câu cho trình đọc màn hình. */
  summary: string;
};

const segmentLabels: Record<FunnelKey, string> = {
  queued: "Chờ lượt",
  reached: "Đã mời/kết bạn",
  messaged: "Đã nhắn",
  replied: "Đã trả lời",
};

const endedLabels: Record<EndedKey, string> = {
  nozalo: "không có Zalo",
  noreply: "cần gọi điện",
  declined: "từ chối",
  expired: "hết hạn",
  stopped: "đã dừng",
  failed: "lỗi",
  archived: "lưu trữ",
};

function count(counts: Record<string, number> | null | undefined, key: string): number {
  const v = counts?.[key];
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}

/** Phần trăm làm tròn sao cho tổng đúng 100 (phần dư chia cho ô có phần lẻ lớn nhất). Tổng 0 → toàn 0. */
export function roundedPercents(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / total) * 100);
  const floors = raw.map(Math.floor);
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i] += 1;
    rest -= 1;
  }
  return floors;
}

/** Phễu của một nick (hoặc cả doanh nghiệp khi cộng `stateCounts` các nick). Thiếu khóa = 0. */
export function funnel(stateCounts: Record<string, number> | null | undefined): Funnel {
  const values: Record<FunnelKey, number> = {
    queued: count(stateCounts, "queued"),
    reached: count(stateCounts, "invited") + count(stateCounts, "friend"),
    messaged: count(stateCounts, "messaged"),
    // "Đã trả lời" gồm cả người sau đó đã nguội và người đã thành khách (đã đi tới bước trả lời / chốt).
    replied: count(stateCounts, "replied") + count(stateCounts, "cold") + count(stateCounts, "converted"),
  };
  const keys: FunnelKey[] = ["queued", "reached", "messaged", "replied"];
  const percents = roundedPercents(keys.map((k) => values[k]));
  const segments = keys.map((key, i) => ({ key, label: segmentLabels[key], value: values[key], percent: percents[i] }));
  const caring = values.queued + values.reached + values.messaged;
  const ended = (Object.keys(endedLabels) as EndedKey[])
    .map((key) => ({ key, label: endedLabels[key], value: count(stateCounts, key) }))
    .filter((e) => e.value > 0);
  const endedTotal = ended.reduce((a, e) => a + e.value, 0);
  const summary =
    caring + values.replied === 0
      ? "Chưa có ai trong phễu chăm sóc."
      : `${segments.map((s) => `${s.label}: ${s.value} người`).join(", ")}.`;
  return { segments, caring, total: caring + values.replied, ended, endedTotal, summary };
}

/** "Đã xong: 5 không có Zalo · 2 im lặng" — null khi chưa ai kết thúc. */
export function endedLine(f: Pick<Funnel, "ended">): string | null {
  return f.ended.length === 0 ? null : `Đã xong: ${f.ended.map((e) => `${e.value} ${e.label}`).join(" · ")}`;
}

/** Cộng `stateCounts` của nhiều nick (đầu trang). */
export function mergeStateCounts(list: { stateCounts?: Record<string, number> | null }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of list) {
    for (const k of Object.keys(item.stateCounts ?? {})) out[k] = (out[k] ?? 0) + count(item.stateCounts, k);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Trạng thái nick nhìn là hiểu
// ---------------------------------------------------------------------------------------------------------------------

export type HubStatusKey = "running" | "off_hours" | "slow" | "paused" | "rescan" | "reconnect" | "connecting" | "unknown";

export type HubStatus = {
  key: HubStatusKey;
  /** Chữ trên viên trạng thái. */
  label: string;
  /** Một dòng giải thích (giờ chạy lại, lý do, việc cần làm); null khi đang chạy bình thường. */
  detail: string | null;
  tone: "success" | "warning" | "destructive" | "muted";
  /** Chấm nhịp đập: nick đang gửi. */
  live: boolean;
  /** Đang chuyển trạng thái (vòng xoay). */
  busy: boolean;
  /** Tính là "nick đang chạy" ở đầu trang (kể cả ngoài giờ gửi, phanh chậm). */
  connected: boolean;
  /** Nút việc cần làm của chủ doanh nghiệp. */
  action: "reconnect" | "rescan" | null;
};

/**
 * Gộp kết nối (/channels) với hàng đợi (/zalo-outreach/summary) thành MỘT trạng thái, theo thứ tự quan trọng:
 * mất kết nối (quét lại QR / kết nối lại) → đang nối → phanh tạm dừng → ngoài giờ gửi → phanh chậm → đang chạy.
 * Chưa có dữ liệu kết nối → "Đang kiểm tra" (không đoán là đang chạy).
 */
export function nickHubStatus(
  connection: NickConnection | null | undefined,
  summary: (Pick<OutreachSummary, "level" | "nextSendAt"> & Partial<Pick<OutreachSummary, "holdingForReplies">>) | null | undefined,
  now: Date = new Date(),
): HubStatus {
  const base = { live: false, busy: false, connected: false, action: null } as const;
  if (!connection) return { ...base, key: "unknown", label: "Đang kiểm tra", detail: null, tone: "muted" };

  const s = nickStatus(connection);
  if (s.key === "session_expired") {
    return { ...base, key: "rescan", label: "Mất kết nối – cần quét lại QR", detail: s.hint, tone: "destructive", action: "rescan" };
  }
  if (s.key === "opened_elsewhere" || s.key === "proxy_failing" || s.key === "disconnected") {
    return { ...base, key: "reconnect", label: "Mất kết nối", detail: s.hint, tone: "destructive", action: "reconnect" };
  }
  if (s.key !== "running") {
    return { ...base, key: "connecting", label: s.label, detail: s.hint, tone: s.tone === "warning" ? "warning" : "muted", busy: s.busy };
  }

  const level = summary?.level ?? connection.personal?.outreachLevel ?? "normal";
  if (level === "paused") {
    const until = connection.personal?.outreachPausedUntil;
    return {
      ...base,
      key: "paused",
      label: "Tạm dừng",
      detail: `Phanh tự động: tạm dừng mời và nhắn người mới${until ? ` đến ${formatVnDayTime(until)}` : ""}. Bot vẫn trả lời khách nhắn tới.`,
      tone: "destructive",
      connected: false,
    };
  }
  if (summary?.nextSendAt) {
    return { ...base, key: "off_hours", label: "Ngoài giờ gửi", detail: nextSendLabel(summary.nextSendAt, now), tone: "muted", connected: true };
  }
  if (level === "slow") {
    return {
      ...base,
      key: "slow",
      label: "Phanh chậm",
      detail: "Gửi chậm lại một nửa vì khách phản hồi kém. Xem lại danh sách hoặc lời chào.",
      tone: "warning",
      live: true,
      connected: true,
    };
  }
  // Đã dùng 70% lượt tin hôm nay: vẫn chạy (trả lời khách), chỉ tạm ngưng người mới tới mai — dành lượt cho khách đang chat.
  const detail = summary?.holdingForReplies ? "Hôm nay đã dùng gần hết lượt tin: tạm ngưng nhắn người mới tới mai, dành lượt trả lời khách đang chat." : null;
  return { ...base, key: "running", label: "Đang chạy", detail, tone: "success", live: true, connected: true };
}

/**
 * Nick được chia số khi dán danh sách — cùng luật với BE (OutreachService.RunningNicksAsync): kết nối còn hiệu lực (status active),
 * phanh không ở mức tạm dừng, hôm nay còn được nhắn người mới.
 */
export function canReceiveNumbers(
  connection: Pick<ChannelConnection, "status"> | null | undefined,
  summary: Pick<OutreachSummary, "level" | "limits"> | null | undefined,
): boolean {
  if (!connection || connection.status !== "active") return false;
  if (summary?.level === "paused") return false;
  return (summary?.limits.newContactsPerDay ?? 1) > 0;
}

/** Vì sao nick không nhận số (dòng mờ cạnh ô chọn). */
export function notReceivingReason(status: HubStatus, summary: Pick<OutreachSummary, "limits"> | null | undefined): string {
  if (status.key === "paused") return "Đang tạm dừng";
  if (status.action === "rescan") return "Cần quét lại QR";
  if (status.action === "reconnect") return "Mất kết nối";
  if (summary && summary.limits.newContactsPerDay <= 0) return "Hôm nay không nhắn người mới";
  return "Chưa sẵn sàng";
}

// ---------------------------------------------------------------------------------------------------------------------
// Hôm nay đã dùng
// ---------------------------------------------------------------------------------------------------------------------

export type TodayRow = { key: "newContacts" | "messages"; label: string; used: number; limit: number; percent: number; full: boolean };

/** Hai thanh nhỏ trên thẻ nick: người mới đã nhắn / được phép, tin đã gửi / được phép. */
export function todayUsage(limits: OutreachSummary["limits"], usage: OutreachSummary["usage"]): TodayRow[] {
  const row = (key: TodayRow["key"], label: string, used: number, limit: number): TodayRow => ({
    key,
    label,
    used,
    limit,
    percent: usagePercent(used, limit),
    full: limit > 0 && used >= limit,
  });
  return [row("newContacts", "Người mới", usage.newContacts, limits.newContactsPerDay), row("messages", "Tin", usage.messages, limits.messagesPerDay)];
}

// ---------------------------------------------------------------------------------------------------------------------
// Hoạt động gần đây
// ---------------------------------------------------------------------------------------------------------------------

const verbs: Record<string, string> = {
  queued: "Vào hàng chờ",
  nozalo: "Không có Zalo",
  invited: "Đã gửi lời mời",
  friend: "Đã kết bạn",
  messaged: "Đã nhắn chào",
  replied: "Khách trả lời",
  declined: "Từ chối",
  expired: "Lời mời hết hạn",
  noreply: "Im 24 giờ – cần gọi điện",
  stopped: "Đã dừng chăm sóc",
  failed: "Gửi lỗi",
  converted: "Đã thành khách",
  cold: "Đã nguội – cần gọi điện",
  archived: "Lưu trữ",
};

/** Động từ cho một việc của nick theo trạng thái hiện tại của người đó. */
export function activityVerb(state: string): string {
  return verbs[state] ?? "Cập nhật";
}

/** Tên người trong dòng hoạt động: tên khách, không có thì SĐT đã che. */
export function activityName(a: Pick<OutreachActivity, "name" | "phoneMasked">): string {
  return a.name?.trim() || a.phoneMasked || "Khách";
}

/** "vừa xong", "2 phút trước", "3 giờ trước", "hôm qua", "4 ngày trước". Thời điểm lệch tương lai (đồng hồ máy) → "vừa xong". */
export function timeAgo(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return "";
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at)) return "";
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "hôm qua" : `${days} ngày trước`;
}

export type LatestActivity = { prefix: "Vừa xong" | "Gần nhất"; verb: string; name: string; ago: string };

/** Dòng "Vừa xong: Đã nhắn chào chị Hoa · 2 phút trước" trên thẻ nick (trong 1 giờ là "Vừa xong", cũ hơn là "Gần nhất"). */
export function latestActivity(recent: OutreachActivity[] | null | undefined, now: number = Date.now()): LatestActivity | null {
  const a = recent?.[0];
  if (!a) return null;
  const fresh = now - new Date(a.at).getTime() < 60 * 60_000;
  return { prefix: fresh ? "Vừa xong" : "Gần nhất", verb: activityVerb(a.state), name: activityName(a), ago: timeAgo(a.at, now) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Chia số cho các nick
// ---------------------------------------------------------------------------------------------------------------------

export type AssignMode = "auto" | "single";

/** Mặc định chia tự động khi có từ 2 nick nhận số; còn lại giao cho một nick. */
export function defaultAssignMode(receivingCount: number): AssignMode {
  return receivingCount >= 2 ? "auto" : "single";
}

/**
 * Phần "giao cho ai" của POST /zalo-outreach/batches. Chia tự động mà chọn đủ mọi nick nhận số → `connectionIds: null`
 * (BE tự lấy mọi nick đang chạy, kể cả nick vừa bật lại).
 */
export function batchAssignment(
  mode: AssignMode,
  picked: string[],
  receivingIds: string[],
  singleId: string | null,
): { distribute: boolean; connectionIds: string[] | null; connectionId: string | null } {
  if (mode === "single") return { distribute: false, connectionIds: null, connectionId: singleId };
  const chosen = receivingIds.filter((id) => picked.includes(id));
  const all = chosen.length === receivingIds.length;
  return { distribute: true, connectionIds: all ? null : chosen, connectionId: null };
}

/** "xong khoảng 3 ngày"; hàng chờ trống → "không còn ai chờ". */
export function etaPhrase(days: number): string {
  return days <= 0 ? "không còn ai chờ" : `xong khoảng ${days} ngày`;
}

export type AllocationRow = {
  connectionId: string;
  name: string;
  assigned: number;
  percent: number;
  /** "xong khoảng 3 ngày" (cả hàng chờ của nick sau khi nhận thêm). */
  eta: string;
  /** "60 người · xong khoảng 3 ngày". */
  line: string;
  label: string;
};

/**
 * Thanh chia số theo nick: bề ngang = phần của nick trong tổng số được chia (nick nhận 0 vẫn có dòng, thanh trống).
 * `label` cho trình đọc màn hình: "Nick Lan · 60 người · xong khoảng 3 ngày".
 */
export function allocationRows(allocations: OutreachAllocation[], nameOf?: (id: string) => string | null | undefined): AllocationRow[] {
  const total = allocations.reduce((a, x) => a + Math.max(0, x.assigned), 0);
  const percents = roundedPercents(allocations.map((x) => Math.max(0, x.assigned)));
  return allocations.map((a, i) => {
    const name = a.nickName?.trim() || nameOf?.(a.connectionId) || "Nick Zalo";
    const eta = etaPhrase(a.etaDays);
    const line = `${a.assigned} người · ${eta}`;
    return { connectionId: a.connectionId, name, assigned: a.assigned, percent: total > 0 ? percents[i] : 0, eta, line, label: `${name} · ${line}` };
  });
}

/** Tổng số người đã chia. */
export function allocatedTotal(allocations: OutreachAllocation[]): number {
  return allocations.reduce((a, x) => a + Math.max(0, x.assigned), 0);
}

/** Câu sau khi chia lại hàng chờ của một nick cho các nick khác. */
export function redistributeText(allocations: OutreachAllocation[]): string {
  const moved = allocatedTotal(allocations);
  if (moved === 0) return "Nick này không có ai đang chờ lượt, không có gì để chia.";
  const receivers = allocations.filter((a) => a.assigned > 0).length;
  return `Đã chuyển ${moved} người đang chờ sang ${receivers} nick khác. Người nick này đã liên hệ vẫn ở lại nick này.`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Số tổng đầu trang
// ---------------------------------------------------------------------------------------------------------------------

export type HubTotals = {
  nicks: number;
  /** Nick đang chạy (kể cả ngoài giờ gửi, phanh chậm). */
  running: number;
  /** Nick cần chủ doanh nghiệp làm gì đó (quét lại QR, kết nối lại). */
  attention: number;
  caring: number;
  replied: number;
  booked: number;
  messagesToday: number;
  queued: number;
};

export type HubNick = {
  id: string;
  name: string;
  connection: ChannelConnection | undefined;
  summary: OutreachSummary | undefined;
  status: HubStatus;
  /** Được chia số tự động. */
  receiving: boolean;
  /** Vì sao không nhận số (null khi nhận). */
  reason: string | null;
};

/**
 * Danh sách nick của trang: các nick cá nhân trong /channels (giữ thứ tự, thẻ không nhảy chỗ khi tải lại), cộng nick chỉ có trong
 * summary (hiếm: vừa ngắt). Mỗi nick kèm trạng thái gộp và có nhận số tự động không.
 */
export function hubNicks(connections: ChannelConnection[], summaries: OutreachSummary[], now: Date = new Date()): HubNick[] {
  const conns = connections.filter(isPersonal);
  const ids = [...new Set([...conns.map((n) => n.id), ...summaries.map((s) => s.connectionId)])];
  return ids.map((id) => {
    const connection = conns.find((n) => n.id === id);
    const summary = summaries.find((s) => s.connectionId === id);
    const status = nickHubStatus(connection, summary, now);
    const receiving = canReceiveNumbers(connection, summary);
    return {
      id,
      name: connection?.name?.trim() || summary?.nickName?.trim() || "Nick Zalo",
      connection,
      summary,
      status,
      receiving,
      reason: receiving ? null : notReceivingReason(status, summary),
    };
  });
}

/** Đếm cho hàng ô số đầu trang. */
export function hubTotals(summaries: OutreachSummary[], connections: ChannelConnection[], now: Date = new Date()): HubTotals {
  const nicks = hubNicks(connections, summaries, now);
  const running = nicks.filter((n) => n.status.connected).length;
  const attention = nicks.filter((n) => n.status.action !== null).length;
  const f = funnel(mergeStateCounts(summaries));
  return {
    nicks: nicks.length,
    running,
    attention,
    caring: f.caring,
    replied: f.segments.find((s) => s.key === "replied")?.value ?? 0,
    booked: summaries.reduce((a, s) => a + Math.max(0, s.booked), 0),
    messagesToday: summaries.reduce((a, s) => a + Math.max(0, s.usage.messages), 0),
    queued: summaries.reduce((a, s) => a + Math.max(0, s.queued), 0),
  };
}

/** Tab của trang Zalo cá nhân trên URL (?tab=). Giá trị lạ → Tổng quan. Đường dẫn cũ /zalo-care dùng add | list. */
export type HubTab = "overview" | "add" | "list" | "reports";

export function toHubTab(value: string | string[] | undefined | null): HubTab {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "add" || v === "list" || v === "reports" ? v : "overview";
}

/** Đường dẫn của một tab (Tổng quan không cần ?tab=). */
export function hubTabHref(tab: HubTab, nickId?: string | null): string {
  const params = new URLSearchParams();
  if (tab !== "overview") params.set("tab", tab);
  if (tab === "add" && nickId) params.set("nick", nickId);
  const q = params.toString();
  return q ? `/zalo-personal?${q}` : "/zalo-personal";
}
