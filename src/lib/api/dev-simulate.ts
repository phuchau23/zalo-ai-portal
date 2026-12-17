import type { ApiResult } from "./call";
import { networkProblem, toProblem } from "./problem";

/**
 * Lệnh giả lập nick Zalo cá nhân — CHỈ môi trường dev (BE chạy Development + sidecar ở chế độ giả lập, `personalFakeMode`).
 * Endpoint `POST /channels/zalo-personal/dev/simulate` cố ý không có trong OpenAPI (ExcludeFromDescription ở BE) nên không có
 * type sinh tự động: kiểu lệnh dưới đây chép theo bảng "Giả lập" trong connectors/zalo-personal/CONTRACT.md (mục 7) của repo BE.
 * Ở môi trường thật BE trả 404, nên giao diện chỉ hiện bảng giả lập khi `personalFakeMode` = true.
 */
export type SimulateCommand =
  | { action: "scan_qr"; loginId: string; uid?: string; displayName?: string }
  | { action: "decline_qr"; loginId: string }
  | { action: "expire_qr"; loginId: string }
  | {
      action: "incoming";
      connectionId: string;
      fromUid: string;
      fromName?: string;
      text: string;
      isFriend?: boolean;
      /** text | image | file | sticker | other */
      kind?: "text" | "image" | "file" | "sticker" | "other";
      /** kind "sticker": sticker giả của sidecar — 1 giơ ngón cái ("ok"), 2 "cảm ơn", 3 "haha", 4 không chữ khóa. */
      stickerId?: string;
      /** Tin trong nhóm: bot phải bỏ qua như với nick thật. */
      group?: boolean;
    }
  | { action: "self_message"; connectionId: string; toUid: string; text: string }
  | { action: "friend"; connectionId: string; uid: string; event: "add" | "remove" | "block" | "reject_request" }
  | { action: "close"; connectionId: string; code: 1006 | 3000 | 3003 }
  | { action: "session_expired"; connectionId: string }
  | { action: "proxy_fail"; connectionId: string }
  /** Chỉ BE (không qua sidecar): lùi mọi mốc giờ chăm sóc của nick đi `days` ngày (1–120), chạy việc tới hạn + dọn dẹp ngay. */
  | { action: "time_travel"; connectionId: string; days: number };

/** Gửi một lệnh giả lập. Dùng fetch trực tiếp (giống upload.ts) vì openapi-fetch chỉ gọi được đường dẫn có trong schema. */
export async function simulateZaloPersonal(command: SimulateCommand): Promise<ApiResult<null>> {
  try {
    const response = await fetch("/api/channels/zalo-personal/dev/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
    });
    if (response.ok) return { ok: true, data: null };
    const body: unknown = response.headers.get("content-type")?.includes("json") ? await response.json() : undefined;
    return { ok: false, problem: toProblem(body, response.status) };
  } catch {
    return { ok: false, problem: networkProblem() };
  }
}
