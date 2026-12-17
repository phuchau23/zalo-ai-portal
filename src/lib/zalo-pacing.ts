/**
 * Nhịp gửi và "Chế độ an toàn" của nick Zalo cá nhân (docs/ZALO-PERSONAL-PLAN.md mục 7, 7.1, 7.2 ở repo BE).
 * Logic thuần, tách khỏi giao diện để test được: khuyến cáo cạnh từng ô, kiểm số nhập, khi nào phải xác nhận rủi ro,
 * mức phanh, bậc nick mới, IP riêng, số đã dùng hôm nay.
 * Các con số khuyến cáo là kinh nghiệm thận trọng của Remi, KHÔNG phải con số Zalo công bố.
 */
import type { Schemas } from "@/lib/api/client";
import { formatVnDayMonth, formatVnDayTime } from "@/lib/format";

/** Cùng bộ màu với `Tone` của IconTile/StatusPill (lib không phụ thuộc components). */
type Tone = "primary" | "ai" | "success" | "warning" | "destructive" | "muted";

export type PacingLimits = Schemas["PacingLimitsResponse"];
export type PacingUsage = Schemas["PacingUsageResponse"];
export type PacingBounds = Schemas["PersonalPacingBounds"];
export type PacingMode = "safe" | "custom";
export type PacingField = "invitesPerDay" | "newContactsPerDay" | "messagesPerDay";

export const pacingFields: PacingField[] = ["invitesPerDay", "newContactsPerDay", "messagesPerDay"];

export const advisoryNote = "Khuyến cáo của Remi, không phải con số Zalo công bố";

export const riskSentence = "Nick có thể bị Zalo hạn chế hoặc khóa. Remi không khôi phục được nick bị khóa.";

/** Nhãn ô nhập, số nhỏ nhất cho phép, khuyến cáo và câu cảnh báo khi vượt (bảng "Khuyến cáo cạnh từng ô", mục 7.2). */
export const pacingFieldInfo: Record<PacingField, { label: string; unit: string; min: number }> = {
  invitesPerDay: { label: "Lời mời kết bạn mỗi ngày", unit: "lời mời", min: 0 },
  newContactsPerDay: { label: "Người mới nhắn lần đầu mỗi ngày", unit: "người", min: 0 },
  // Tổng tin = cả tin trả lời khách: 0 nghĩa là bot không trả lời được ai, nên tối thiểu 1 (BE cũng kẹp về 1).
  messagesPerDay: { label: "Tổng tin mỗi ngày", unit: "tin", min: 1 },
};

export type Advisory = { max: number; hint: string; warning: string };

/** Khuyến cáo cho một ô. `newNick` = nick còn ở bậc nick mới (BE trả `limits.newNickWeek`). */
export function advisoryFor(field: PacingField, newNick: boolean): Advisory {
  switch (field) {
    case "invitesPerDay":
      return {
        max: newNick ? 5 : 10,
        hint: "Nick dưới 1 tháng: 3–5. Nick lâu năm, dùng hằng ngày: tối đa 10.",
        warning: "Trên mức này nguy cơ Zalo hạn chế nick tăng rõ, nhất là nick mới.",
      };
    case "newContactsPerDay":
      return { max: 20, hint: "Tối đa 20.", warning: "Nhắn nhiều người chưa từng nói chuyện dễ bị bấm chặn, báo xấu." };
    case "messagesPerDay":
      return { max: 200, hint: "Tối đa 200.", warning: "Vượt mức trong ngày: khách nhắn tới được chuyển cho nhân viên trả lời." };
  }
}

/** Số nhập cao hơn khuyến cáo → ô chuyển cam + hiện câu cảnh báo. */
export function aboveAdvisory(field: PacingField, value: number, newNick: boolean): boolean {
  return value > advisoryFor(field, newNick).max;
}

export type ParsedLimit = { ok: true; value: number } | { ok: false; error: string };

/** Kiểm một ô số: số nguyên từ `min` của ô tới trần hệ thống `ceiling`. */
export function parseLimit(field: PacingField, text: string, ceiling: number): ParsedLimit {
  const { min } = pacingFieldInfo[field];
  const value = text.trim();
  if (!value) return { ok: false, error: `Nhập một số từ ${min} đến ${ceiling}.` };
  if (!/^\d+$/.test(value)) return { ok: false, error: `Chỉ nhập số nguyên từ ${min} đến ${ceiling}.` };
  const n = Number(value);
  if (n < min) return { ok: false, error: `Tối thiểu ${min}.` };
  if (n > ceiling) return { ok: false, error: `Tối đa ${ceiling} (trần hệ thống, không vượt được).` };
  return { ok: true, value: n };
}

