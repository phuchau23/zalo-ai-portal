/**
 * Văn phòng Zalo cá nhân (giao diện 2) — logic thuần, không đụng giao diện để test được.
 *
 * Mỗi **nick** là một điện thoại cắm trên tủ; mỗi **robot** là MỘT NGƯỜI đang được chăm sóc (một số điện thoại); các **quầy** là các
 * bước của luồng chăm sóc. Dữ liệu thật: GET /channels + /zalo-outreach/summary (→ `HubNick` → `OfficeNick`) và
 * GET /zalo-outreach/targets (→ `OfficePerson`). Backend quyết định chuyển trạng thái; ở đây chỉ hiển thị.
 * `buildOfficeScene()` là hàm thuần: dữ liệu vào → robot nào đứng đâu, trạng thái gì + số của từng quầy.
 */
import { activityName, funnel as nickFunnel, mergeStateCounts, type HubNick } from "@/lib/zalo-personal-hub";
import type { OutreachTarget } from "@/lib/zalo-outreach";
import { nextSendLabel } from "@/lib/zalo-pacing";
import type { Pt } from "./iso";
import { DOOR, REST_SPOTS, WAIT_SPOTS, stationSpot, type Place, type StationId } from "./routes";
import type { ZoneId } from "./static-scene";

export type { StationId, ZoneId };

// ---------------------------------------------------------------------------------------------------------------------
// Các khu, bước chăm sóc
// ---------------------------------------------------------------------------------------------------------------------

/** Bước của một người trên sân khấu (gộp từ trạng thái BE: queued, messaged, invited, friend, replied, converted, nozalo, noreply, cold). */
export type PersonStatus = "waiting" | "greeted" | "invited" | "friend" | "replied" | "booked" | "customer" | "noZalo" | "silent" | "cold";

/** Hành động của robot tại quầy (keyframes trong hình robot). */
export type Act = "place" | "type" | "give" | "stamp" | "note";

export type StationInfo = {
  name: string;
  /** Đơn vị của số lớn trong thẻ quầy. */
  unit: string;
  statuses: PersonStatus[];
  act: Act;
  explain: string;
  /** Trạng thái BE để lọc tab "Đang chăm sóc" khi bấm "Xem tất cả" (null = không lọc được một trạng thái). */
  listState: string | null;
};

export const STATIONS: Record<StationId, StationInfo> = {
  gate: {
    name: "Cổng nhận số",
    unit: "chờ lượt",
    statuses: ["waiting"],
    act: "place",
    explain: "Số điện thoại tiệm vừa dán, đang chờ tới lượt để bot tìm Zalo.",
    listState: "queued",
  },
  greet: {
    name: "Bàn gửi lời chào",
    unit: "chờ trả lời",
    statuses: ["greeted"],
    act: "type",
    explain: "Bot đã nhắn lời chào, đang chờ người đó trả lời. Im 24 giờ thì sang Góc gọi điện.",
    listState: "messaged",
  },
  friend: {
    name: "Bàn kết bạn",
    unit: "chờ đồng ý",
    statuses: ["invited", "friend"],
    act: "give",
    explain: "Bot đã gửi lời mời kết bạn, đang chờ người đó đồng ý (tối đa 14 ngày).",
    listState: "invited",
  },
  consult: {
    name: "Bàn tư vấn",
    unit: "đang trò chuyện",
    statuses: ["replied"],
    act: "type",
    explain: "Người đó đã trả lời, bot đang trò chuyện để tư vấn.",
    listState: "replied",
  },
  booking: {
    name: "Quầy đặt lịch",
    unit: "lịch sắp tới",
    statuses: ["booked", "customer"],
    act: "stamp",
    explain: "Khách đã chốt lịch hẹn hoặc đã thành khách của tiệm.",
    listState: "converted",
  },
  call: {
    name: "Góc gọi điện",
    unit: "số cần gọi",
    statuses: ["noZalo", "silent", "cold"],
    act: "note",
    explain: "Số không có Zalo, nhắn rồi im lặng, hoặc tư vấn rồi im lâu. Bot không nhắn lại, nhân viên gọi điện.",
    listState: null,
  },
};

export const STATION_IDS = Object.keys(STATIONS) as StationId[];
export const ZONE_IDS: ZoneId[] = [...STATION_IDS, "phones", "rest", "board"];
export const ZONE_NAMES: Record<ZoneId, string> = {
  ...(Object.fromEntries(STATION_IDS.map((id) => [id, STATIONS[id].name])) as Record<StationId, string>),
  phones: "Tủ điện thoại Zalo",
  rest: "Phòng nghỉ",
  board: "Bảng lượt tin",
};

