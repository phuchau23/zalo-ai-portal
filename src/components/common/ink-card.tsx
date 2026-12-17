"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { BadgeCheck, LoaderCircle } from "lucide-react";
import { formatVnDayMonth } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useEntrance, useGlass } from "./glass";
import type { CustomerDays } from "@/lib/zalo-personal";

/** Viên nhỏ trên nền mực (chế độ an toàn, ID OA...). */
export const inkChip = "inline-flex min-h-7 items-center gap-1.5 rounded-full bg-ink-foreground/10 px-2.5 py-1 text-xs text-ink-foreground/90";

/** Màu biểu tượng trên nền mực (màu trạng thái bản sáng quá tối trên nền mực → thành công dùng chanh). */
export const onInk: Record<string, string> = {
  success: "text-lime",
  warning: "text-warning",
  destructive: "text-destructive",
  primary: "text-ink-foreground",
  ai: "text-ink-foreground",
  muted: "text-ink-muted",
};

/** Lớp cho nút ⋯ (menu thao tác phụ) trên nền mực. */
export const inkMenuButton =
  "size-11 text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground focus-visible:ring-ink-foreground/40 aria-expanded:bg-ink-foreground/10 aria-expanded:text-ink-foreground";

/** Lớp cho nút chính (chanh) ở đáy thẻ: điện thoại dãn đủ ngang. */
export const inkPrimaryButton = "h-11 flex-1 px-5 sm:flex-none";

export type InkStatus = { label: string; tone: "success" | "warning" | "muted"; busy?: boolean };

/**
 * Thẻ mực một tài khoản Zalo (design.md § Thẻ mực): tai trạng thái ở góc, hàng nhận diện (ô màu + loại kênh + ngày kết nối),
 * tên lớn, thân thẻ (tùy loại), đáy thẻ = số khách đã chăm hôm nay + cột 7 ngày + thao tác. Dùng chung cho OA và nick cá nhân.
 */
export function InkCard({
  id,
  status,
  tile,
  kind,
  verified,
  since,
  title,
  days,
  actions,
  children,
}: {
  id: string;
  status: InkStatus;
  /** Ô nhận diện 44px (chữ viết tắt, biểu tượng OA...). */
  tile: ReactNode;
  /** Loại kênh: "Zalo OA", "Zalo cá nhân". */
  kind: string;
  verified: boolean;
  since: string;
  title: string;
  days: CustomerDays;
  actions: ReactNode;
  children: ReactNode;
}) {
  const titleId = `channel-${id}`;
  const live = status.tone === "success";
  const glass = useGlass();
  const entrance = useEntrance();
  return (
    // Kính: thẻ thành kính khói (glass-ink); nền sau thẻ là cảnh nhiều màu nên không giả được "tai" cắt bằng một màu nền → tai trong suốt,
    // viên trạng thái nằm gọn ở góc thẻ.
    <motion.li variants={entrance} className={cn("flex", glass ? "[--notch-bg:transparent]" : "[--notch-bg:var(--canvas)]")}>
      <article aria-labelledby={titleId} className={cn("relative flex w-full flex-col overflow-hidden rounded-[26px] text-ink-foreground", glass ? "glass-ink" : "bg-ink")}>
        {/* Tai trạng thái: ô cắt cùng màu nền vùng chứa, hai góc lồi nối vào thẻ. */}
        <div className="absolute top-0 right-0 z-10 rounded-bl-[22px] bg-(--notch-bg) pb-2 pl-2">
          <span aria-hidden className="notch-corner absolute top-0 -left-5 size-5" />
          <span aria-hidden className="notch-corner absolute right-0 -bottom-5 size-5" />
          <span className={cn("flex h-9 items-center gap-2 rounded-full px-3.5 text-[11px] font-semibold tracking-[0.08em] whitespace-nowrap uppercase", glass ? "bg-ink-foreground/10" : "bg-ink")}>
            {status.busy ? (
              <LoaderCircle className="size-3.5 animate-spin text-ink-muted motion-reduce:animate-none" aria-hidden />
            ) : (
              <span aria-hidden className="relative flex size-2">
                {live && <span className="absolute inset-0 animate-ping-soft rounded-full bg-lime motion-reduce:hidden" />}
                <span className={cn("relative size-2 rounded-full", live ? "bg-lime" : status.tone === "warning" ? "bg-warning" : "bg-ink-muted")} />
              </span>
            )}
            <span className="sr-only">Trạng thái: </span>
            {status.label}
          </span>
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          {/* Chừa chỗ cho tai trạng thái ở góc phải. */}
          <div className="flex min-h-11 items-center gap-3 pr-32 sm:pr-40">
            {tile}
            <span className="flex flex-col whitespace-nowrap">
              <span className="flex items-center gap-1 text-sm font-medium">
                {kind}
                {verified && <BadgeCheck className="size-4 text-lime" aria-label="đang chạy" />}
              </span>
              <span className="text-xs text-ink-muted">Từ {formatVnDayMonth(since)}</span>
            </span>
          </div>

          <h3 id={titleId} className="font-display text-[26px] leading-tight font-semibold tracking-tight break-words sm:text-[28px]">
            {title}
          </h3>

          {children}
        </div>

        <div className={cn("mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4 sm:px-6", glass ? "bg-ink-foreground/[0.06]" : "bg-ink-raised")}>
          <CustomersToday days={days} />
          <div className="flex w-full items-center gap-2 sm:w-auto">{actions}</div>
        </div>
      </article>
    </motion.li>
  );
}

/** Số khách đã chăm hôm nay (số lớn) + 7 cột nhỏ, cột hôm nay màu chanh. */
function CustomersToday({ days }: { days: CustomerDays }) {
  return (
    <div className="flex items-end gap-4">
      <p className="flex items-end gap-2">
        <span className="num-display text-[44px]">{days.today}</span>
        <span className="pb-0.5 text-sm leading-tight text-ink-muted">
          khách
          <br />
          hôm nay
        </span>
      </p>
      <div className="flex h-10 items-end gap-1 pb-1" aria-hidden>
        {days.bars.map((b, i) => (
          <span key={i} title={`${b.label}: ${b.value} khách`} className="relative h-full w-2 overflow-hidden rounded-full bg-ink-foreground/10">
            <span
              className={cn("absolute inset-x-0 bottom-0 rounded-full", b.isToday ? "bg-lime" : "bg-ink-foreground/45")}
              style={{ height: `${b.percent}%` }}
            />
          </span>
        ))}
      </div>
      <span className="sr-only">{days.summary}</span>
    </div>
  );
}