/** Trần hệ thống của từng ô. */
export function ceilingFor(field: PacingField, bounds: PacingBounds): number {
  switch (field) {
    case "invitesPerDay":
      return bounds.maxInvitesPerDay;
    case "newContactsPerDay":
      return bounds.maxNewContactsPerDay;
    case "messagesPerDay":
      return bounds.maxMessagesPerDay;
  }
}

type CustomSource = { customInvitesPerDay?: number | null; customNewContactsPerDay?: number | null; customMessagesPerDay?: number | null };

/** Giá trị điền sẵn cho chế độ Tùy chỉnh: số tùy chỉnh đã lưu, chưa có thì mức an toàn; luôn kẹp trong trần. */
export function initialCustomValues(personal: CustomSource, bounds: PacingBounds): Record<PacingField, number> {
  const clamp = (field: PacingField, value: number) => Math.min(Math.max(value, pacingFieldInfo[field].min), ceilingFor(field, bounds));
  return {
    invitesPerDay: clamp("invitesPerDay", personal.customInvitesPerDay ?? bounds.safeInvitesPerDay),
    newContactsPerDay: clamp("newContactsPerDay", personal.customNewContactsPerDay ?? bounds.safeNewContactsPerDay),
    messagesPerDay: clamp("messagesPerDay", personal.customMessagesPerDay ?? bounds.safeMessagesPerDay),
  };
}

export function toPacingMode(mode: string | null | undefined): PacingMode {
  return mode === "custom" ? "custom" : "safe";
}

export function modeLabel(mode: string): string {
  return toPacingMode(mode) === "custom" ? "Tùy chỉnh" : "An toàn";
}

type PacingChoice = { mode: PacingMode; autoBrake: boolean };

/**
 * Lựa chọn mới rủi ro hơn đã lưu → phải hỏi xác nhận rồi mới gửi `confirmRisk: true` (giống luật ở BE):
 * chuyển An toàn → Tùy chỉnh, hoặc tắt phanh tự động khi đang bật. Chế độ An toàn luôn có phanh.
 */
export function needsRiskConfirm(saved: PacingChoice, next: PacingChoice): boolean {
  if (next.mode !== "custom") return false;
  const savedBrake = saved.mode === "safe" || saved.autoBrake;
  return saved.mode === "safe" || (!next.autoBrake && savedBrake);
}

/** 6 luật "Luôn bật — không tắt được" (mục 7.2). Có trần thì ghi rõ con số ở luật cuối. */
export function alwaysOnRules(bounds?: PacingBounds | null): string[] {
  const ceiling = bounds
    ? `Không vượt trần hệ thống: ${bounds.maxInvitesPerDay} lời mời, ${bounds.maxNewContactsPerDay} người mới, ${bounds.maxMessagesPerDay} tin mỗi ngày.`
    : "Không vượt trần hệ thống.";
  return [
    "Mỗi người chỉ được mời kết bạn 1 lần; không nhắn tin thứ hai khi khách chưa trả lời.",
    "Khách nói “hủy”, từ chối hoặc chặn thì không bao giờ liên hệ lại.",
    "Chỉ nhắn trong 07:00–21:00 (thu hẹp được, không nới được).",
    "Chỉ nhắn những số đã xác nhận nguồn khi dán.",
    "Zalo báo lỗi hạn chế thì dừng nhắn trước ngay.",
    ceiling,
  ];
}

export const safetyTips: string[] = [
  "Dùng nick thật đã dùng lâu, có ảnh đại diện và bạn bè.",
  "Lời chào nên nhắc tên người giới thiệu.",
  "Không dán số của người không quen biết tiệm.",
  "Phanh báo “khách phản hồi kém” thì sửa lời chào hoặc danh sách trước khi tăng số.",
];

// ---------------------------------------------------------------------------------------------------------------------
// Thẻ "Chế độ an toàn đang làm gì"
// ---------------------------------------------------------------------------------------------------------------------

export type BrakeLevel = "normal" | "slow" | "paused";