export const STATUS_STATION: Record<PersonStatus, StationId> = {
  waiting: "gate",
  greeted: "greet",
  invited: "friend",
  friend: "friend",
  replied: "consult",
  booked: "booking",
  customer: "booking",
  noZalo: "call",
  silent: "call",
  cold: "call",
};

export const STEP_LABEL: Record<PersonStatus, string> = {
  waiting: "Chờ lượt",
  greeted: "Đã nhắn chào",
  invited: "Đã mời kết bạn",
  friend: "Đã thành bạn",
  replied: "Đang trò chuyện",
  booked: "Đã đặt lịch",
  customer: "Đã thành khách",
  noZalo: "Không có Zalo → cần gọi",
  silent: "Im lặng → cần gọi",
  cold: "Đã nguội → cần gọi",
};

export const MOVE_TEXT: Record<PersonStatus, string> = {
  waiting: "được dán số, vào Cổng nhận số",
  greeted: "được chào, sang Bàn gửi lời chào",
  invited: "được mời kết bạn, sang Bàn kết bạn",
  friend: "đồng ý kết bạn",
  replied: "trả lời, sang Bàn tư vấn",
  booked: "đặt lịch, sang Quầy đặt lịch",
  customer: "thành khách",
  noZalo: "không có Zalo, sang Góc gọi điện",
  silent: "im lặng, sang Góc gọi điện",
  cold: "im lâu sau khi tư vấn, sang Góc gọi điện",
};

/** Bước cuối: bot xong phần mình, robot ra cửa một lúc sau khi tới bước này. */
export const FINAL: readonly PersonStatus[] = ["customer", "noZalo", "silent", "cold"];
/** Tối đa robot trên sân khấu; số còn lại chỉ thể hiện qua số liệu. */
export const MAX_ON_STAGE = 8;
/** Người đã xong (bước cuối) chỉ đứng trên sân khấu nếu vừa tới bước đó trong 24 giờ qua. */
export const FINAL_ON_STAGE_MS = 24 * 60 * 60_000;

/** 4 bước trên thẻ một người. */
export const STEPS: readonly [string, readonly PersonStatus[]][] = [
  ["Nhận số", ["waiting"]],
  ["Chào / kết bạn", ["greeted", "invited", "friend"]],
  ["Trò chuyện", ["replied"]],
  ["Đặt lịch", ["booked", "customer"]],
];

/** Màu phụ kiện (chấm, viền mặt robot) theo thứ tự nick. */
export const ACCESSORY = [
  "oklch(0.47 0.11 268)",
  "oklch(0.5 0.08 200)",
  "oklch(0.48 0.09 330)",
  "oklch(0.52 0.12 35)",
  "oklch(0.5 0.09 85)",
  "oklch(0.49 0.08 150)",
] as const;

export function accessoryOf(index: number): string {
  return ACCESSORY[((index % ACCESSORY.length) + ACCESSORY.length) % ACCESSORY.length];
}

// ---------------------------------------------------------------------------------------------------------------------
// Robot + nick
// ---------------------------------------------------------------------------------------------------------------------

export type RobotState = "wait" | "sleep" | "night" | "slow" | "working";
export type IconKey =
  | "question"
  | "moon"
  | "lamp"
  | "gauge"
  | "chat"
  | "activity"
  | "pause"
  | "wifiOff"
  | "loader";

export const ROBOT_STATES: Record<RobotState, { label: string; icon: IconKey; color: string }> = {
  wait: { label: "Chờ nick", icon: "question", color: "var(--muted-foreground)" },
  sleep: { label: "Ngủ", icon: "moon", color: "var(--of-sleep)" },
  night: { label: "Trực đêm", icon: "lamp", color: "var(--ring)" },
  slow: { label: "Đi chậm", icon: "gauge", color: "var(--of-slow)" },
  working: { label: "Đang làm", icon: "chat", color: "var(--success)" },
};

export type NickStatus = "working" | "slow" | "paused" | "disconnected" | "connecting";
export type NickLight = NickStatus | "off";

export const NICK_LIGHT: Record<NickLight, { label: string; icon: IconKey; color: string }> = {
  working: { label: "đang chạy", icon: "activity", color: "var(--success)" },
  slow: { label: "đi chậm", icon: "gauge", color: "var(--of-slow)" },
  paused: { label: "tạm dừng", icon: "pause", color: "var(--warning)" },
  disconnected: { label: "mất kết nối", icon: "wifiOff", color: "var(--destructive)" },
  connecting: { label: "đang kết nối", icon: "loader", color: "var(--of-sleep)" },
  off: { label: "ngoài giờ nhắn", icon: "moon", color: "var(--of-sleep)" },
};

