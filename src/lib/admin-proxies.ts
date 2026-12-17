/**
 * Kho proxy IP riêng cho nick Zalo cá nhân — trang super admin (docs/ZALO-PERSONAL-PLAN.md mục 8 ở repo BE).
 * Logic thuần: nhãn trạng thái, câu kết quả kiểm tra, proxy nào chọn được cho một nick.
 */
import type { Schemas } from "@/lib/api/client";

/** Cùng bộ màu với `Tone` của IconTile/StatusPill (lib không phụ thuộc components). */
type Tone = "primary" | "ai" | "success" | "warning" | "destructive" | "muted";

export type AdminProxy = Schemas["AdminProxyResponse"];
export type AdminNick = Schemas["AdminPersonalNickResponse"];
export type ProxyTest = Schemas["ProxyTestResponse"];

/** Số ngày proxy cũ nghỉ sau khi đổi / ngắt nick (ZaloPersonal:ProxyCooldownDays ở BE, mặc định 7). */
export const proxyCooldownDays = 7;

export const proxyUrlHint = "http://tài_khoản:mật_khẩu@máy_chủ:cổng";

export function isCooling(p: Pick<AdminProxy, "coolingUntil">, now: number): boolean {
  if (!p.coolingUntil) return false;
  const until = new Date(p.coolingUntil).getTime();
  return Number.isFinite(until) && until > now;
}

/** Nhãn trạng thái proxy: hoạt động / đang nghỉ / đang lỗi / ngừng dùng. */
export function proxyStatusOf(p: Pick<AdminProxy, "status" | "coolingUntil">, now: number): { label: string; tone: Tone } {
  if (p.status === "retired") return { label: "Ngừng dùng", tone: "muted" };
  if (p.status === "failing") return { label: "Đang lỗi", tone: "destructive" };
  if (isCooling(p, now)) return { label: "Đang nghỉ", tone: "warning" };
  if (p.status === "active") return { label: "Hoạt động", tone: "success" };
  return { label: p.status, tone: "muted" };
}

/** Câu kết quả "Kiểm tra" hiện ngay trên dòng. */
export function proxyTestText(r: ProxyTest): string {
  if (r.ok) {
    const parts = ["Hoạt động"];
    if (r.exitIp) parts.push(`IP ra ${r.exitIp}`);
    if (r.latencyMs !== null) parts.push(`${r.latencyMs} ms`);
    return parts.join(" · ");
  }
  return `Không dùng được: ${r.error?.trim() || "không kết nối được qua proxy"}`;
}

/**
 * Proxy chọn được cho một nick: đang hoạt động, không nghỉ, chưa gán cho nick khác (proxy hiện tại của nick vẫn hiện).
 * Proxy khác vẫn trả về (để hiện mờ kèm lý do), với `disabledReason`.
 */
export function proxyChoices(proxies: AdminProxy[], nick: Pick<AdminNick, "connectionId" | "proxyId">, now: number): { proxy: AdminProxy; disabledReason: string | null }[] {
  return proxies
    .filter((p) => p.status !== "retired")
    .map((p) => {
      const current = p.id === nick.proxyId;
      let disabledReason: string | null = null;
      if (current) disabledReason = "đang dùng";
      else if (p.status !== "active") disabledReason = "đang lỗi";
      else if (p.connectionId && p.connectionId !== nick.connectionId) disabledReason = `của ${p.nickName ?? "nick khác"}`;
      else if (isCooling(p, now)) disabledReason = "đang nghỉ";
      return { proxy: p, disabledReason };
    })
    .sort((a, b) => Number(a.disabledReason !== null) - Number(b.disabledReason !== null) || a.proxy.label.localeCompare(b.proxy.label, "vi"));
}

/** Trạng thái nick (giống trang Kênh nhưng ngắn gọn cho super admin). */
export function adminNickStatus(n: Pick<AdminNick, "status" | "listenerState">): { label: string; tone: Tone } {
  if (n.status === "needsreauth") return { label: "Cần quét lại QR", tone: "warning" };
  if (n.status !== "active") return { label: "Đã ngắt", tone: "muted" };
  switch (n.listenerState) {
    case "connected":
      return { label: "Đang chạy", tone: "success" };
    case "proxyfailing":
      return { label: "Proxy lỗi", tone: "destructive" };
    case "openedelsewhere":
      return { label: "Mở Zalo Web nơi khác", tone: "warning" };
    case "sessionexpired":
      return { label: "Phiên hết hạn", tone: "warning" };
    case "reconnecting":
    case "starting":
      return { label: "Đang kết nối", tone: "muted" };
    default:
      return { label: "Đang dừng", tone: "muted" };
  }
}
