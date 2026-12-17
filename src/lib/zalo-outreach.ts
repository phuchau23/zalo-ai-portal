/**
 * Chăm sóc qua Zalo cá nhân: ô dán SĐT và màn hình "Đang chăm sóc" (docs/ZALO-PERSONAL-PLAN.md mục 6.9 ở repo BE).
 * Logic thuần: nhãn trạng thái, nguồn, lý do bỏ qua, dự kiến thời gian, đợt dán, hoạt động gần nhất.
 */
import type { Schemas } from "@/lib/api/client";
import { formatVnDayMonth, formatVnDayTime } from "@/lib/format";

/** Cùng bộ màu với `Tone` của IconTile/StatusPill (lib không phụ thuộc components). */
type Tone = "primary" | "ai" | "success" | "warning" | "destructive" | "muted";

export type OutreachTarget = Schemas["OutreachTargetResponse"];
export type OutreachSkip = Schemas["OutreachSkipResponse"];
export type OutreachBatchItem = Schemas["OutreachBatchItemResponse"];

/** Trùng giới hạn ở BE (OutreachService.MaxPhonesPerBatch). */
export const maxPhonesPerBatch = 1000;

export const attestationText =
  "Các số này là người đã liên hệ, đã dùng dịch vụ hoặc được khách giới thiệu; không phải danh sách mua hay thu thập từ nơi khác.";

// ---------------------------------------------------------------------------------------------------------------------
// Trạng thái từng người
// ---------------------------------------------------------------------------------------------------------------------

export type OutreachState =
  | "queued"
  | "nozalo"
  | "invited"
  | "friend"
  | "messaged"
  | "replied"
  | "declined"
  | "expired"
  | "noreply"
  | "stopped"
  | "failed"
  | "converted"
  | "cold"
  | "archived";

export type OutreachStateInfo = { value: OutreachState; label: string; tone: Tone; hint: string };

export const outreachStates: OutreachStateInfo[] = [
  { value: "queued", label: "Chờ tới lượt", tone: "muted", hint: "Bot sẽ tìm Zalo theo SĐT khi tới lượt trong ngày." },
  { value: "nozalo", label: "Không có Zalo – gọi điện", tone: "warning", hint: "Không tìm thấy Zalo theo số này. Nằm trong danh sách Cần gọi điện ở trang Cần chăm sóc." },
  { value: "invited", label: "Đã mời kết bạn", tone: "primary", hint: "Đã gửi lời mời kèm lời chào, chờ khách chấp nhận (tối đa 14 ngày)." },
  { value: "friend", label: "Đã kết bạn", tone: "primary", hint: "Khách đã chấp nhận, bot nhắn tin chào khi tới lượt." },
  { value: "messaged", label: "Đã nhắn, chờ trả lời", tone: "primary", hint: "Đã gửi tin chào. Bot không nhắn thêm khi khách chưa trả lời." },
  { value: "replied", label: "Đang tư vấn", tone: "success", hint: "Khách đã trả lời, bot tư vấn như khách nhắn tới. Im 14 ngày thì chuyển Đã nguội." },
  { value: "converted", label: "Đã thành khách", tone: "success", hint: "Đã có lịch hẹn hoặc hóa đơn. Bot thôi chăm sóc qua nick, CRM chăm tiếp (nhắc lịch, hỏi thăm sau buổi)." },
  { value: "cold", label: "Đã nguội – gọi điện", tone: "warning", hint: "Từng tư vấn rồi im 14 ngày. Bot thôi nhắc; đứng đầu danh sách Cần gọi điện. Khách nhắn lại thì về Đang tư vấn." },
  { value: "declined", label: "Từ chối", tone: "muted", hint: "Khách từ chối, chặn hoặc nhắn “hủy”. Không bao giờ liên hệ lại." },
  { value: "expired", label: "Lời mời hết hạn", tone: "muted", hint: "14 ngày khách không chấp nhận lời mời. Không mời lại." },
  { value: "noreply", label: "Cần gọi điện", tone: "warning", hint: "24 giờ khách không trả lời tin của bên mình. Bot thôi nhắn; nhân viên gọi ở trang Cần chăm sóc. Khách trả lời muộn thì về Đang tư vấn và Telegram báo." },
  { value: "stopped", label: "Đã dừng", tone: "muted", hint: "Đã dừng chăm sóc người này (nhân viên dừng, hoặc gọi điện khách không quan tâm)." },
  { value: "failed", label: "Lỗi", tone: "destructive", hint: "Gửi không được. Xem lại số hoặc nick." },
  { value: "archived", label: "Lưu trữ", tone: "muted", hint: "Nằm trong danh sách gọi 30 ngày không ai xử lý. Không nhắn, không nhắc nữa." },
];

