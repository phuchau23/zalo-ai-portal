/**
 * Zalo của đội Remi (chủ dự án chốt 2026-12-14). Hiện ở màn "doanh nghiệp tạm khóa / chưa có doanh nghiệp", dải báo gói thuê
 * sắp hoặc đã hết hạn và dải báo hết hạn mức hội thoại, để chủ doanh nghiệp nhắn gia hạn. Đổi số ở đây là đổi mọi chỗ.
 */
export const remiZalo = {
  phone: "0768838547",
  display: "0768 838 547",
  /** zalo.me/<số> mở khung chat Zalo với số này (ứng dụng Zalo trên điện thoại, Zalo PC hoặc Zalo web). */
  url: "https://zalo.me/0768838547",
} as const;

type TenantLike = { name: string; role: string; isActive: boolean };

export type NoTenantNotice = {
  /** "locked": có doanh nghiệp nhưng đang tạm khóa. "none": tài khoản chưa thuộc doanh nghiệp nào. */
  kind: "locked" | "none";
  title: string;
  description: string;
};

/**
 * Lời nhắn khi tài khoản không có doanh nghiệp đang hoạt động. Danh sách `tenants` của /auth/me có cả doanh nghiệp đang tạm khóa
 * (`isActive = false`, BE tự khóa khi gói thuê quá hạn 3 ngày, hoặc quản trị hệ thống khóa tay) → nói rõ doanh nghiệp nào bị khóa.
 * Chủ doanh nghiệp: nhắn Remi gia hạn. Nhân viên: báo chủ, hoặc nhắn Remi.
 */
export function noTenantNotice(tenants: readonly TenantLike[]): NoTenantNotice {
  const locked = tenants.filter((t) => !t.isActive);
  const [first] = locked;
  if (!first) {
    return {
      kind: "none",
      title: "Chưa có doanh nghiệp đang hoạt động",
      description:
        "Tài khoản của bạn chưa thuộc doanh nghiệp nào. Nếu bạn là nhân viên, nhờ chủ doanh nghiệp thêm bạn vào. Muốn dùng Remi cho tiệm của mình thì nhắn Zalo cho Remi.",
    };
  }

  const subject = locked.length === 1 ? `Doanh nghiệp “${first.name}”` : `${locked.length} doanh nghiệp của bạn`;
  const isOwner = locked.some((t) => t.role === "owner");
  return {
    kind: "locked",
    title: "Doanh nghiệp đang tạm khóa",
    description: isOwner
      ? `${subject} đang tạm khóa nên bot đã ngừng trả lời khách. Thường là do gói thuê đã quá hạn. Nhắn Zalo cho Remi để gia hạn và mở lại.`
      : `${subject} đang tạm khóa. Báo chủ doanh nghiệp để gia hạn, hoặc nhắn Zalo cho Remi.`,
  };
}
