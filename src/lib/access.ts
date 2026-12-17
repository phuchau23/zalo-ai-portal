import { hasPermission } from "@/lib/crm";

/** Ai được thấy một mục menu / trang: chỉ chủ doanh nghiệp, hoặc cần một quyền chi tiết (chủ doanh nghiệp luôn có mọi quyền). */
export type AccessRule = { ownerOnly?: boolean; permission?: string };

type Tenant = { role: string; permissions?: string[] | null } | null | undefined;

/** Cùng luật với BE (RequireTenantRole / RequirePermission) — chỉ để ẩn mục không vào được; quyền thật do BE kiểm. */
export function canAccess(rule: AccessRule, tenant: Tenant): boolean {
  if (rule.ownerOnly && tenant?.role !== "owner") return false;
  return !rule.permission || hasPermission(tenant, rule.permission);
}

/** Lời giải thích trên trang 403: "Phần <area> <rest>" (area null → chỉ rest). */
export type ForbiddenCopy = { area: string | null; rest: string };

/** Trang chỉ chủ doanh nghiệp mở được, theo đường dẫn (để trang 403 gọi đúng tên). */
const ownerPages: { href: string; area: string; rest: string }[] = [
  {
    href: "/settings/team",
    area: "Tài khoản & phân quyền",
    rest: "chỉ chủ doanh nghiệp mở được: thêm, khóa tài khoản và cấp quyền cho nhân viên. Cần thay đổi gì thì nhờ chủ doanh nghiệp.",
  },
];

/** Nội dung trang 403 theo trang vừa bị chặn (`from`). */
export function forbiddenCopy(from: string): ForbiddenCopy {
  if (from === "/admin" || from.startsWith("/admin/")) {
    return {
      area: "Quản trị hệ thống",
      rest: "(doanh nghiệp thuê, gói, chi phí AI, proxy) chỉ tài khoản quản trị Remi mở được. Cần vào thì nhờ quản trị Remi, hoặc đăng nhập bằng tài khoản quản trị.",
    };
  }
  const page = ownerPages.find((p) => from === p.href || from.startsWith(`${p.href}/`));
  if (page) return { area: page.area, rest: page.rest };
  return { area: null, rest: "Trang này chỉ chủ doanh nghiệp hoặc người được cấp quyền mở được. Cần dùng thì nhờ chủ doanh nghiệp cấp quyền." };
}
