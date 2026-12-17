import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "./animated-number";
import type { Tone } from "./icon-tile";

/**
 * Ô số liệu GỌN cho trang làm việc hằng ngày (Lịch hẹn, Bán hàng, Kênh): nhãn nhỏ, số to, gợi ý — KHÔNG có ô biểu tượng nền màu
 * (chủ dự án 2026-11-17: kiểu biểu tượng nền pastel trông "AI", bỏ đi). Màu chỉ dùng khi con số cần chú ý (`highlight`) hoặc một
 * chấm trạng thái (`dot`, ví dụ đang có khách). Đặt trong một <dl> (ô là cặp dt/dd). Trang phân tích dùng `StatCard`.
 * `bare`: không vẽ khung — dùng trong dải số liệu chung một khung (`MetricStrip`).
 */
export function MetricTile({
  tone = "primary",
  label,
  value,
  format,
  hint,
  highlight = false,
  dot = false,
  bare = false,
  className,
}: {
  /** Giữ để không phải sửa nơi gọi cũ; không còn vẽ. */
  icon?: LucideIcon;
  tone?: Tone;
  label: string;
  value: number;
  format?: (n: number) => string;
  hint?: string;
  /** Tô màu con số theo `tone` (ví dụ còn nợ → cam) khi cần người xem chú ý. */
  highlight?: boolean;
  /** Chấm nhỏ trước nhãn theo `tone` — trạng thái đang diễn ra (có khách ở tiệm, nick đang chạy). */
  dot?: boolean;
  bare?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", bare ? "bg-card px-4 py-3.5" : "surface rounded-2xl px-4 py-3.5", className)}>
      <dt className="flex items-center gap-1.5 truncate text-xs font-medium text-muted-foreground">
        {dot && <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", dotTone[tone] ?? "bg-foreground/50")} />}
        {label}
      </dt>
      <dd
        className={cn(
          "truncate text-2xl leading-tight font-bold tracking-tight tabular-nums",
          highlight && tone === "warning" && "text-warning",
          highlight && tone === "destructive" && "text-destructive",
          highlight && tone === "success" && "text-success",
        )}
      >
        <AnimatedNumber value={value} format={format} />
      </dd>
      {hint && <dd className="hidden truncate text-[11px] text-muted-foreground sm:block">{hint}</dd>}
    </div>
  );
}

const dotTone: Partial<Record<Tone, string>> = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  ai: "bg-ai",
  muted: "bg-muted-foreground",
};

/** Dải số liệu: nhiều `MetricTile bare` chung một khung, ngăn bằng đường kẻ mảnh (2 cột trên điện thoại, đủ cột trên máy tính). */
export function MetricStrip({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <dl aria-label={label} className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border lg:grid-cols-4", className)}>
      {children}
    </dl>
  );
}