function reasonText(reason: string | null | undefined): string {
  switch (reason) {
    case "negative_rate":
      return "Trong 7 ngày qua, nhiều người từ chối, chặn hoặc nhắn “hủy”.";
    case "accept_rate":
      return "Trong 7 ngày qua, ít người chấp nhận lời mời kết bạn.";
    default:
      return "Khách phản hồi kém hoặc Zalo báo lỗi bất thường.";
  }
}

export type BrakeInfo = { level: BrakeLevel; label: string; tone: Tone; text: string; brakeOn: boolean };

/** Mức phanh hiện tại bằng lời thường: Bình thường / Chậm lại / Dừng nhắn trước + lý do + đến khi nào. */
export function brakeInfo(p: {
  level: string;
  reason?: string | null;
  pausedUntil?: string | null;
  mode: string;
  autoBrake: boolean;
}): BrakeInfo {
  const brakeOn = toPacingMode(p.mode) === "safe" || p.autoBrake;
  const level: BrakeLevel = p.level === "slow" || p.level === "paused" ? p.level : "normal";

  if (!brakeOn) {
    return {
      level,
      label: "Phanh đang tắt",
      tone: "warning",
      text: "Remi không tự giảm tốc khi khách phản hồi kém. Các luật luôn bật vẫn chạy.",
      brakeOn,
    };
  }

  if (level === "slow") {
    return {
      level,
      label: "Chậm lại",
      tone: "warning",
      text: `${reasonText(p.reason)} Số lời mời và người mới mỗi ngày giảm một nửa. Xem lại danh sách hoặc lời chào.`,
      brakeOn,
    };
  }

  if (level === "paused") {
    const until = p.pausedUntil ? formatVnDayTime(p.pausedUntil) : "";
    const when = until ? ` đến ${until}` : "";
    return {
      level,
      label: "Dừng nhắn trước",
      tone: "destructive",
      text: `${reasonText(p.reason)} Tạm dừng mời kết bạn và nhắn người mới${when}; bot vẫn trả lời khách tự nhắn tới.`,
      brakeOn,
    };
  }

  return { level, label: "Bình thường", tone: "success", text: "Khách phản hồi tốt, chạy theo số mỗi ngày đang đặt.", brakeOn };
}

const dayMs = 24 * 60 * 60 * 1000;

/** Bậc nick mới: "Nick mới tuần 1: tối đa 3 lời mời/ngày, lên 5 từ 20/11". Đã qua bậc → null. */
export function newNickLine(week: number | null | undefined, connectedAt?: string | null): string | null {
  if (week !== 1 && week !== 2) return null;
  const start = connectedAt ? new Date(connectedAt).getTime() : NaN;
  const next = Number.isFinite(start) ? formatVnDayMonth(start + (week === 1 ? 7 : 14) * dayMs) : null;
  if (week === 1) return `Nick mới tuần 1: tối đa 3 lời mời/ngày${next ? `, lên 5 từ ${next}` : ""}`;
  return `Nick mới tuần 2: tối đa 5 lời mời/ngày${next ? `, lên mức đầy đủ từ ${next}` : ""}`;
}

export type ProxyState = "none" | "active" | "failing";

/** Dòng "IP riêng" trên thẻ an toàn (chỉ tình trạng, không bao giờ có địa chỉ). */
export function proxyLine(proxy: string | null | undefined): { state: ProxyState; text: string; tone: Tone } {
  if (proxy === "active") return { state: "active", text: "IP riêng: đang hoạt động", tone: "success" };
  if (proxy === "failing") return { state: "failing", text: "IP riêng: đang lỗi — Remi đang xử lý", tone: "warning" };
  return { state: "none", text: "IP riêng: chưa có", tone: "muted" };
}

export type UsageRow = { key: "invites" | "newContacts" | "messages"; label: string; used: number; limit: number; percent: number; full: boolean };

/** Ba dòng "đã dùng / được phép" hôm nay. */
export function usageRows(limits: PacingLimits, usage: PacingUsage): UsageRow[] {
  const row = (key: UsageRow["key"], label: string, used: number, limit: number): UsageRow => ({
    key,
    label,
    used,
    limit,
    percent: usagePercent(used, limit),
    full: used >= limit,
  });
  return [
    row("invites", "Lời mời kết bạn", usage.invites, limits.invitesPerDay),
    row("newContacts", "Người mới nhắn lần đầu", usage.newContacts, limits.newContactsPerDay),
    row("messages", "Tổng tin", usage.messages, limits.messagesPerDay),
  ];
}