export type NickUse = { msg: number; inv: number; new: number; search: number };
export type NickPeople = {
  waiting: number;
  invited: number;
  greeted: number;
  friend: number;
  replied: number;
  noZalo: number;
  silent: number;
  cold: number;
  rejected: number;
};

export type OfficeActivity = { id: string; at: string; state: string; name: string; phone: string | null };

export type OfficeNick = {
  id: string;
  name: string;
  /** Thứ tự nick (khe điện thoại, màu phụ kiện). */
  index: number;
  status: NickStatus;
  /** Ngoài giờ được nhắn (BE: nextSendAt) — robot nghỉ, trừ người đang trò chuyện. */
  offHours: boolean;
  /** "Bắt đầu lúc 07:00 mai" khi ngoài giờ. */
  resume: string | null;
  /** Chữ trạng thái đầy đủ ("Mất kết nối – cần quét lại QR"). */
  label: string;
  /** Một dòng giải thích (lý do dừng, việc cần làm, đã dùng gần hết lượt tin). */
  detail: string | null;
  /** Việc chủ doanh nghiệp cần làm để nick chạy lại. */
  fix: "rescan" | "reconnect" | null;
  used: NickUse;
  /** Hạn mức hôm nay theo nhịp gửi của nick (API, không cài cứng). */
  limits: NickUse;
  people: NickPeople;
  /** Lịch hẹn sắp tới của người nick này chăm sóc. */
  upcoming: number;
  /** Đã thành khách (có lịch hẹn hoặc hóa đơn sau khi dán số). */
  customers: number;
  /** Người của nick đang trong danh sách Cần gọi điện. */
  toCall: number;
  /** Hàng chờ xong trong khoảng bao nhiêu ngày. */
  queueDays: number;
  /** Đã dùng 70% lượt tin: tạm ngưng người mới, dành lượt trả lời. */
  holdingForReplies: boolean;
  stateCounts: Record<string, number>;
  recent: OfficeActivity[];
};

export type OfficePerson = {
  id: string;
  contactId: string;
  name: string;
  phone: string | null;
  nickId: string;
  status: PersonStatus;
  /** Trạng thái gốc của BE (queued, messaged, converted…). */
  state: string;
  /** Lần đổi trạng thái gần nhất (ISO). */
  at: string;
  conversationId: string | null;
  assignedUserId: string | null;
  origin: string | null;
  leadStatus: string;
  nextAppointmentAt: string | null;
  friendRequestSentAt: string | null;
  firstMessageAt: string | null;
  repliedAt: string | null;
  nextActionAt: string | null;
  lastError: string | null;
  batchId: string;
  /** Vừa được dán số trong lúc đang xem: đi vào từ cửa. */
  fresh?: boolean;
  /** Vừa tới bước cuối: đang đi ra cửa. */
  leaving?: boolean;
  /** Đã ra khỏi văn phòng (không vẽ nữa). */
  done?: boolean;
};

export const running = (n: Pick<OfficeNick, "status">) => n.status === "working" || n.status === "slow";
/** Nick được tính vào số liệu khi không lọc: không mất kết nối, không tạm dừng. */
export const counted = (n: Pick<OfficeNick, "status">) => n.status !== "disconnected" && n.status !== "paused";

export function nickLight(n: Pick<OfficeNick, "status" | "offHours">): NickLight {
  if (n.status === "disconnected" || n.status === "paused" || n.status === "connecting") return n.status;
  return n.offHours ? "off" : n.status;
}

// ---------------------------------------------------------------------------------------------------------------------
// Dữ liệu API → văn phòng
// ---------------------------------------------------------------------------------------------------------------------

function n0(v: number | null | undefined): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}

const HUB_TO_NICK: Record<HubNick["status"]["key"], NickStatus> = {
  running: "working",
  off_hours: "working",
  slow: "slow",
  paused: "paused",
  rescan: "disconnected",
  reconnect: "disconnected",
  connecting: "connecting",
  unknown: "connecting",
};

