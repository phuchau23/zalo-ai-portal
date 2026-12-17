import {
  BarChart3,
  BookOpenText,
  Boxes,
  CalendarDays,
  HeartHandshake,
  Inbox,
  LayoutDashboard,
  Layers,
  ListChecks,
  MessageSquareText,
  Network,
  Package,
  Plug,
  ReceiptText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  UserRoundCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { canAccess } from "@/lib/access";
import type { Me } from "@/lib/api/client";

/**
 * Sơ đồ menu của trang quản trị, chia theo việc người dùng làm trong ngày:
 * Vận hành (việc tại quầy) → Khách hàng → Kênh Zalo (OA, nick cá nhân) → Trợ lý AI (dạy và chỉnh bot) → Quản lý (dữ liệu nền) → Cài đặt.
 * Mọi màn hình nằm đúng một chỗ; trang con (ví dụ /settings/team) sáng mục cha.
 */
export type NavBadge = "inbox" | "care";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Một câu giải thích mục này để làm gì: hiện ở menu "Thêm" trên điện thoại và làm tooltip. */
  description: string;
  /** Chỉ hiện khi doanh nghiệp hiện tại có quyền này (chủ doanh nghiệp luôn có). */
  permission?: string;
  /** Chỉ chủ doanh nghiệp (nhân viên vào thẳng Hộp thư). */
  ownerOnly?: boolean;
  badge?: NavBadge;
  /** Trang của BE (qua rewrite), không phải trang Next.js → dùng thẻ <a>. */
  external?: boolean;
  /** Tên mặc định trong code (buildNav gắn vào; `label` là tên doanh nghiệp tự đặt nếu có). */
  defaultLabel?: string;
};

export type NavGroup = {
  id: string;
  label: string | null;
  /** Tên nhóm mặc định trong code (buildNav gắn vào). */
  defaultLabel?: string | null;
  ai?: boolean;
  items: NavItem[];
};

/**
 * Tên menu do chủ doanh nghiệp tự đặt (2026-12-02): mẫu "mặc định + ghi đè" — tên chuẩn ở đây, doanh nghiệp chỉ lưu phần đổi khác
 * (`/auth/me` → `currentTenant.navLabels`). Khóa của mục là chính đường dẫn; khóa của nhóm là `group:<id>`.
 */
export type NavLabels = Record<string, string> | null | undefined;
export const groupLabelKey = (id: string) => `group:${id}`;

function withLabel(item: NavItem, labels: NavLabels): NavItem {
  return { ...item, defaultLabel: item.label, label: labels?.[item.href] || item.label };
}

const tenantGroups: NavGroup[] = [
  {
    id: "home",
    label: null,
    items: [
      {
        href: "/",
        label: "Tổng quan",
        icon: LayoutDashboard,
        description: "Việc hôm nay, doanh thu, kết quả của trợ lý AI.",
        ownerOnly: true,
      },
      {
        href: "/reports",
        label: "Báo cáo",
        icon: BarChart3,
        description: "Doanh thu, khách, lấp đầy lịch, hiệu quả trợ lý AI, công nợ.",
        permission: "view_reports",
      },
    ],
  },
  {
    id: "operations",
    label: "Vận hành",
    items: [
      { href: "/appointments", label: "Lịch hẹn", icon: CalendarDays, description: "Lịch của từng nhân viên, đặt lịch, check-in." },
      { href: "/inbox", label: "Hộp thư", icon: Inbox, description: "Tin nhắn Zalo của khách, tiếp quản khi cần người.", badge: "inbox" },
      { href: "/sales", label: "Bán hàng", icon: ReceiptText, description: "Hóa đơn, thu tiền, ca thu ngân, voucher." },
    ],
  },
  {
    id: "customers",
    label: "Khách hàng",
    items: [
      { href: "/customers", label: "Khách hàng", icon: Users, description: "Hồ sơ khách, mức tiềm năng, gói đang dùng." },
      { href: "/packages", label: "Gói liệu trình", icon: Layers, description: "Khách đang có gói: còn mấy buổi, hạn dùng, lần đến gần nhất." },
      { href: "/care", label: "Cần chăm sóc", icon: HeartHandshake, description: "Khách nên liên hệ: bot đã nhắn hoặc cần người.", badge: "care" },
    ],
  },
  {
    // Hai loại tài khoản Zalo tách riêng (chủ dự án chốt 2026-11-15): OA chính thức và nick cá nhân có giao diện khác nhau.
    id: "zalo",
    label: "Kênh Zalo",
    items: [
      { href: "/channels", label: "Zalo OA", icon: Plug, description: "Kết nối Zalo Official Account để bot trả lời khách nhắn vào OA 24/7." },
      {
        href: "/zalo-personal",
        label: "Zalo cá nhân",
        icon: Smartphone,
        description: "Nick nào đang chạy, đang chăm sóc bao nhiêu người; dán SĐT để bot chia cho các nick tự nhắn.",
      },
    ],
  },
  {
    id: "ai",
    label: "Trợ lý AI",
    ai: true,
    items: [
      { href: "/chat-test", label: "Chat thử", icon: MessageSquareText, description: "Đóng vai khách để thử câu trả lời của bot." },
      { href: "/knowledge", label: "Kho kiến thức", icon: BookOpenText, description: "Dữ liệu bot dùng để trả lời: dịch vụ, giá, câu hỏi." },
      { href: "/assistant", label: "Thiết lập trợ lý", icon: SlidersHorizontal, description: "Giọng văn, chuyển nhân viên, chăm sóc chủ động." },
    ],
  },
  {
    id: "manage",
    label: "Quản lý",
    items: [
      { href: "/catalog", label: "Danh mục", icon: Package, description: "Dịch vụ, gói liệu trình, sản phẩm và giá bán." },
      { href: "/inventory", label: "Kho hàng", icon: Boxes, description: "Tồn kho, nhập hàng, kiểm kê, vật tư." },
      { href: "/staff", label: "Nhân viên", icon: UserRoundCog, description: "Hồ sơ nhân viên, dịch vụ làm được, ca làm." },
    ],
  },
];

