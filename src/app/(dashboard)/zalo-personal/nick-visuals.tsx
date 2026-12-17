"use client";

import {
  Ban,
  CalendarCheck,
  CircleStop,
  CircleX,
  Hourglass,
  LoaderCircle,
  MessageCircleMore,
  MessagesSquare,
  PhoneCall,
  PhoneMissed,
  TimerOff,
  UserCheck,
  UserPlus,
  Archive,
  BadgeCheck,
  Snowflake,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { OutreachState } from "@/lib/zalo-outreach";
import { nickInitials } from "@/lib/zalo-personal";
import type { AllocationRow, Funnel, FunnelKey, HubStatus, TodayRow } from "@/lib/zalo-personal-hub";

/** Biểu tượng từng trạng thái chăm sóc — dùng chung cho bảng "Đang chăm sóc", dòng hoạt động, bộ lọc. */
export const stateIcons: Record<OutreachState, LucideIcon> = {
  queued: Hourglass,
  nozalo: PhoneCall,
  invited: UserPlus,
  friend: UserCheck,
  messaged: MessageCircleMore,
  replied: MessagesSquare,
  declined: Ban,
  expired: TimerOff,
  noreply: PhoneMissed,
  stopped: CircleStop,
  failed: CircleX,
  converted: BadgeCheck,
  cold: Snowflake,
  archived: Archive,
};

/**
 * Màu 4 bước phễu: thang mực đậm dần (càng sang phải càng gần khách) và bước cuối "Đã trả lời" là chanh — kết quả mong muốn.
 * Luôn đi cùng chú thích có số (màu không phải tín hiệu duy nhất).
 */
const funnelColors: Record<FunnelKey, string> = {
  queued: "bg-foreground/15",
  reached: "bg-foreground/40",
  messaged: "bg-foreground/75",
  replied: "bg-lime ring-1 ring-inset ring-lime-foreground/15",
};

/** Thanh phễu xếp chồng: bề ngang mỗi đoạn theo số người (đoạn > 0 tối thiểu 6px để vẫn thấy). Rỗng → rãnh xám. */
export function FunnelBar({ funnel, size = "md", className }: { funnel: Funnel; size?: "md" | "lg"; className?: string }) {
  const visible = funnel.segments.filter((s) => s.value > 0);
  return (
    <div
      role="img"
      aria-label={funnel.summary}
      className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-muted", size === "lg" ? "h-4" : "h-3", className)}
    >
      {visible.map((s) => (
        <span key={s.key} className={cn("h-full min-w-1.5 first:rounded-l-full last:rounded-r-full", funnelColors[s.key])} style={{ flex: `${s.value} 1 0%` }} />
      ))}
    </div>
  );
}

/** Chú thích phễu: ô màu + tên bước + số người. `columns` = 2 (thẻ) hoặc 4 (trang chi tiết, số to). */
export function FunnelLegend({ funnel, columns = 2 }: { funnel: Funnel; columns?: 2 | 4 }) {
  if (columns === 4) {
    return (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
        {funnel.segments.map((s) => (
          <div key={s.key} className="flex min-w-0 flex-col gap-1">
            <dt className="flex items-center gap-2 text-xs text-muted-foreground">
              <span aria-hidden className={cn("size-2.5 shrink-0 rounded-[3px]", funnelColors[s.key])} />
              <span className="truncate">{s.label}</span>
            </dt>
            <dd className="num-display text-[28px] leading-none">{s.value}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px] sm:gap-x-4 sm:text-sm">
      {funnel.segments.map((s) => (
        <div key={s.key} className="flex min-w-0 items-center gap-2">
          <dt className="flex min-w-0 flex-1 items-center gap-2 leading-tight text-muted-foreground">
            <span aria-hidden className={cn("size-2.5 shrink-0 rounded-[3px]", funnelColors[s.key])} />
            <span className="min-w-0">{s.label}</span>
          </dt>
          <dd className="font-semibold tabular-nums">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const pillTone: Record<HubStatus["tone"], string> = {
  success: "border-success/25 bg-success/10 text-success",
  warning: "border-warning/25 bg-warning/10 text-warning",
  destructive: "border-destructive/25 bg-destructive/10 text-destructive",
  muted: "border-border bg-muted/60 text-muted-foreground",
};

const dotTone: Record<HubStatus["tone"], string> = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  muted: "bg-muted-foreground/60",
};

/** Viên trạng thái nick: chấm màu (nhịp đập khi đang gửi) + chữ. Màu luôn đi cùng chữ. */
export function NickStatusPill({ status, className }: { status: HubStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 w-fit max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs leading-tight font-semibold",
        pillTone[status.tone],
        className,
      )}
    >
      {status.busy ? (
        <LoaderCircle className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
      ) : (
        <span aria-hidden className="relative flex size-2 shrink-0">
          {status.live && <span className={cn("absolute inset-0 animate-ping-soft rounded-full motion-reduce:hidden", dotTone[status.tone])} />}
          <span className={cn("relative size-2 rounded-full", dotTone[status.tone])} />
        </span>
      )}
      <span className="sr-only">Trạng thái: </span>
      {status.label}
    </span>
  );
}

/** Ô nhận diện nick: nền chanh + chữ viết tắt (giống thẻ mực). */
export function NickTile({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center bg-lime font-display font-bold text-lime-foreground",
        size === "sm" && "size-8 rounded-[10px] text-xs",
        size === "md" && "size-11 rounded-[14px] text-base",
        size === "lg" && "size-14 rounded-[18px] text-lg",
      )}
    >
      {nickInitials(name)}
    </span>
  );
}

/** Viên "có lịch hẹn" (người nick đã liên hệ mà đang có lịch sắp tới). */
export function BookedBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-tint-sage px-2.5 py-0.5 text-xs font-semibold text-foreground">
      <CalendarCheck className="size-3.5" aria-hidden />
      <span className="tabular-nums">{count}</span> có lịch hẹn
    </span>
  );
}

/** Thanh nhỏ "đã dùng / được phép" hôm nay. Đầy → cam. */
type UsageRowLike = Pick<TodayRow, "label" | "used" | "limit" | "percent" | "full"> & { key: string };

export function UsageBars({ rows, labelWidth = "w-20" }: { rows: UsageRowLike[]; labelWidth?: string }) {
  return (
    <dl className="flex flex-col gap-2">
      {rows.map((r) => (
        <div key={r.key} className="flex items-center gap-3 text-sm">
          <dt className={cn("shrink-0 text-muted-foreground", labelWidth)}>{r.label}</dt>
          <dd className="flex min-w-0 flex-1 items-center gap-3">
            <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span className={cn("block h-full rounded-full", r.full ? "bg-warning" : "bg-foreground/75")} style={{ width: `${r.percent}%` }} />
            </span>
            <span className="shrink-0 tabular-nums">
              <span className={cn("font-semibold", r.full && "text-warning")}>{r.used}</span>
              <span className="text-muted-foreground">/{r.limit}</span>
              <span className="sr-only"> hôm nay, đã dùng trên số được phép</span>
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Thanh chia số theo nick ("Nick Lan · 60 người · xong khoảng 3 ngày"). */
export function AllocationBars({ rows, className }: { rows: AllocationRow[]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {rows.map((r) => (
        <li key={r.connectionId} className="flex items-center gap-3">
          <NickTile name={r.name} size="sm" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{r.name}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                <span className="font-semibold text-foreground">{r.assigned}</span> người
              </span>
            </div>
            <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span className="block h-full rounded-full bg-foreground/80" style={{ width: `${r.percent}%` }} />
            </span>
            <span className="text-xs text-muted-foreground">{r.eta}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
