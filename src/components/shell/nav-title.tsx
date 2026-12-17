"use client";

import { usePathname } from "next/navigation";
import { useOptionalSession } from "@/components/session/session-provider";
import { navTitle } from "./nav-config";

/** Chữ tiêu đề trang, đổi theo tên menu doanh nghiệp tự đặt (`navTitle`). PageHeader dùng cho mọi tiêu đề dạng chữ. */
export function NavTitle({ title }: { title: string }) {
  const session = useOptionalSession();
  const pathname = usePathname();
  return <>{navTitle(title, pathname, session?.me.currentTenant?.navLabels)}</>;
}