/** Một nick của trang (đã gộp /channels + /zalo-outreach/summary) → điện thoại trên tủ. */
export function toOfficeNick(h: HubNick, index: number, now: Date = new Date()): OfficeNick {
  const s = h.summary;
  const c = s?.stateCounts ?? {};
  return {
    id: h.id,
    name: h.name,
    index,
    status: HUB_TO_NICK[h.status.key],
    offHours: h.status.key === "off_hours",
    resume: s?.nextSendAt ? nextSendLabel(s.nextSendAt, now) : null,
    label: h.status.label,
    detail: h.status.detail,
    fix: h.status.action,
    used: { msg: n0(s?.usage.messages), inv: n0(s?.usage.invites), new: n0(s?.usage.newContacts), search: n0(s?.usage.findUser) },
    limits: {
      msg: n0(s?.limits.messagesPerDay),
      inv: n0(s?.limits.invitesPerDay),
      new: n0(s?.limits.newContactsPerDay),
      search: n0(s?.limits.findUserPerDay),
    },
    people: {
      waiting: s ? n0(s.queued) : n0(c.queued),
      invited: n0(c.invited),
      greeted: n0(c.messaged),
      friend: n0(c.friend),
      replied: n0(c.replied),
      noZalo: n0(c.nozalo),
      silent: n0(c.noreply),
      cold: n0(c.cold),
      rejected: n0(c.declined),
    },
    upcoming: n0(s?.booked),
    customers: n0(c.converted),
    toCall: n0(s?.toCall),
    queueDays: n0(s?.etaDays),
    holdingForReplies: s?.holdingForReplies ?? false,
    stateCounts: { ...c },
    recent: (s?.recent ?? []).map((a) => ({ id: a.targetId, at: a.at, state: a.state, name: activityName(a), phone: a.phoneMasked })),
  };
}

/** Trạng thái BE của một người → bước trên sân khấu; null = không vẽ (từ chối, hết hạn, đã dừng, lỗi, lưu trữ). */
export function personStatusOf(state: string, nextAppointmentAt: string | null = null): PersonStatus | null {
  switch (state) {
    case "queued":
      return "waiting";
    case "messaged":
      return "greeted";
    case "invited":
      return "invited";
    case "friend":
      return "friend";
    case "replied":
      return nextAppointmentAt ? "booked" : "replied";
    case "converted":
      return nextAppointmentAt ? "booked" : "customer";
    case "nozalo":
      return "noZalo";
    case "noreply":
      return "silent";
    case "cold":
      return "cold";
    default:
      return null;
  }
}

