/**
 * Nhóm dữ liệu realtime (khớp `RealtimeTopics` của BE). Máy chủ báo "nhóm X vừa đổi" — không id, không nội dung — trang đang mở
 * dùng nhóm X thì tự tải lại phần đang xem qua API (có kiểm quyền như mọi lần).
 */
export type Topic =
  | "inbox"
  | "customers"
  | "care"
  | "appointments"
  | "sales"
  | "packages"
  | "catalog"
  | "inventory"
  | "staff"
  | "knowledge"
  | "zalo"
  | "settings"
  | "ai-usage";

/** Trang nghe nhóm nào; `minIntervalMs`: tối thiểu bao lâu mới tải lại một lần (trang nặng như Báo cáo không tải liên tục). */
export type LivePolicy = { topics: readonly Topic[]; minIntervalMs: number };

const NONE: LivePolicy = { topics: [], minIntervalMs: 0 };
const live = (topics: readonly Topic[], minIntervalMs = 0): LivePolicy => ({ topics, minIntervalMs });

/**
 * Theo đường dẫn (khớp tiền tố, cụ thể trước). Trang cài đặt dạng form KHÔNG tự tải lại — kẻo ghi đè chữ đang gõ; chỉ các trang
 * danh sách trong Cài đặt mới nghe. "/" (Tổng quan) chỉ khớp đúng "/".
 */
const routes: readonly (readonly [prefix: string, policy: LivePolicy])[] = [
  ["/settings/branches", live(["settings"])],
  ["/settings/team", live(["staff"])],
  ["/settings/quick-replies", live(["inbox"])],
  ["/settings", NONE],
  ["/account", NONE],
  ["/admin", NONE],
  ["/reports", live(["sales", "appointments", "packages", "customers", "staff", "inventory", "inbox", "care", "ai-usage"], 15_000)],
  ["/appointments", live(["appointments", "staff", "catalog", "settings", "customers", "sales", "packages"])],
  ["/sales", live(["sales", "packages", "customers", "catalog", "appointments", "staff"])],
  ["/customers", live(["customers", "appointments", "sales", "packages", "care", "inbox"], 3_000)],
  ["/packages", live(["packages", "customers", "catalog", "sales"])],
  ["/care", live(["care", "customers", "inbox", "zalo"])],
  ["/zalo-care", live(["care", "zalo", "customers"])],
  ["/zalo-personal", live(["zalo", "care", "customers", "inbox"], 3_000)],
  ["/channels", live(["zalo"])],
  ["/inbox", live(["inbox", "customers", "care"])],
  ["/chat-test", live(["inbox"])],
  ["/knowledge", live(["knowledge", "catalog"])],
  ["/assistant", live(["knowledge", "settings", "ai-usage"], 5_000)],
  ["/catalog", live(["catalog", "knowledge", "inventory", "settings"])],
  ["/inventory", live(["inventory", "catalog", "settings"])],
  ["/staff", live(["staff", "appointments", "sales", "settings"])],
];

const home = live(["appointments", "sales", "inbox", "care", "customers", "packages", "knowledge", "inventory", "zalo", "staff"], 5_000);

export function livePolicyFor(pathname: string | null | undefined): LivePolicy {
  if (!pathname) return NONE;
  if (pathname === "/") return home;
  for (const [prefix, policy] of routes) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return policy;
  }
  return NONE;
}

/** Đọc tín hiệu SSE `{"topics":[...]}`; sai định dạng → rỗng (bỏ qua). */
export function parseTopics(data: string): string[] {
  try {
    const parsed: unknown = JSON.parse(data);
    if (parsed && typeof parsed === "object" && "topics" in parsed && Array.isArray(parsed.topics)) {
      return parsed.topics.filter((t): t is string => typeof t === "string");
    }
  } catch {
    // tín hiệu hỏng: bỏ qua
  }
  return [];
}
