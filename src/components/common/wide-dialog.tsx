"use client";

import type { ComponentProps, ReactNode } from "react";
import { DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Khung hộp thoại NGANG cho biểu mẫu dài (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu, chia bố cục ngang theo màn hình).
 * - Máy tính: rộng theo màn hình (tối đa theo `size`), đầu + chân đứng yên, chỉ phần thân cuộn khi thật sự thiếu chỗ; người dùng
 *   chia nội dung thân thành cột bằng lưới (`grid lg:grid-cols-3`...).
 * - Điện thoại: sheet trượt từ dưới lên, có thanh kéo, nút hành động luôn ở đáy (giống hộp phân quyền).
 * Dùng: <Dialog><WideDialogContent size="xl"><WideDialogHeader …/><form className="contents"><WideDialogBody>…</WideDialogBody>
 * <WideDialogFooter>…</WideDialogFooter></form></WideDialogContent></Dialog>
 */
const sizes = {
  md: "sm:max-w-[min(48rem,calc(100vw-3rem))]",
  lg: "sm:max-w-[min(60rem,calc(100vw-3rem))]",
  xl: "sm:max-w-[min(72rem,calc(100vw-3rem))]",
  full: "sm:max-w-[min(84rem,calc(100vw-3rem))]",
} as const;

export type WideDialogSize = keyof typeof sizes;

export function WideDialogContent({
  size = "xl",
  glass = false,
  className,
  children,
  ...props
}: ComponentProps<typeof DialogContent> & {
  size?: WideDialogSize;
  /** Liquid Glass (2026-12-01): hộp kính trong mờ, nền trong có ánh màu nhẹ; dùng kèm `glass-sheet` cho các tấm bên trong (design.md § Kính). */
  glass?: boolean;
}) {
  return (
    <DialogContent
      data-glass={glass || undefined}
      overlayClassName={glass ? "bg-foreground/15 supports-backdrop-filter:backdrop-blur-md" : undefined}
      className={cn(
        "group/dialog flex flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100svh-3rem)]",
        sizes[size],
        glass && "glass-dialog sm:rounded-[1.75rem]",
        "max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[92dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none",
        "max-sm:data-open:slide-in-from-bottom-8 max-sm:data-open:zoom-in-100 max-sm:data-closed:slide-out-to-bottom-8 max-sm:data-closed:zoom-out-100",
        className,
      )}
      {...props}
    >
      <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden />
      {children}
    </DialogContent>
  );
}

/** Đầu hộp: tiêu đề + mô tả bên trái, phần phụ (ô chọn chi nhánh, tóm tắt...) bên phải trên máy tính. */
export function WideDialogHeader({ children, aside, className }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-3 border-b px-5 pt-4 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:pt-5 sm:pr-12",
        "group-data-[glass]/dialog:border-foreground/[0.07]",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1.5">{children}</div>
      {aside && <div className="flex w-full shrink-0 flex-col gap-1.5 sm:w-auto sm:max-w-sm">{aside}</div>}
    </div>
  );
}

/** Thân hộp: tự cuộn khi thiếu chỗ (chủ yếu điện thoại). Chia cột bằng `className`, ví dụ "grid gap-6 lg:grid-cols-3". */
export function WideDialogBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-0 flex-1 overflow-y-auto px-5 py-4", className)}>{children}</div>;
}

/** Chân hộp đứng yên: ghi chú/tóm tắt bên trái (tùy chọn), nút bên phải; điện thoại nút chia đều bề ngang. */
export function WideDialogFooter({ children, note, className }: { children: ReactNode; note?: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-2 border-t bg-muted/30 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:gap-4",
        "group-data-[glass]/dialog:border-foreground/[0.07] group-data-[glass]/dialog:bg-transparent",
        className,
      )}
    >
      <div className="min-w-0 text-xs text-pretty text-muted-foreground">{note}</div>
      {/* Nhiều nút (vd hộp chi tiết lịch hẹn có 6 nút) thì xuống dòng thay vì tràn ngang. */}
      <div className="flex flex-wrap justify-end gap-2 max-sm:[&>*]:flex-1 sm:min-w-0">{children}</div>
    </div>
  );
}

/** Tiêu đề nhỏ cho từng cột trong thân hộp. */
export function WideDialogSection({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4", className)}>
      {title && <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{title}</h3>}
      {children}
    </section>
  );
}