/** Một dòng của GET /zalo-outreach/targets → một người trong văn phòng (null nếu không thuộc nick nào hoặc đã kết thúc). */
export function toOfficePerson(t: OutreachTarget): OfficePerson | null {
  const status = personStatusOf(t.state, t.nextAppointmentAt);
  if (!status || !t.connectionId) return null;
  return {
    id: t.id,
    contactId: t.contactId,
    name: t.name?.trim() || t.phoneMasked || "Khách",
    phone: t.phoneMasked,
    nickId: t.connectionId,
    status,
    state: t.state,
    at: t.updatedAt,
    conversationId: t.conversationId,
    assignedUserId: t.assignedUserId,
    origin: t.origin,
    leadStatus: t.leadStatus,
    nextAppointmentAt: t.nextAppointmentAt,
    friendRequestSentAt: t.friendRequestSentAt,
    firstMessageAt: t.firstMessageAt,
    repliedAt: t.repliedAt,
    nextActionAt: t.nextActionAt,
    lastError: t.lastError,
    batchId: t.batchId,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Số liệu
// ---------------------------------------------------------------------------------------------------------------------

export type Aggregate = NickPeople & {
  upcoming: number;
  customers: number;
  toCall: number;
  searchUsed: number;
  newUsed: number;
  invUsed: number;
  msgUsed: number;
  searchLimit: number;
  newLimit: number;
  invLimit: number;
  msgLimit: number;
};

const PEOPLE_KEYS: (keyof NickPeople)[] = ["waiting", "invited", "greeted", "friend", "replied", "noZalo", "silent", "cold", "rejected"];

/** Cộng số của nhiều nick (hạn mức = tổng hạn mức từng nick). */
export function aggregate(list: readonly Pick<OfficeNick, "people" | "upcoming" | "customers" | "toCall" | "used" | "limits">[]): Aggregate {
  const a: Aggregate = {
    waiting: 0,
    invited: 0,
    greeted: 0,
    friend: 0,
    replied: 0,
    noZalo: 0,
    silent: 0,
    cold: 0,
    rejected: 0,
    upcoming: 0,
    customers: 0,
    toCall: 0,
    searchUsed: 0,
    newUsed: 0,
    invUsed: 0,
    msgUsed: 0,
    searchLimit: 0,
    newLimit: 0,
    invLimit: 0,
    msgLimit: 0,
  };
  for (const n of list) {
    for (const k of PEOPLE_KEYS) a[k] += n.people[k];
    a.upcoming += n.upcoming;
    a.customers += n.customers;
    a.toCall += n.toCall;
    a.searchUsed += n.used.search;
    a.newUsed += n.used.new;
    a.invUsed += n.used.inv;
    a.msgUsed += n.used.msg;
    a.searchLimit += n.limits.search;
    a.newLimit += n.limits.new;
    a.invLimit += n.limits.inv;
    a.msgLimit += n.limits.msg;
  }
  return a;
}

export type ZoneStat = { label: string; v: number; max?: number };

/** Các dòng số trong thẻ một quầy (dòng có `max` là thanh hạn mức hôm nay). */
export function zoneStats(id: StationId, a: Aggregate): ZoneStat[] {
  switch (id) {
    case "gate":
      return [
        { label: "Chờ lượt", v: a.waiting },
        { label: "Tìm Zalo hôm nay", v: a.searchUsed, max: a.searchLimit },
        { label: "Không có Zalo", v: a.noZalo },
      ];
    case "greet":
      return [
        { label: "Đã chào, đang chờ trả lời", v: a.greeted },
        { label: "Người mới hôm nay", v: a.newUsed, max: a.newLimit },
        { label: "Tin đã gửi hôm nay", v: a.msgUsed, max: a.msgLimit },
      ];
    case "friend":
      return [
        { label: "Chờ đồng ý", v: a.invited },
        { label: "Đã thành bạn, chờ lượt nhắn", v: a.friend },
        { label: "Lời mời hôm nay", v: a.invUsed, max: a.invLimit },
      ];
    case "consult":
      return [
        { label: "Khách đang trò chuyện", v: a.replied },
        { label: "Tin đã gửi hôm nay", v: a.msgUsed, max: a.msgLimit },
      ];
    case "booking":
      return [
        { label: "Lịch sắp tới", v: a.upcoming },
        { label: "Thành khách", v: a.customers },
      ];
    case "call":
      return [
        { label: "Cần gọi", v: a.toCall },
        { label: "Không có Zalo", v: a.noZalo },
        { label: "Nhắn rồi im lặng", v: a.silent },
        { label: "Tư vấn rồi im lâu", v: a.cold },
      ];
  }
}

/** Số lớn của một quầy. */
export function stationCount(id: StationId, a: Aggregate): number {
  return { gate: a.waiting, greet: a.greeted, friend: a.invited, consult: a.replied, booking: a.upcoming, call: a.toCall }[id];
}

/** Chữ trên huy hiệu / tooltip của quầy. */
export function badgeText(id: StationId, a: Aggregate): string {
  return {
    gate: `${a.waiting} chờ lượt`,
    greet: `${a.greeted} chờ trả lời`,
    friend: `${a.invited} chờ đồng ý`,
    consult: `${a.replied} đang trò chuyện`,
    booking: `${a.upcoming} lịch · ${a.customers} khách`,
    call: `${a.toCall} số cần gọi`,
  }[id];
}

export type TeamFunnel = { received: number; greeted: number; replied: number; booked: number };

/** Phễu "Hôm nay của đội": mọi số đã nhận → đã chào/mời → đã trả lời → thành khách. */
export function teamFunnel(stateCounts: Record<string, number>): TeamFunnel {
  const c = (k: string) => n0(stateCounts[k]);
  const received = Object.keys(stateCounts).reduce((t, k) => t + c(k), 0);
  const replied = c("replied") + c("cold") + c("converted");
  return {
    received,
    greeted: Math.max(replied, received - c("queued") - c("nozalo") - c("failed")),
    replied,
    booked: c("converted"),
  };
}

export type NickLine = { total: number; running: number; paused: number; offline: number; rescan: number; connecting: number; offHours: number };

/** "2/4 nick đang chạy · 1 tạm dừng · 1 cần quét lại mã QR". */
export function nickLineText(l: NickLine): string {
  if (!l.total) return "Chưa kết nối nick nào";
  if (l.total === 1) {
    if (l.running) return l.offHours ? "1 nick · ngoài giờ nhắn" : "1 nick đang chạy";
    if (l.rescan) return "1 nick cần quét lại mã QR";
    if (l.offline) return "1 nick mất kết nối";
    if (l.connecting) return "1 nick đang kết nối";
    return "1 nick đang tạm dừng";
  }
  const parts = [`${l.running}/${l.total} nick đang chạy`];
  if (l.paused) parts.push(`${l.paused} tạm dừng`);
  if (l.rescan) parts.push(`${l.rescan} cần quét lại mã QR`);
  if (l.offline - l.rescan > 0) parts.push(`${l.offline - l.rescan} mất kết nối`);
  if (l.connecting) parts.push(`${l.connecting} đang kết nối`);
  return parts.join(" · ");
}

// ---------------------------------------------------------------------------------------------------------------------
// buildOfficeScene
// ---------------------------------------------------------------------------------------------------------------------

/** Thứ đang mở thẻ thông tin: một khu, một robot (người), một nick, hoặc thẻ "Hôm nay của đội". */
export type OfficeSelection = { type: "zone"; id: ZoneId } | { type: "robot"; id: string } | { type: "nick"; id: string } | { type: "team" };

export type Robot = {
  id: string;
  person: OfficePerson;
  nick: OfficeNick;
  station: StationId;
  state: RobotState;
  spot: Pt;
  place: Place;
  act: Act;
  leaving: boolean;
  /** Câu trong tooltip. */
  sentence: string;
  aria: string;
};

export type OfficeScene = {
  robots: Robot[];
  agg: Aggregate;
  /** Số chính của từng quầy (để làm mờ quầy trống). */
  zoneMain: Record<StationId, number>;
  funnel: TeamFunnel;
  /** Phễu từng bước theo trạng thái BE (dòng "Đã xong: …"). */
  stateCounts: Record<string, number>;
  nickLine: NickLine;
  /** Có nick nhưng không nick nào đang chạy: robot đứng chờ ở tủ. */
  waitNick: boolean;
  noNick: boolean;
  /** Mọi nick đang chạy đều ngoài giờ nhắn: văn phòng tối, chỉ Bàn tư vấn trực đêm. */
  offHours: boolean;
  scopeNicks: OfficeNick[];
};

function lowerFirst(s: string): string {
  return s ? s[0].toLowerCase() + s.slice(1) : s;
}

const time = (iso: string) => {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
};

/**
 * Hàm thuần: nick + người đang chăm sóc (+ bộ lọc nick) → robot trên sân khấu (vị trí, trạng thái) + số của từng quầy.
 * Không lọc: chỉ tính nick không mất kết nối / không tạm dừng. Lọc một nick: chỉ nick đó (kể cả đang dừng → robot đứng chờ).
 * Robot = tối đa 8 người đổi bước gần nhất (người đang ra cửa trước); người đã xong chỉ hiện nếu vừa xong trong 24 giờ.
 */
export function buildOfficeScene(
  nicks: readonly OfficeNick[],
  people: readonly OfficePerson[],
  { filter = null, now = Date.now() }: { filter?: string | null; now?: number } = {},
): OfficeScene {
  const scope = filter ? nicks.filter((n) => n.id === filter) : nicks.filter(counted);
  const scopeIds = new Set(scope.map((n) => n.id));
  const live = scope.filter(running);
  const a = aggregate(scope);
  const noNick = nicks.length === 0;
  const waitNick = !noNick && live.length === 0;
  const offHours = live.length > 0 && live.every((n) => n.offHours);
  const byId = new Map(nicks.map((n) => [n.id, n]));

  const onStage = people
    .filter((p) => scopeIds.has(p.nickId) && !p.done && (p.leaving || !FINAL.includes(p.status) || now - time(p.at) < FINAL_ON_STAGE_MS))
    .sort((x, y) => (y.leaving ? 1 : 0) - (x.leaving ? 1 : 0) || time(y.at) - time(x.at))
    .slice(0, MAX_ON_STAGE)
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));

  const used: Partial<Record<StationId, number>> = {};
  let restIdx = 0;
  let waitIdx = 0;
  const robots: Robot[] = onStage.map((p) => {
    const nick = byId.get(p.nickId)!;
    const station = STATUS_STATION[p.status];
    let state: RobotState;
    let spot: Pt | null = null;
    if (p.leaving) {
      state = nick.status === "slow" ? "slow" : "working";
      spot = DOOR;
    } else if (waitNick || !running(nick)) {
      state = "wait";
      spot = WAIT_SPOTS[waitIdx++ % WAIT_SPOTS.length];
    } else if (nick.offHours && station !== "consult") {
      state = "sleep";
      spot = REST_SPOTS[restIdx++ % REST_SPOTS.length];
    } else if (nick.offHours) {
      state = "night";
    } else {
      state = nick.status === "slow" ? "slow" : "working";
    }
    if (!spot) {
      const i = (used[station] = (used[station] ?? -1) + 1);
      spot = stationSpot(station, i);
    }
    const where = p.leaving
      ? "đang ra cửa"
      : state === "sleep"
        ? "ở Phòng nghỉ"
        : state === "wait"
          ? "ở Tủ điện thoại"
          : "ở " + STATIONS[station].name;
    const sentence = p.leaving
      ? `${STEP_LABEL[p.status]} — bot đã xong phần mình`
      : state === "wait"
        ? nick.status === "connecting"
          ? "Nick đang kết nối — chờ ở Tủ điện thoại"
          : "Nick đang dừng — chờ ở Tủ điện thoại"
        : state === "sleep"
          ? `Ngoài giờ nhắn — ${nick.resume ? lowerFirst(nick.resume) : "sáng mai làm tiếp"}`
          : state === "night"
            ? "Trực đêm — vẫn trả lời khách nhắn tới"
            : state === "slow"
              ? `${STEP_LABEL[p.status]} · nick đang giảm nhịp để an toàn`
              : `${STEP_LABEL[p.status]} · nick ${nick.name}`;
    const place: Place = p.leaving ? "door" : state === "sleep" ? "rest" : state === "wait" ? "wait" : station;
    return {
      id: p.id,
      person: p,
      nick,
      station,
      state,
      spot,
      place,
      act: STATIONS[station].act,
      leaving: !!p.leaving,
      sentence,
      aria: `${p.name}, ${STEP_LABEL[p.status].toLowerCase()}, ${where}, nick ${nick.name}`,
    };
  });

  const stateCounts = mergeStateCounts(scope);
  const zoneMain: Record<StationId, number> = {
    gate: a.waiting,
    greet: a.greeted,
    friend: a.invited,
    consult: a.replied,
    booking: a.upcoming + a.customers,
    call: a.toCall,
  };
  const nickLine: NickLine = {
    total: nicks.length,
    running: nicks.filter(running).length,
    paused: nicks.filter((n) => n.status === "paused").length,
    offline: nicks.filter((n) => n.status === "disconnected").length,
    rescan: nicks.filter((n) => n.status === "disconnected" && n.fix === "rescan").length,
    connecting: nicks.filter((n) => n.status === "connecting").length,
    offHours: nicks.filter((n) => running(n) && n.offHours).length,
  };
  return { robots, agg: a, zoneMain, funnel: teamFunnel(stateCounts), stateCounts, nickLine, waitNick, noNick, offHours, scopeNicks: scope };
}

