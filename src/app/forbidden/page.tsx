import type { Metadata } from "next";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { ForbiddenView } from "./forbidden-view";

export const metadata: Metadata = { title: "Không có quyền — Remi" };

/**
 * Trang báo không có quyền (403), đứng riêng ngoài khung quản trị. Khu /admin tự chuyển về đây (`?from=` = trang vừa mở)
 * khi người đăng nhập không phải quản trị hệ thống. Quyền thật vẫn do BE kiểm ở từng API.
 */
export default async function ForbiddenPage({ searchParams }: PageProps<"/forbidden">) {
  const { from } = await searchParams;
  return <ForbiddenView from={safeRedirectPath(from, "")} />;
}
