import { SuperAdminGate } from "./super-admin-gate";

/** Mọi trang dưới /admin (danh sách DN, chi tiết DN, proxy) chỉ hiện cho quản trị hệ thống. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <SuperAdminGate>{children}</SuperAdminGate>;
}
