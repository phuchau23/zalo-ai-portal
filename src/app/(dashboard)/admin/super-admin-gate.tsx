"use client";

import type { ReactNode } from "react";
import { AccessGate } from "@/components/session/access-gate";
import { useSession } from "@/components/session/session-provider";

/** Cả khu /admin chỉ quản trị hệ thống: người khác gõ thẳng đường dẫn thì tự sang trang 403 (BE vẫn kiểm RequireSuperAdmin). */
export function SuperAdminGate({ children }: { children: ReactNode }) {
  const { me } = useSession();
  return <AccessGate allowed={me.isSuperAdmin}>{children}</AccessGate>;
}
