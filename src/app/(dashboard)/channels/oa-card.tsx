"use client";

import Link from "next/link";
import { ArrowUpRight, CircleAlert, KeyRound, LoaderCircle, MessageCircleMore, MoreHorizontal, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { ChannelConnection } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { InkCard, inkChip, inkMenuButton, inkPrimaryButton, onInk } from "@/components/common/ink-card";
import { customerDays } from "@/lib/zalo-personal";
import { oaStatus } from "./channel-wall";

/**
 * Thẻ mực một Zalo OA: cùng khung với thẻ nick cá nhân. Việc chính: Kết nối lại khi kết nối hỏng, còn lại mở Hộp thư.
 * OA bị Zalo chặn gửi (chưa mua gói / chưa xác thực) vẫn "kết nối" — kết nối lại không giúp được, thẻ chỉ hướng dẫn.
 */
export function OaCard({
  connection: c,
  fallbackName,
  canEdit,
  canReconnect,
  connecting,
  onReconnect,
  onDisconnect,
}: {
  connection: ChannelConnection;
  /** Zalo chưa trả tên OA → dùng tên doanh nghiệp (OA là tài khoản của chính doanh nghiệp). */
  fallbackName?: string | null;
  canEdit: boolean;
  /** Hệ thống đã cấu hình Zalo App (kết nối lại được). */
  canReconnect: boolean;
  connecting: boolean;
  onReconnect: () => void;
  onDisconnect: () => void;
}) {
  const s = oaStatus(c);
  const name = c.name ?? fallbackName ?? "Zalo OA";
  const description =
    s.key === "blocked"
      ? `${s.errorLabel} Trong lúc chờ, tin khách vẫn vào Hộp thư và được chuyển cho nhân viên: trả lời khách trong ứng dụng Zalo OA. Cảnh báo tự mất khi gửi được tin.`
      : s.key === "running"
        ? `Bot đang trả lời khách nhắn vào OA. Kết nối lúc ${formatDateTime(c.createdAt)}; hệ thống tự gia hạn quyền truy cập.`
        : `${s.errorLabel ?? "Kết nối không còn hiệu lực."} Bot đã dừng trả lời ở OA này cho tới khi bạn kết nối lại.`;

  const primary =
    canEdit && s.key === "broken" && canReconnect ? (
      <Button variant="lime" size="lg" className={inkPrimaryButton} onClick={onReconnect} disabled={connecting}>
        {connecting ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <RefreshCw aria-hidden />}
        {connecting ? "Đang chuyển sang Zalo..." : "Kết nối lại"}
      </Button>
    ) : (
      <Button variant="lime" size="lg" className={inkPrimaryButton} asChild>
        <Link href="/inbox">
          Mở Hộp thư
          <ArrowUpRight aria-hidden />
        </Link>
      </Button>
    );

  return (
    <InkCard
      id={c.id}
      status={{ label: s.tabLabel, tone: s.tone }}
      tile={
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-zalo text-zalo-foreground" aria-hidden>
          <MessageCircleMore className="size-5" />
        </span>
      }
      kind="Zalo OA"
      verified={s.key === "running"}
      since={c.createdAt}
      title={name}
      days={customerDays(c.customersDaily)}
      actions={
        <>
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className={inkMenuButton} aria-label={`Thêm thao tác cho OA ${name}`}>
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem variant="destructive" className="min-h-10 cursor-pointer" onSelect={onDisconnect}>
                  <Unplug aria-hidden />
                  Ngắt kết nối
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {primary}
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className={cn("text-sm text-pretty", s.key === "running" ? "text-ink-muted" : "text-ink-foreground")}>
          {s.key !== "running" && <CircleAlert className={cn("mr-1.5 inline size-4 align-[-3px]", onInk.warning)} aria-hidden />}
          {description}
        </p>
        <ul className="flex flex-wrap gap-2" aria-label="Thông tin kết nối">
          <li className={cn(inkChip, "font-mono tabular-nums")}>ID {c.externalId}</li>
          <li className={inkChip}>
            <ShieldCheck className={cn("size-3.5", onInk.success)} aria-hidden />
            Kết nối chính thức
          </li>
          <li className={inkChip}>
            <KeyRound className="size-3.5" aria-hidden />
            Không hỏi mật khẩu
          </li>
        </ul>
      </div>
    </InkCard>
  );
}