export const settingsItem: NavItem = {
  href: "/settings",
  label: "Cài đặt",
  icon: Settings,
  description: "Doanh nghiệp, chi nhánh, tài khoản, thanh toán, thông báo.",
};

const adminGroup: NavGroup = {
  id: "system",
  label: "Hệ thống",
  items: [
    { href: "/admin", label: "Doanh nghiệp thuê", icon: ShieldCheck, description: "Gói, hạn thuê, hạn mức, chi phí AI của từng doanh nghiệp." },
    {
      href: "/admin/proxies",
      label: "Proxy Zalo cá nhân",
      icon: Network,
      description: "Kho IP riêng cho nick Zalo cá nhân: thêm, kiểm tra, gán cho nick.",
    },
    { href: "/hangfire", label: "Hàng đợi job", icon: ListChecks, description: "Theo dõi job chạy nền.", external: true },
  ],
};

type Tenant = Me["currentTenant"];

const visible = (item: NavItem, tenant: Tenant): boolean => canAccess(item, tenant);

/** Menu theo người đang đăng nhập: chưa có doanh nghiệp thì chỉ còn phần hệ thống (super admin). */
export function buildNav(me: Me): { groups: NavGroup[]; settings: NavItem | null } {
  const tenant = me.currentTenant;
  const labels = tenant?.navLabels;
  const groups: NavGroup[] = tenant
    ? tenantGroups
        .map((g) => ({
          ...g,
          defaultLabel: g.label,
          label: g.label === null ? null : labels?.[groupLabelKey(g.id)] || g.label,
          items: g.items.filter((i) => visible(i, tenant)).map((i) => withLabel(i, labels)),
        }))
        .filter((g) => g.items.length > 0)
    : [];
  // Phần hệ thống (super admin) không đổi tên được.
  if (me.isSuperAdmin) groups.push(adminGroup);
  return { groups, settings: tenant ? withLabel(settingsItem, labels) : null };
}

/** Mục trên thanh dưới cùng (điện thoại): tối đa 4 mục hay dùng nhất + nút "Thêm". */
export function mobilePrimary(groups: NavGroup[]): NavItem[] {
  const all = groups.flatMap((g) => g.items);
  const preferred = ["/", "/appointments", "/inbox", "/customers", "/care", "/admin"];
  return preferred.map((href) => all.find((i) => i.href === href)).filter((i): i is NavItem => Boolean(i)).slice(0, 4);
}

function matches(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Mọi đường dẫn có trong menu (để biết mục nào cụ thể hơn). */
const allHrefs = [...tenantGroups, adminGroup].flatMap((g) => g.items.map((i) => i.href)).concat(settingsItem.href);

/**
 * Đang ở mục này (kể cả trang con). "/" chỉ khớp đúng trang chủ. Khi một mục khác cụ thể hơn cũng khớp
 * (ví dụ /admin/proxies so với /admin) thì chỉ mục cụ thể hơn sáng, để thanh bên không có hai mục cùng sáng.
 */
export function isActive(pathname: string, href: string): boolean {
  if (!matches(pathname, href)) return false;
  return !allHrefs.some((other) => other.length > href.length && other.startsWith(`${href}/`) && matches(pathname, other));
}

/**
 * Tiêu đề trang theo tên menu doanh nghiệp tự đặt: trang của một mục menu mà tiêu đề đúng bằng tên mặc định của mục đó → dùng tên mới
 * ("Khách hàng" → "Học viên"). Trang con có tiêu đề khác (vd /settings/team "Tài khoản & phân quyền") giữ nguyên.
 */
export function navTitle(title: string, pathname: string, labels: NavLabels): string {
  if (!labels) return title;
  const item = [...tenantGroups.flatMap((g) => g.items), settingsItem].find((i) => i.label === title && isActive(pathname, i.href));
  return (item && labels[item.href]) || title;
}