export function outreachStateOf(state: string): OutreachStateInfo {
  return outreachStates.find((s) => s.value === state) ?? { value: "failed", label: "Không rõ", tone: "muted", hint: "" };
}

/** Trạng thái còn chạy (dừng được). Trùng `OutreachRepository.ActiveStates` ở BE. */
export const activeOutreachStates: OutreachState[] = ["queued", "invited", "friend", "messaged"];

export function isActiveOutreach(state: string): boolean {
  return (activeOutreachStates as string[]).includes(state);
}

// ---------------------------------------------------------------------------------------------------------------------
// Ô dán SĐT
// ---------------------------------------------------------------------------------------------------------------------

export type OutreachOrigin = "referral" | "inquiry" | "customer";

export const outreachOrigins: { value: OutreachOrigin; label: string; short: string; hint: string }[] = [
  { value: "referral", label: "Khách giới thiệu người quen", short: "Khách giới thiệu", hint: "Tin chào nhắc tên người giới thiệu nếu bạn điền." },
  { value: "inquiry", label: "Đã hỏi, để lại thông tin", short: "Đã hỏi", hint: "Tin chào nhắc “chị có để lại thông tin hỏi về…”." },
  { value: "customer", label: "Khách cũ đã dùng dịch vụ", short: "Khách cũ", hint: "Tin chào nhắc khách đã dùng dịch vụ bên tiệm." },
];

/** Nhãn ngắn của nguồn trên từng dòng theo dõi ("Được giới thiệu"); nguồn lạ / trống → null (không hiện). */
export function originShort(origin: string | null | undefined): string | null {
  return outreachOrigins.find((o) => o.value === origin)?.short ?? null;
}

const skipReasons: Record<string, string> = {
  invalid: "Sai định dạng số điện thoại",
  duplicate: "Trùng số trong danh sách vừa dán",
  opted_out: "Khách đã từ chối nhận tin",
  already_chatting: "Đã là khách đang nhắn với tiệm",
  already_queued: "Đang được chăm sóc (có thể ở nick khác)",
  contacted_recently: "Đã liên hệ trong 90 ngày qua, chưa trả lời",
  contacted_twice: "Đã liên hệ 2 lần không trả lời — không nhắn chủ động nữa",
};

export function skipReasonLabel(reason: string): string {
  return skipReasons[reason] ?? "Bỏ qua";
}

/**
 * Gom các số bị bỏ qua theo lý do, giữ thứ tự lý do như trên. `retryNote`: với số đã liên hệ trong 90 ngày, ngày sớm nhất dán lại được
 * ("dán lại được từ 23/2").
 */
export function groupSkipped(skipped: OutreachSkip[]): { reason: string; label: string; phones: string[]; retryNote: string | null }[] {
  const order = Object.keys(skipReasons);
  const groups = new Map<string, OutreachSkip[]>();
  for (const s of skipped) groups.set(s.reason, [...(groups.get(s.reason) ?? []), s]);
  return [...groups.entries()]
    .sort(([a], [b]) => (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b)))
    .map(([reason, items]) => {
      const retry = items.map((s) => s.retryAfter).filter((d): d is string => !!d).sort()[0];
      return { reason, label: skipReasonLabel(reason), phones: items.map((s) => s.phone), retryNote: retry ? `dán lại được từ ${formatVnDayMonth(retry)}` : null };
    });
}

/** Số dòng có nội dung (mỗi dòng một SĐT). */
export function countPhoneLines(text: string): number {
  return text.split(/\r?\n|\r/).filter((line) => line.trim() !== "").length;
}