/** Phần trăm thanh: giới hạn 0 (đang dừng) mà đã dùng → đầy; luôn trong 0–100. */
export function usagePercent(used: number, limit: number): number {
  if (limit <= 0) return used > 0 ? 100 : 0;
  return Math.min(100, Math.max(0, Math.round((used / limit) * 100)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Tỷ lệ 7 ngày (phanh tự động, mục 7.1)
// ---------------------------------------------------------------------------------------------------------------------

export type PacingRates = Schemas["OutreachRatesResponse"];

/** Phanh chỉ đánh giá khi đã có ít nhất 20 lượt (lời mời + tin chào đầu; tỷ lệ chấp nhận: 20 lời mời). Trùng BE (OutreachJobs.MinSample). */
export const brakeMinSample = 20;
export const slowRefusalRate = 15;
export const pauseRefusalRate = 30;
export const slowAcceptRate = 20;

/** Phần trăm làm tròn; mẫu số 0 → 0. */
export function ratePercent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export type RatesInfo = {
  /** Một dòng bằng lời thường, ví dụ "7 ngày qua: 12/20 người chấp nhận kết bạn (60%), 1/25 từ chối (4%)". */
  line: string;
  /** Đủ 20 lượt để phanh đánh giá chưa. */
  enough: boolean;
  /** Ghi chú khi chưa đủ mẫu. */
  note: string | null;
  /** Đang ở mức nào theo ngưỡng phanh (chỉ khi đủ mẫu). */
  band: { label: string; tone: Tone } | null;
};

/**
 * Tỷ lệ 7 ngày của một nick: chấp nhận kết bạn = accepted / invites; từ chối = negatives / (invites + firstMessages).
 * Dưới 20 lượt: chỉ hiện số đếm thô + ghi chú "chưa đủ 20 lượt". Đủ: hiện phần trăm và gợi ý đang ở mức nào
 * (từ chối ≥ 30% → Dừng nhắn trước; ≥ 15%, hoặc chấp nhận < 20% sau ≥ 20 lời mời → Chậm lại).
 */
export function ratesInfo(r: PacingRates): RatesInfo {
  const total = r.invites + r.firstMessages;
  const enough = total >= brakeMinSample;

  if (!enough) {
    const parts: string[] = [];
    if (r.invites > 0) parts.push(`mời kết bạn ${r.invites} người (${r.accepted} chấp nhận)`);
    if (r.firstMessages > 0) parts.push(`nhắn chào ${r.firstMessages} người`);
    if (total > 0) parts.push(`${r.negatives} từ chối`);
    return {
      line: total > 0 ? `7 ngày qua: ${parts.join(", ")}` : "7 ngày qua: chưa mời kết bạn hay nhắn chào ai",
      enough,
      note: `Chưa đủ ${brakeMinSample} lượt để phanh tự động đánh giá (mới có ${total}).`,
      band: null,
    };
  }

  const parts: string[] = [];
  if (r.invites > 0) parts.push(`${r.accepted}/${r.invites} người chấp nhận kết bạn (${ratePercent(r.accepted, r.invites)}%)`);
  parts.push(`${r.negatives}/${total} từ chối (${ratePercent(r.negatives, total)}%)`);

  // So sánh trên tỷ lệ thật (không làm tròn) như BE; tỷ lệ chấp nhận chỉ tính khi đã mời ≥ 20 người.
  const refusal = (r.negatives / total) * 100;
  const accept = r.invites >= brakeMinSample ? (r.accepted / r.invites) * 100 : 100;
  const band: RatesInfo["band"] =
    refusal >= pauseRefusalRate
      ? { label: `Mức “Dừng nhắn trước”: từ ${pauseRefusalRate}% người từ chối`, tone: "destructive" }
      : refusal >= slowRefusalRate
        ? { label: `Mức “Chậm lại”: từ ${slowRefusalRate}% người từ chối`, tone: "warning" }
        : accept < slowAcceptRate
          ? { label: `Mức “Chậm lại”: dưới ${slowAcceptRate}% người chấp nhận kết bạn`, tone: "warning" }
          : { label: "Trong mức bình thường", tone: "success" };

  return { line: `7 ngày qua: ${parts.join(", ")}`, enough, note: null, band };
}

/** Trần + mức an toàn dự phòng khi BE chưa gửi `personalPacing` (trùng mặc định ở docs/ZALO-PERSONAL-PLAN.md mục 7). */
export const defaultPacingBounds: PacingBounds = {
  maxInvitesPerDay: 20,
  maxNewContactsPerDay: 40,
  maxMessagesPerDay: 300,
  safeInvitesPerDay: 10,
  safeNewContactsPerDay: 20,
  safeMessagesPerDay: 200,
};

/**
 * Số mỗi ngày của chế độ An toàn cho nick này hôm nay (chưa tính phanh): lời mời theo tuổi nick 3 → 5 → mức an toàn.
 * Dùng trong hộp Nhịp gửi để chủ doanh nghiệp so với số tự nhập.
 */
export function safeToday(newNickWeek: number | null | undefined, bounds: PacingBounds): Record<PacingField, number> {
  const ramp = newNickWeek === 1 ? 3 : newNickWeek === 2 ? 5 : bounds.safeInvitesPerDay;
  return {
    invitesPerDay: Math.min(ramp, bounds.safeInvitesPerDay),
    newContactsPerDay: bounds.safeNewContactsPerDay,
    messagesPerDay: bounds.safeMessagesPerDay,
  };
}

/** Dữ liệu cho thẻ "Chế độ an toàn đang làm gì" (gộp phần nick ở /channels với hàng đợi ở /zalo-outreach/summary). */
export type SafetyModel = {
  connectionId: string;
  nickName: string;
  mode: PacingMode;
  autoBrake: boolean;
  level: string;
  levelReason: string | null;
  pausedUntil: string | null;
  limits: PacingLimits | null;
  usage: PacingUsage | null;
  proxy: string;
  connectedAt: string | null;
  /** Số đếm 7 ngày qua (lời mời, chấp nhận, tin chào đầu, từ chối); null = BE chưa có. */
  rates: PacingRates | null;
  queued: number | null;
  etaDays: number | null;
  /** Đang ngoài khung giờ được nhắn → lúc hàng đợi chạy lại (ISO); trong khung giờ hoặc BE chưa có → null. */
  nextSendAt: string | null;
};

type PersonalPart = Schemas["PersonalAccountInfo"];
type NickPart = { id: string; name: string | null; createdAt: string; personal?: PersonalPart | null };

/**
 * Gộp hai nguồn: `nick` (từ /channels — chế độ, phanh, lý do, IP riêng) và `summary` (từ /zalo-outreach/summary — hàng đợi,
 * dự kiến). Thiếu nguồn nào thì phần đó để trống (null), thẻ tự ẩn dòng tương ứng.
 */
export function safetyModel(
  nick: NickPart | null | undefined,
  summary?: Pick<Schemas["OutreachSummaryResponse"], "connectionId" | "nickName" | "limits" | "usage" | "queued" | "etaDays" | "level" | "nextSendAt"> | null,
): SafetyModel | null {
  const p = nick?.personal;
  const connectionId = nick?.id ?? summary?.connectionId;
  if (!connectionId) return null;
  return {
    connectionId,
    nickName: nick?.name ?? summary?.nickName ?? "Nick Zalo",
    mode: toPacingMode(p?.pacingMode),
    autoBrake: p?.autoBrake ?? true,
    level: summary?.level ?? p?.outreachLevel ?? "normal",
    levelReason: p?.outreachLevelReason ?? null,
    pausedUntil: p?.outreachPausedUntil ?? null,
    limits: summary?.limits ?? p?.limits ?? null,
    usage: summary?.usage ?? p?.usage ?? null,
    proxy: p?.proxy ?? "none",
    connectedAt: p?.connectedAt ?? nick?.createdAt ?? null,
    rates: p?.rates7d ?? null,
    queued: summary?.queued ?? null,
    etaDays: summary?.etaDays ?? null,
    nextSendAt: summary?.nextSendAt ?? null,
  };
}

const vnClock = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" });
const vnDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" });

/**
 * Hàng đợi đang dừng vì ngoài khung giờ được nhắn: "Bắt đầu lúc 08:00" (hôm nay) hoặc "Bắt đầu lúc 08:00 mai".
 * Thay cho "khoảng N ngày" — ban đêm con số ngày dễ hiểu nhầm là phải chờ cả ngày.
 */
export function nextSendLabel(nextSendAt: string, now: Date = new Date()): string {
  const at = new Date(nextSendAt);
  const time = vnClock.format(at);
  return vnDate.format(at) === vnDate.format(now) ? `Bắt đầu lúc ${time}` : `Bắt đầu lúc ${time} mai`;
}