/** Dòng "Đã xong: 5 không có Zalo · 2 từ chối" của phạm vi đang xem (null khi chưa ai kết thúc). */
export function endedText(stateCounts: Record<string, number>): string | null {
  const f = nickFunnel(stateCounts);
  // "im lặng" thay cho "cần gọi điện" của trang nick: số cần gọi (gồm cả người đã nguội) đứng ngay dưới, tránh hai số lệch nhau.
  const label = (e: { key: string; label: string }) => (e.key === "noreply" ? "nhắn rồi im lặng" : e.label);
  return f.ended.length === 0 ? null : `Đã xong: ${f.ended.map((e) => `${e.value} ${label(e)}`).join(" · ")}`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Dòng việc vừa xong
// ---------------------------------------------------------------------------------------------------------------------

const vnParts = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" });

/** "10:42" theo giờ Việt Nam. */
export function vnTime(value: string | number | Date): string {
  const d = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(d.getTime())) return "";
  let h = "";
  let m = "";
  for (const p of vnParts.formatToParts(d)) {
    if (p.type === "hour") h = p.value;
    if (p.type === "minute") m = p.value;
  }
  return `${h}:${m}`;
}

/** Giờ Việt Nam hiện tại (0–23) — đồng hồ treo tường. */
export function vnHourMinute(value: number | Date): [number, number] {
  const [h, m] = vnTime(value).split(":").map(Number);
  return [Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0];
}

