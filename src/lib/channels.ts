/**
 * Nhãn kênh nhắn tin và mã lỗi gửi tin, dùng chung cho Hộp thư, Khách hàng, Cần chăm sóc.
 * Mã kênh ổn định từ BE: `zalo` (OA) | `zalopersonal` (nick Zalo cá nhân) | `webchat` (chat thử / web) | `phone` (chỉ có SĐT).
 * Không bao giờ hiện mã thô cho chủ doanh nghiệp.
 */

const channelNames: Record<string, string> = {
  zalo: "Zalo OA",
  zalopersonal: "Zalo cá nhân",
  webchat: "Web",
  phone: "Chỉ có SĐT",
};

/** "Zalo cá nhân", "Zalo cá nhân · Spa Hoa" (kèm tên nick / tên OA khi có). Mã lạ → "Kênh khác". */
export function channelLabel(channel: string, connectionName?: string | null): string {
  const name = channelNames[channel] ?? "Kênh khác";
  const suffix = connectionName?.trim();
  return suffix && (channel === "zalo" || channel === "zalopersonal") ? `${name} · ${suffix}` : name;
}

/** Dòng phụ dưới tên khách trong Hộp thư: "Khách nhắn qua Zalo cá nhân · Spa Hoa". */
export function conversationChannelText(c: { channel: string; isTest: boolean; connectionName?: string | null }): string {
  if (c.isTest) return "Khách chat thử";
  switch (c.channel) {
    case "zalo":
    case "zalopersonal":
      return `Khách nhắn qua ${channelLabel(c.channel, c.connectionName)}`;
    case "webchat":
      return "Khách nhắn qua web";
    case "phone":
      return "Khách chỉ có số điện thoại";
    default:
      return "Khách nhắn qua kênh khác";
  }
}

/**
 * Câu ngắn dưới tin không gửi được. Mã `zp:*` (nick Zalo cá nhân, xem ZaloPersonalAdapter ở BE) → câu dễ hiểu;
 * mã khác (vd "zalo:-213") giữ trong ngoặc như trước để nhân viên báo lại khi cần.
 */
export function deliveryFailureText(code: string | null | undefined): string {
  if (!code) return "Không gửi được";
  if (code === "zp:disconnected") return "Không gửi được · Nick Zalo cá nhân đang mất kết nối";
  if (code === "zp:send_limit") return "Không gửi được · Đã đủ số tin hôm nay";
  if (code.startsWith("zp:")) return "Không gửi được · Zalo từ chối tin";
  return `Không gửi được (${code})`;
}

/** Bot đang tạm im ở hội thoại Zalo cá nhân (chủ nick vừa nhắn tay trên điện thoại) tới mốc `botPausedUntil`? */
export function isBotPaused(botPausedUntil: string | null | undefined, now: number): boolean {
  if (!botPausedUntil) return false;
  const until = new Date(botPausedUntil).getTime();
  return Number.isFinite(until) && until > now;
}

const clock = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" });

/** "14:05" theo giờ Việt Nam (các doanh nghiệp đều ở Việt Nam, máy người xem có thể đặt giờ khác). */
export function clockTime(iso: string): string {
  return clock.format(new Date(iso));
}