/** Hàng chờ dài hơn chừng này ngày → cảnh báo khi dán (chủ dự án chốt 2026-11-25). */
export const longQueueDays = 14;

/** Cảnh báo khi dán: hàng chờ quá 14 ngày → nên thêm nick hoặc dán sau (số chờ lâu, khách quên mình là ai). null = ổn. */
export function longQueueWarning(etaDays: number): string | null {
  if (etaDays <= longQueueDays) return null;
  return `Hàng chờ đã đủ cho khoảng ${etaDays} ngày. Số dán thêm phải chờ lâu, khách dễ quên mình — nên kết nối thêm nick hoặc dán sau.`;
}

/** "Dự kiến xong trong khoảng N ngày (chạy dần để giữ nick an toàn)". 0 = hàng đợi trống. */
export function etaText(days: number): string {
  if (days <= 0) return "Hàng đợi đã trống.";
  return `Dự kiến xong trong khoảng ${days} ngày (chạy dần để giữ nick an toàn)`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Danh sách "Đang chăm sóc"
// ---------------------------------------------------------------------------------------------------------------------

/** Bấm một dòng: có hội thoại → Hộp thư; chưa có → hồ sơ khách. */
export function targetHref(t: Pick<OutreachTarget, "conversationId" | "contactId">): string {
  return t.conversationId ? `/inbox?c=${encodeURIComponent(t.conversationId)}` : `/customers/${encodeURIComponent(t.contactId)}`;
}

/** Tên hiện trên dòng: tên khách, không có thì SĐT đã che. */
export function targetName(t: Pick<OutreachTarget, "name" | "phoneMasked">): string {
  return t.name?.trim() || t.phoneMasked || "Chưa có tên";
}

/** Việc gần nhất với người này: khách trả lời > đã nhắn > đã mời; không có thì lần cập nhật. */
export function lastActivity(t: Pick<OutreachTarget, "repliedAt" | "firstMessageAt" | "friendRequestSentAt" | "updatedAt">): { at: string; label: string } {
  const events: { at: string | null; label: string }[] = [
    { at: t.repliedAt, label: "Khách trả lời" },
    { at: t.firstMessageAt, label: "Đã nhắn" },
    { at: t.friendRequestSentAt, label: "Đã mời kết bạn" },
  ];
  let best: { at: string; label: string } | null = null;
  for (const e of events) {
    if (!e.at) continue;
    if (!best || new Date(e.at).getTime() > new Date(best.at).getTime()) best = { at: e.at, label: e.label };
  }
  return best ?? { at: t.updatedAt, label: "Cập nhật" };
}

/** Tên đợt dán cho bộ lọc (từ GET /zalo-outreach/batches): "13/11 09:40 · Khách giới thiệu (chị Lan) · 25 số". */
export function batchItemLabel(b: Pick<OutreachBatchItem, "createdAt" | "origin" | "referrerName" | "acceptedCount">): string {
  const origin = originShort(b.origin);
  const referrer = b.referrerName?.trim();
  const source = origin ? `${origin}${referrer ? ` (${referrer})` : ""}` : referrer ? `Giới thiệu bởi ${referrer}` : null;
  return [formatVnDayTime(b.createdAt), source, `${b.acceptedCount} số`].filter(Boolean).join(" · ");
}

/**
 * Câu báo sau thao tác chọn nhiều. `changed` = số người BE thật sự đổi (đã thuộc nhân viên đó / đã xong thì không tính),
 * `selected` = số người đã chọn.
 */
export function bulkResultText(
  action: { kind: "assign"; staffName: string } | { kind: "stop" } | { kind: "move"; nickName: string },
  changed: number,
  selected: number,
): string {
  const rest = Math.max(0, selected - changed);
  if (action.kind === "move") {
    // Chỉ người đang chờ lượt được chuyển (BE): người đã được nick cũ mời/nhắn giữ nick cũ để khách không thấy hai nick lạ.
    if (changed === 0) return `Không ai được chuyển: những người đã chọn đã được liên hệ hoặc đang ở sẵn nick ${action.nickName}.`;
    return `Đã chuyển ${changed} người sang nick ${action.nickName}.${rest > 0 ? ` ${rest} người còn lại đã được liên hệ (hoặc ở sẵn nick này) nên giữ nguyên.` : ""}`;
  }
  if (action.kind === "assign") {
    if (changed === 0) return `Cả ${selected} người đã do ${action.staffName} phụ trách, không cần đổi.`;
    return `Đã giao ${changed} người cho ${action.staffName}.${rest > 0 ? ` ${rest} người đã do ${action.staffName} phụ trách sẵn.` : ""}`;
  }
  if (changed === 0) return "Không có ai cần dừng: những người đã chọn đã xong hoặc đã dừng trước đó.";
  return `Đã dừng chăm sóc ${changed} người.${rest > 0 ? ` ${rest} người khác đã xong hoặc đã dừng trước đó.` : ""}`;
}

/** Đếm số người theo trạng thái (cho số trên bộ lọc). */
export function countByState(targets: Pick<OutreachTarget, "state">[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const t of targets) counts[t.state] = (counts[t.state] ?? 0) + 1;
  return counts;
}

// ---------------------------------------------------------------------------------------------------------------------
// Danh sách "Cần gọi điện" (trang Cần chăm sóc, chủ dự án chốt 2026-11-25)
// ---------------------------------------------------------------------------------------------------------------------

export type CallListItem = Schemas["CallListItem"];

export type CallResult = "interested" | "not_interested" | "no_answer";

/** Vì sao người này cần gọi: cold (từng tư vấn rồi im 14 ngày) | noreply (im 2 ngày) | nozalo (không có Zalo). */
export const callReasons: Record<string, { label: string; tone: Tone }> = {
  cold: { label: "Từng tư vấn – đã nguội", tone: "warning" },
  noreply: { label: "Chưa trả lời tin nhắn", tone: "primary" },
  nozalo: { label: "Không có Zalo", tone: "muted" },
};

export function callReasonOf(reason: string): { label: string; tone: Tone } {
  return callReasons[reason] ?? { label: "Cần gọi", tone: "muted" };
}

/** Một dòng ngữ cảnh để nhân viên biết nói gì khi gọi. */
export function callContext(
  item: Pick<CallListItem, "reason" | "lastCustomerText" | "lastCustomerMessageAt" | "firstMessageAt" | "friendRequestSentAt">,
): string {
  if (item.reason === "cold") {
    const said = item.lastCustomerText ? `Khách từng hỏi: “${item.lastCustomerText}”` : "Khách từng nhắn với bot";
    return item.lastCustomerMessageAt ? `${said} · nhắn lần cuối ${formatVnDayMonth(item.lastCustomerMessageAt)}` : said;
  }
  if (item.reason === "noreply") {
    const parts = [item.firstMessageAt ? `Đã nhắn chào ${formatVnDayMonth(item.firstMessageAt)}` : "Đã nhắn chào"];
    if (item.friendRequestSentAt) parts.push("đã mời kết bạn");
    parts.push("khách chưa trả lời");
    return parts.join(" · ");
  }
  return "Không tìm thấy Zalo theo số này — chỉ gọi điện được";
}

/** "Đã gọi 2 lần · lần cuối 26/11 09:30"; chưa gọi → null. */
export function callAttemptsText(item: Pick<CallListItem, "callAttempts" | "lastCallAt">): string | null {
  if (item.callAttempts <= 0) return null;
  return item.lastCallAt ? `Đã gọi ${item.callAttempts} lần · lần cuối ${formatVnDayTime(item.lastCallAt)}` : `Đã gọi ${item.callAttempts} lần`;
}

/** Câu báo sau khi bấm kết quả cuộc gọi. */
export function callResultText(name: string, result: CallResult): string {
  switch (result) {
    case "interested":
      return `Đã ghi: ${name} quan tâm — chuyển về Đang tư vấn. Khách nhắn Zalo thì bot tư vấn tiếp.`;
    case "not_interested":
      return `Đã ghi: ${name} không quan tâm — bot sẽ không nhắn chủ động người này nữa.`;
    default:
      return `Đã ghi: ${name} không nghe máy — vẫn giữ trong danh sách để gọi lại.`;
  }
}
