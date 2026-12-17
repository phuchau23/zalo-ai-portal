import Link from "next/link";
import { ArrowRight, PhoneCall } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconTile } from "@/components/common/icon-tile";

/**
 * Dải báo "N số cần gọi điện" (chủ dự án chốt 2026-11-27): người bot đã nhắn qua nick mà 24 giờ chưa trả lời, khách từng tư vấn rồi im,
 * hoặc số không có Zalo. Bấm → trang Cần chăm sóc, cuộn tới khu Cần gọi điện. Không ai cần gọi thì không hiện.
 */
export function CallListBanner({ count, warm, className }: { count: number | undefined; warm?: number; className?: string }) {
  if (!count) return null;
  return (
    <Link
      href="/care#call-list"
      className={cn(
        "group flex min-h-14 items-center gap-3 rounded-2xl border border-warning/30 bg-warning/[0.06] px-4 py-3 transition-colors hover:bg-warning/10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        className,
      )}
    >
      <IconTile icon={PhoneCall} tone="warning" size="md" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold">
          <span className="tabular-nums">{count}</span> số cần gọi điện
        </span>
        <span className="text-xs text-pretty text-muted-foreground">
          {warm
            ? `${warm} khách từng tư vấn rồi im — nên gọi trước. Bot đã thôi nhắn những người này.`
            : "Bot đã nhắn nhưng khách chưa trả lời sau 24 giờ, hoặc số không có Zalo. Bot đã thôi nhắn những người này."}
        </span>
      </span>
      <span className="hidden shrink-0 items-center gap-1 text-sm font-medium sm:flex">
        Mở danh sách gọi
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground sm:hidden" aria-hidden />
    </Link>
  );
}

/** Viên nhỏ "N cần gọi" trên thẻ nick / trang nick (cạnh “có lịch hẹn”), bấm → danh sách gọi. */
export function ToCallBadge({ count }: { count: number | undefined }) {
  if (!count) return null;
  return (
    <Link
      href="/care#call-list"
      className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-warning/25 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <PhoneCall className="size-3.5 text-warning" aria-hidden />
      <span className="tabular-nums">{count}</span> cần gọi
    </Link>
  );
}
