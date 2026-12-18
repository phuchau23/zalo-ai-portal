import { redirect } from "next/navigation";
import { hubTabHref, toHubTab } from "@/lib/zalo-personal-hub";

/**
 * Trang cũ "Chăm sóc Zalo cá nhân" đã gộp vào trang Zalo cá nhân (2026-11-15). Giữ đường dẫn để link cũ / dấu trang vẫn tới đúng tab:
 * ?tab=add → Thêm số, ?tab=list → Đang chăm sóc, còn lại → Tổng quan.
 */
export default async function Page({ searchParams }: PageProps<"/zalo-care">) {
  const { tab } = await searchParams;
  redirect(hubTabHref(toHubTab(tab)));
}
