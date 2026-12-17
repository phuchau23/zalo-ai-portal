"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ClipboardPaste, Send, Smartphone } from "lucide-react";
import { useEntrance } from "@/components/common/glass";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { stagger } from "@/lib/motion";
import { useApiData, useNow } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { batchTitle, reachLine, reportParts, reportTotals, telegramStatus, type BatchReport, type ReportPartKey } from "@/lib/zalo-outreach-report";

/**
 * Màu từng ô: cùng thang mực của phễu nick (càng đậm càng gần khách), "Đã trả lời" là chanh — kết quả mong muốn; "Cần gọi điện" cam vì
 * là việc nhân viên phải làm. Luôn đi cùng chú thích có số (màu không phải tín hiệu duy nhất).
 */
const partColors: Record<ReportPartKey, string> = {
  replied: "bg-lime ring-1 ring-inset ring-lime-foreground/15",
  waiting: "bg-foreground/70",
  toCall: "bg-warning/80",
  notYet: "bg-foreground/15",
  declined: "bg-destructive/55",
  other: "bg-foreground/35",
};

/**
 * Tab "Báo cáo" của Zalo cá nhân (chủ dự án chốt 2026-12-12): mỗi đợt dán SĐT một thẻ — bao nhiêu số liên lạc được, bao nhiêu khách
 * trả lời (khách tiềm năng), bao nhiêu cần gọi điện, còn bao nhiêu chưa tới lượt. Số luôn mới (khách trả lời muộn → tăng ngay); tin
 * Telegram là bản chụp lúc tới hạn (Cài đặt → Thông báo). "Xem từng người" mở tab Đang chăm sóc lọc đúng đợt đó.
 */
export function BatchReports({
  nicks,
  isOwner,
  onShowBatch,
  onAdd,
}: {
  nicks: { id: string; name: string }[];
  isOwner: boolean;
  onShowBatch: (batchId: string) => void;
  onAdd: () => void;
}) {
  const now = useNow();
  const reports = useApiData(() => call(() => api.GET("/zalo-outreach/reports")));

  if (!reports.data && reports.problem) return <ErrorState problem={reports.problem} onRetry={reports.reload} />;
  if (!reports.data) {
    return (
      <div role="status" aria-label="Đang tải báo cáo đợt dán" className="flex flex-col gap-4">
        <div className="skeleton h-16 rounded-2xl" />
        <div className="skeleton h-56 rounded-2xl" />
        <div className="skeleton h-56 rounded-2xl" />
      </div>
    );
  }

  const { hours, telegramConnected, batches } = reports.data;
  const totals = reportTotals(batches);
  const nickName = (id: string) => nicks.find((n) => n.id === id)?.name ?? "Nick đã ngắt";

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Cách gửi báo cáo" className="surface flex flex-col gap-2 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="flex items-start gap-2.5 text-sm text-pretty text-muted-foreground">
          <Send className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
          <span>
            Dán số xong <strong className="text-foreground tabular-nums">{hours} giờ</strong>, nhóm Telegram nhận báo cáo của đợt đó. Khách trả lời muộn bot vẫn tư vấn
            bình thường, số ở đây luôn mới.
            {!telegramConnected && <span className="text-warning"> Chưa nối nhóm Telegram nên báo cáo chỉ xem ở đây.</span>}
          </span>
        </p>
        {isOwner && (
          <Link href="/settings/notifications" className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline">
            {telegramConnected ? "Đổi số giờ" : "Nối Telegram, đổi số giờ"}
          </Link>
        )}
      </section>

      {batches.length === 0 ? (
        <EmptyState
          icon={ClipboardPaste}
          title="Chưa có đợt dán nào trong 30 ngày"
          description={`Dán danh sách số điện thoại; ${hours} giờ sau sẽ có báo cáo đầu tiên.`}
        >
          <Button className="h-11 sm:h-9" onClick={onAdd}>
            <ClipboardPaste aria-hidden />
            Dán danh sách SĐT
          </Button>
        </EmptyState>
      ) : (
        <>
          <dl className="surface grid grid-cols-2 gap-y-3 rounded-2xl py-3 sm:grid-cols-4 sm:divide-x">
            <Total label="Số đã dán" value={totals.total} note={`${totals.batches} đợt, 30 ngày`} />
            <Total label="Liên lạc được" value={totals.reached} note={totals.total > 0 ? `${Math.round((totals.reached * 100) / totals.total)}% số đã dán` : "—"} />
            <Total
              label="Đã trả lời"
              value={totals.replied}
              note={totals.reached > 0 ? `Tỷ lệ trả lời ${Math.round((totals.replied * 100) / totals.reached)}%` : "Chưa liên lạc được ai"}
              strong
            />
            <Total label="Cần gọi điện" value={totals.toCall} note="Không có Zalo hoặc im lặng" />
          </dl>

          <motion.ul variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-4" aria-label="Các đợt dán">
            {batches.map((r) => (
              <BatchCard
                key={r.id}
                report={r}
                status={telegramStatus(r, telegramConnected, now)}
                nickNames={r.connectionIds.map(nickName)}
                onShow={() => onShowBatch(r.id)}
              />
            ))}
          </motion.ul>
        </>
      )}
    </div>
  );
}

function Total({ label, value, note, strong = false }: { label: string; value: number; note: string; strong?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="flex flex-col gap-0.5">
        <span className={cn("num-display text-[26px] leading-none", strong && "text-foreground")}>{value}</span>
        <span className="text-xs text-pretty text-muted-foreground">{note}</span>
      </dd>
    </div>
  );
}

function BatchCard({ report: r, status, nickNames, onShow }: { report: BatchReport; status: string; nickNames: string[]; onShow: () => void }) {
  const entrance = useEntrance();
  const parts = reportParts(r);
  const visible = parts.filter((p) => p.value > 0);
  const summary = parts.map((p) => `${p.label} ${p.value}`).join(", ");
  return (
    <motion.li variants={entrance} className="surface flex flex-col gap-3.5 rounded-2xl p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-sm font-semibold tracking-tight text-pretty">{batchTitle(r)}</h3>
          {nickNames.length > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Smartphone className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{nickNames.join(", ")}</span>
            </p>
          )}
        </div>
        <p className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          <Send className="size-3.5 shrink-0" aria-hidden />
          {status}
        </p>
      </div>

      <div role="img" aria-label={summary} className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
        {visible.map((p) => (
          <span key={p.key} className={cn("h-full min-w-1.5 first:rounded-l-full last:rounded-r-full", partColors[p.key])} style={{ flex: `${p.value} 1 0%` }} />
        ))}
      </div>

      <dl className="grid grid-cols-1 gap-x-5 gap-y-2.5 min-[420px]:grid-cols-2 lg:grid-cols-3">
        {parts.map((p) => (
          <div key={p.key} className="flex min-w-0 items-start gap-2.5">
            <span aria-hidden className={cn("mt-1 size-2.5 shrink-0 rounded-[3px]", partColors[p.key])} />
            <div className="flex min-w-0 flex-1 flex-col">
              <dt className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0">{p.label}</span>
                <span className="font-semibold tabular-nums">{p.value}</span>
              </dt>
              <dd className="text-xs text-pretty text-muted-foreground">{p.hint}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{reachLine(r)}</p>
        <Button variant="outline" className="h-11 sm:h-8" onClick={onShow}>
          Xem từng người
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </motion.li>
  );
}
