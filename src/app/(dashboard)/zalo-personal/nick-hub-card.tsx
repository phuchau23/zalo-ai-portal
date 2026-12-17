"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Activity, ArrowRight, Hourglass, Plus, RefreshCw, ScanQrCode, Wallet } from "lucide-react";
import { useEntrance } from "@/components/common/glass";
import { Button } from "@/components/ui/button";
import { formatUsdCost, formatVndCost } from "@/lib/ai-cost";
import { cn } from "@/lib/utils";
import { endedLine, funnel, latestActivity, todayUsage, type HubStatus, type OutreachSummary } from "@/lib/zalo-personal-hub";
import { ToCallBadge } from "./call-list-banner";
import { BookedBadge, FunnelBar, FunnelLegend, NickStatusPill, NickTile, UsageBars } from "./nick-visuals";

/** Việc sửa lỗi kết nối hiện trên thẻ (chủ doanh nghiệp). */
export type NickFix = { label: string; icon: "rescan" | "reconnect"; busy: boolean; onClick: () => void };

/**
 * Thẻ một nick trên tab Tổng quan — nhìn 3 giây là hiểu: nick nào, đang chạy không (viên trạng thái có nhịp đập), đang chăm sóc bao
 * nhiêu người (số lớn), tới bước nào (thanh phễu + chú thích có số), có ai đặt lịch, hôm nay đã dùng bao nhiêu, vừa làm gì.
 */
export function NickHubCard({
  id,
  name,
  status,
  summary,
  now,
  onAddNumbers,
  fix = null,
  aiCost = null,
}: {
  id: string;
  name: string;
  status: HubStatus;
  summary: OutreachSummary | undefined;
  now: number;
  onAddNumbers: () => void;
  /** Nick mất kết nối: nút việc cần làm thay cho "Thêm số". */
  fix?: NickFix | null;
  /** Chi phí AI tháng này (chỉ chủ doanh nghiệp; null = không hiện). */
  aiCost?: { costVnd: number; costUsd: number } | null;
}) {
  const entrance = useEntrance();
  const titleId = `nick-${id}`;
  const f = funnel(summary?.stateCounts);
  const ended = endedLine(f);
  const usage = summary ? todayUsage(summary.limits, summary.usage) : [];
  const latest = latestActivity(summary?.recent, now);
  const queued = summary?.queued ?? 0;
  const problem = status.action !== null || status.key === "paused";

  return (
    <motion.li variants={entrance} className="flex">
      <article
        aria-labelledby={titleId}
        className={cn("surface flex w-full min-w-0 flex-col gap-4 rounded-2xl p-4 sm:p-5", problem && "border-destructive/30")}
      >
        <header className="flex items-start gap-3">
          <NickTile name={name} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h3 id={titleId} className="truncate text-base leading-tight font-semibold">
              <Link
                href={`/zalo-personal/${id}`}
                className="rounded-sm underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {name}
              </Link>
            </h3>
            <NickStatusPill status={status} />
          </div>
        </header>

        {status.detail && (
          <p className={cn("-mt-1 text-xs text-pretty", status.tone === "destructive" ? "text-destructive" : "text-muted-foreground")}>{status.detail}</p>
        )}

        <section aria-label={`Phễu chăm sóc của nick ${name}`} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
            <p className="flex flex-col">
              <span className="text-xs font-medium text-muted-foreground">Đang chăm sóc</span>
              <span className="flex items-baseline gap-1.5">
                <span className="num-display text-[44px] leading-none">{f.caring}</span>
                <span className="text-sm text-muted-foreground">người</span>
              </span>
            </p>
            <BookedBadge count={summary?.booked ?? 0} />
            <ToCallBadge count={summary?.toCall} />
          </div>
          <FunnelBar funnel={f} />
          <FunnelLegend funnel={f} />
          {ended && <p className="text-xs text-muted-foreground">{ended}</p>}
        </section>

        {usage.length > 0 && (
          <section aria-label="Hôm nay" className="flex flex-col gap-2 border-t pt-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-muted-foreground">Hôm nay</span>
              {queued > 0 && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Hourglass className="size-3.5" aria-hidden />
                  <span className="font-semibold text-foreground tabular-nums">{queued}</span> người chờ lượt
                </span>
              )}
            </div>
            <UsageBars rows={usage} />
          </section>
        )}

        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Activity className="mt-px size-3.5 shrink-0" aria-hidden />
          {latest ? (
            <span className="min-w-0 text-pretty">
              {latest.prefix}: <span className="font-medium text-foreground">{latest.verb}</span> {latest.name} · {latest.ago}
            </span>
          ) : (
            <span>Chưa có hoạt động chăm sóc nào.</span>
          )}
        </p>

        {aiCost && (
          <p className="-mt-2 flex items-center gap-1.5 text-xs text-muted-foreground" title={`≈ ${formatUsdCost(aiCost.costUsd)}`}>
            <Wallet className="size-3.5 shrink-0" aria-hidden />
            AI tháng này: <span className="font-semibold text-foreground tabular-nums">{formatVndCost(aiCost.costVnd, aiCost.costUsd)}</span>
            <span className="sr-only">, khoảng {formatUsdCost(aiCost.costUsd)}</span>
          </p>
        )}

        <footer className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          {fix ? (
            <Button className="h-11 flex-1 sm:h-9 sm:flex-none" onClick={fix.onClick} disabled={fix.busy}>
              {fix.icon === "rescan" ? (
                <ScanQrCode aria-hidden />
              ) : (
                <RefreshCw className={cn(fix.busy && "animate-spin motion-reduce:animate-none")} aria-hidden />
              )}
              {fix.label}
            </Button>
          ) : (
            <Button variant="outline" className="h-11 flex-1 sm:h-9 sm:flex-none" onClick={onAddNumbers}>
              <Plus aria-hidden />
              Thêm số cho nick này
            </Button>
          )}
          <Button variant="ghost" className="h-11 sm:h-9" asChild>
            <Link href={`/zalo-personal/${id}`} aria-label={`Chi tiết nick ${name}`}>
              Chi tiết
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </footer>
      </article>
    </motion.li>
  );
}
