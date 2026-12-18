"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarClock, Gauge } from "lucide-react";
import { RemiZaloContact } from "@/components/common/zalo-contact";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { expiryState, formatVnDate } from "@/lib/admin";
import { cn } from "@/lib/utils";

/** Nhắc chủ DN gia hạn: từ 7 ngày trước hạn; quá hạn 3 ngày thì hệ thống tự khóa (BE: Billing). Kèm nút nhắn Zalo cho Remi. */
export function ExpiryBanner({ expiresAt }: { expiresAt: string | null }) {
  const state = expiryState(expiresAt);
  if (state.kind === "none") return null;
  const date = formatVnDate(expiresAt);
  return (
    <Banner tone="warning" icon={CalendarClock} action={<RemiZaloContact size="sm" />}>
      {state.kind === "soon"
        ? `Gói thuê hết hạn ${state.daysLeft === 0 ? "hôm nay" : `sau ${state.daysLeft} ngày`} (${date}). Nhắn Zalo cho Remi để gia hạn, tránh bot ngừng trả lời khách.`
        : `Gói thuê đã hết hạn ngày ${date}. Quá hạn 3 ngày hệ thống sẽ tự tạm khóa, bot ngừng trả lời khách. Nhắn Zalo cho Remi để gia hạn.`}
    </Banner>
  );
}

/** Cảnh báo hạn mức hội thoại tháng (từ 80%; hết → khách mới chuyển nhân viên). Tải lại mỗi 10 phút. Hết hạn mức: kèm nút nhắn Zalo nâng gói. */
export function UsageBanner({ tenantId }: { tenantId: string }) {
  const [usage, setUsage] = useState<{ used: number; quota: number | null; warning: boolean; exceeded: boolean } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const result = await call(() => api.GET("/tenant/usage"));
      if (!cancelled && result.ok) setUsage(result.data);
    };
    void load();
    const timer = setInterval(() => void load(), 600_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [tenantId]);
  if (!usage || !usage.warning || usage.quota === null) return null;
  return (
    <Banner tone={usage.exceeded ? "destructive" : "warning"} icon={Gauge} action={usage.exceeded ? <RemiZaloContact size="sm" /> : undefined}>
      {usage.exceeded
        ? `Đã dùng hết ${usage.quota} hội thoại của tháng này. Khách mới nhắn sẽ được chuyển sang nhân viên trong Hộp thư (bot vẫn trả lời khách đã nhắn trong tháng). Nhắn Zalo cho Remi để nâng gói.`
        : `Đã dùng ${usage.used}/${usage.quota} hội thoại của tháng này. Khi hết, khách mới sẽ được chuyển sang nhân viên thay vì bot trả lời.`}
    </Banner>
  );
}

/** Dải báo đầu trang. `action` (nút) nằm bên phải trên màn rộng, xuống dòng dưới chữ trên điện thoại (thẳng hàng với chữ). */
function Banner({ tone, icon: Icon, action, children }: { tone: "warning" | "destructive"; icon: typeof Gauge; action?: ReactNode; children: string }) {
  return (
    <div
      role="status"
      className={cn(
        "mb-6 flex flex-col gap-3 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center",
        tone === "destructive" ? "border-destructive/25 bg-destructive/5 text-destructive" : "border-warning/25 bg-warning/10 text-warning",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p className="text-pretty">{children}</p>
      </div>
      {action && <div className="flex shrink-0 pl-7 sm:pl-0">{action}</div>}
    </div>
  );
}
