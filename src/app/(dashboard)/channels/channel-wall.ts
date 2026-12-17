/**
 * Logic thuần của trang Zalo OA ("tường tài khoản" OA: mỗi OA một thẻ mực). Nick Zalo cá nhân nằm ở trang Zalo cá nhân
 * (src/lib/zalo-personal-hub.ts). Tách khỏi giao diện để test được.
 */
import type { ChannelConnection } from "@/lib/api/client";
import { isPersonal } from "@/lib/zalo-personal";
import { connectionErrorLabel, isSendBlocked } from "./callback-messages";

export type OaStatusKey = "running" | "blocked" | "broken";

export type OaStatus = {
  key: OaStatusKey;
  /** Chữ trên tai thẻ. */
  tabLabel: string;
  tone: "success" | "warning";
  /** Ý nghĩa mã lỗi Zalo gần nhất (null khi không có lỗi). */
  errorLabel: string | null;
};

/**
 * Trạng thái một OA: đang chạy; vẫn kết nối nhưng Zalo chặn gửi (OA chưa mua gói / chưa xác thực — kết nối lại không giúp được);
 * hoặc kết nối hỏng (cần kết nối lại).
 */
export function oaStatus(c: Pick<ChannelConnection, "status" | "lastError">): OaStatus {
  const errorLabel = connectionErrorLabel(c.lastError);
  if (c.status !== "active") return { key: "broken", tabLabel: "Cần kết nối lại", tone: "warning", errorLabel };
  if (isSendBlocked(c.lastError)) return { key: "blocked", tabLabel: "Chưa gửi được", tone: "warning", errorLabel };
  return { key: "running", tabLabel: "Đang chạy", tone: "success", errorLabel };
}

/** Chỉ các Zalo OA (bỏ nick cá nhân — trang riêng). */
export function oaConnections(connections: ChannelConnection[]): ChannelConnection[] {
  return connections.filter((c) => !isPersonal(c));
}

export type WallSummary = {
  total: number;
  /** Đang trả lời khách bình thường. */
  running: number;
  /** Cần chủ doanh nghiệp làm gì đó (kết nối lại, mua gói OA...). */
  attention: number;
  /** Khách có tin qua lại hôm nay, cộng mọi OA. */
  customersToday: number;
};

/** Tóm tắt đầu trang Zalo OA. Nick cá nhân lẫn vào danh sách thì bị bỏ qua. */
export function wallSummary(connections: ChannelConnection[]): WallSummary {
  let running = 0;
  let attention = 0;
  let customersToday = 0;
  const oas = oaConnections(connections);
  for (const c of oas) {
    const daily = c.customersDaily;
    if (daily && daily.length > 0) customersToday += Math.max(0, daily[daily.length - 1] ?? 0);
    if (oaStatus(c).key === "running") running++;
    else attention++;
  }
  return { total: oas.length, running, attention, customersToday };
}

/** Một câu tóm tắt cho điện thoại (thay hàng ô số). */
export function wallSummaryLine(s: WallSummary): string {
  const parts = [`${s.running}/${s.total} OA đang chạy`];
  if (s.attention > 0) parts.push(`${s.attention} cần xử lý`);
  parts.push(`${s.customersToday} khách hôm nay`);
  return parts.join(" · ");
}
