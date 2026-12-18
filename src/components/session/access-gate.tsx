"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

/**
 * Trang (hoặc khu) chỉ một số vai trò mở được: không đủ quyền thì tự chuyển sang trang /forbidden (403), kèm `?from=` để trang đó
 * gọi đúng tên phần bị chặn. `replace` để nút Quay lại của trình duyệt không đưa người dùng vòng về trang bị chặn.
 * Quyền thật do BE kiểm ở từng API; lớp này để người không có quyền không thấy trang trống báo lỗi.
 */
export function AccessGate({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!allowed) router.replace(`/forbidden?from=${encodeURIComponent(pathname)}`);
  }, [allowed, router, pathname]);

  if (allowed) return children;
  return (
    <div role="status" className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
      Đang chuyển trang...
    </div>
  );
}