const ACTIVITY_MOVE: Record<string, string> = {
  queued: MOVE_TEXT.waiting,
  messaged: MOVE_TEXT.greeted,
  invited: MOVE_TEXT.invited,
  friend: MOVE_TEXT.friend,
  replied: MOVE_TEXT.replied,
  converted: "thành khách, sang Quầy đặt lịch",
  nozalo: MOVE_TEXT.noZalo,
  noreply: MOVE_TEXT.silent,
  cold: MOVE_TEXT.cold,
  declined: "từ chối nhận tin",
  expired: "không nhận lời mời, bot thôi mời",
  stopped: "được dừng chăm sóc",
  failed: "gửi không được",
  archived: "vào lưu trữ",
};

/** "10:41" nếu cùng ngày (giờ Việt Nam) với `now`, khác ngày thì "20/12". */
export function shortWhen(value: string, now: number = Date.now()): string {
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "";
  const day = (x: Date) => vnDay.format(x);
  return day(d) === day(new Date(now)) ? vnTime(d) : vnDayMonth(d);
}

const vnDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" });
function vnDayMonth(d: Date): string {
  const [, m, dd] = vnDay.format(d).split("-");
  return `${dd}/${m}`;
}

export type JourneyStep = { at: string; label: string; where: string };

/**
 * Hành trình của một người, mới nhất trước: dựng từ các mốc BE lưu (mời kết bạn, nhắn chào, khách trả lời) + bước hiện tại
 * (nếu bước hiện tại không trùng một mốc đã có — ví dụ chờ lượt, đã thành bạn, cần gọi, thành khách).
 */
export function journey(p: Pick<OfficePerson, "status" | "at" | "friendRequestSentAt" | "firstMessageAt" | "repliedAt">): JourneyStep[] {
  const steps: JourneyStep[] = [];
  if (p.friendRequestSentAt) steps.push({ at: p.friendRequestSentAt, label: STEP_LABEL.invited, where: STATIONS.friend.name });
  if (p.firstMessageAt) steps.push({ at: p.firstMessageAt, label: STEP_LABEL.greeted, where: STATIONS.greet.name });
  if (p.repliedAt) steps.push({ at: p.repliedAt, label: "Khách trả lời", where: STATIONS.consult.name });
  const covered = (p.status === "invited" && p.friendRequestSentAt) || (p.status === "greeted" && p.firstMessageAt) || (p.status === "replied" && p.repliedAt);
  if (!covered) steps.push({ at: p.at, label: STEP_LABEL[p.status], where: STATIONS[STATUS_STATION[p.status]].name });
  return steps.sort((x, y) => time(y.at) - time(x.at));
}

export type TickerItem = { key: string; nickIndex: number; text: string; at: string };

/** "10:41 · chị Hoa 0912***678 trả lời, sang Bàn tư vấn (nick Lan Anh)". */
export function tickerText(a: Pick<OfficeActivity, "at" | "state" | "name" | "phone">, nickName: string): string {
  const who = [a.name, a.phone && a.phone !== a.name ? a.phone : null].filter(Boolean).join(" ");
  return `${vnTime(a.at)} · ${who} ${ACTIVITY_MOVE[a.state] ?? "được cập nhật"} (nick ${nickName})`;
}

/** Việc vừa xong của các nick trong phạm vi, mới nhất trước (tối đa `max`). */
export function tickerItems(nicks: readonly OfficeNick[], max = 8): TickerItem[] {
  return nicks
    .flatMap((n) => n.recent.map((r) => ({ key: `${r.id}:${r.state}:${r.at}`, nickIndex: n.index, text: tickerText(r, n.name), at: r.at })))
    .sort((x, y) => time(y.at) - time(x.at))
    .slice(0, max);
}

// ---------------------------------------------------------------------------------------------------------------------
// Theo dõi chuyển bước giữa hai lần tải (robot đi từ cửa vào / ra cửa)
// ---------------------------------------------------------------------------------------------------------------------

export type PeopleDiff = {
  /** Người mới xuất hiện ở bước chờ lượt (vừa được dán số). */
  fresh: string[];
  /** Người vừa tới bước cuối. */
  finished: string[];
  /** Người đã xong nay quay lại một bước đang chăm sóc (ví dụ khách trả lời muộn): vẽ lại. */
  revived: string[];
};

/** So danh sách mới với bước cũ của từng người (lần tải đầu: `prev` null → không ai mới, không ai xong). */
export function diffPeople(prev: ReadonlyMap<string, PersonStatus> | null, next: readonly OfficePerson[]): PeopleDiff {
  if (!prev) return { fresh: [], finished: [], revived: [] };
  const fresh: string[] = [];
  const finished: string[] = [];
  const revived: string[] = [];
  for (const p of next) {
    const before = prev.get(p.id);
    if (before === undefined) {
      if (p.status === "waiting") fresh.push(p.id);
      else if (FINAL.includes(p.status)) finished.push(p.id);
    } else if (before !== p.status && FINAL.includes(p.status) && !FINAL.includes(before)) {
      finished.push(p.id);
    } else if (before !== p.status && FINAL.includes(before) && !FINAL.includes(p.status)) {
      revived.push(p.id);
    }
  }
  return { fresh, finished, revived };
}
