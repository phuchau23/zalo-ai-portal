"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ClipboardPaste, MessagesSquare, PhoneCall, Send, Smartphone } from "lucide-react";
import { useEntrance } from "@/components/common/glass";
import { StatCard } from "@/components/common/stat-card";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { stagger } from "@/lib/motion";
import { useApiData, useNow } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import {
  batchTitle,
  reachLine,
  replyRate,
  reportParts,
  reportTotals,
  telegramStatus,
  type BatchReport,
  type ReportPartKey,
} from "@/lib/zalo-outreach-report";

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

/** Ba nhóm luôn hiện trong chú thích mỗi đợt (kể cả 0); nhóm khác chỉ hiện khi có số. */
const mainParts: ReportPartKey[] = ["replied", "waiting", "toCall"];

/**
 * Tab "Báo cáo" của Zalo cá nhân (chủ dự án chốt 2026-12-12): trên là bento 3 ô không đều (ô chanh lớn "Đã trả lời" — kết quả
 * mong muốn; "Liên lạc được" trên số đã dán; ô đào "Cần gọi điện" kèm lối tới danh sách gọi). Dưới là danh sách các đợt, mỗi đợt
 * MỘT DÒNG: khi nào · nguồn · nick · tin Telegram | thanh phễu + chú thích | tỷ lệ trả lời | "Xem từng người" (mở tab Đang chăm sóc lọc
 * đúng đợt). Số luôn mới (khách trả lời muộn → tăng ngay); tin Telegram là bản chụp lúc tới hạn (Cài đặt → Thông báo).
 * `embedded`: nằm trong thẻ lớn của văn phòng — danh sách đợt không tự bọc khung (thẻ đã là khung).
 */
export function BatchReports({
  nicks,
  isOwner,
  onShowBatch,
  onAdd,
  embedded = false,
}: {
  nicks: { id: string; name: string }[];
  isOwner: boolean;
  onShowBatch: (batchId: string) => void;
  onAdd: () => void;
  embedded?: boolean;
}) {
  const now = useNow();
  const reports = useApiData(() => call(() => api.GET("/zalo-outreach/reports")));

  if (!reports.data && reports.problem) return <ErrorState problem={reports.problem} onRetry={reports.reload} />;
  if (!reports.data) {
    return (
      <div role="status" aria-label="Đang tải báo cáo đợt dán" className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="skeleton col-span-2 h-36 rounded-2xl @2xl:col-span-1" />
          <div className="skeleton h-36 rounded-2xl" />
          <div className="skeleton h-36 rounded-2xl" />
        </div>
        <div className="skeleton h-48 rounded-2xl" />
      </div>
    );
  }

  const { hours, telegramConnected, batches } = reports.data;
  const totals = reportTotals(batches);
  const rate = replyRate(totals);
  const nickName = (id: string) => nicks.find((n) => n.id === id)?.name ?? "Nick đã ngắt";

  // Telegram: một dòng nhỏ ở đầu danh sách đợt (đúng chỗ nói về "mỗi đợt").
  const telegram = (
    <p aria-label="Cách gửi báo cáo" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted-foreground">
      <Send className="size-3.5 shrink-0" aria-hidden />
      <span>
        Telegram nhận báo cáo <strong className="font-semibold text-foreground tabular-nums">{hours} giờ</strong> sau mỗi đợt
        {!telegramConnected && <span className="text-warning"> · chưa nối Telegram</span>}
      </span>
      {isOwner && (
        <Link href="/settings/notifications" className="ml-1 font-medium text-foreground underline underline-offset-4 hover:text-primary">
          {telegramConnected ? "Đổi số giờ" : "Nối Telegram"}
        </Link>
      )}
    </p>
  );

  if (batches.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {telegram}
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
      </div>
    );
  }

  return (
    <div className="@container flex flex-col gap-6">
      {/* Bento: ô chanh rộng nhất là kết quả mong muốn; ô đào chỉ khi có người cần gọi (việc của nhân viên). */}
      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <StatCard
          emphasis
          icon={MessagesSquare}
          label="Đã trả lời"
          value={totals.replied}
          hint={rate === null ? "Chưa liên lạc được ai" : `${rate}% số liên lạc được`}
          className="col-span-2 @2xl:col-span-1"
        />
        <StatCard
          icon={Send}
          tone="primary"
          label="Liên lạc được"
          value={totals.reached}
          format={(v) => `${Math.round(v).toLocaleString("vi-VN")}/${totals.total.toLocaleString("vi-VN")}`}
          hint={`số đã dán · ${totals.batches} đợt trong 30 ngày`}
        />
        <StatCard
          icon={PhoneCall}
          tone="warning"
          tint={totals.toCall > 0 ? "peach" : undefined}
          label="Cần gọi điện"
          value={totals.toCall}
          hint={
            totals.toCall > 0 ? (
              <Link href="/care#call-list" className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline">
                Mở danh sách gọi
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : (
              "Không ai cần gọi"
            )
          }
        />
      </div>

      <section aria-labelledby="zp-batches" className={cn("flex flex-col", !embedded && "surface rounded-2xl px-4 pt-4")}>
        <div className="flex flex-col gap-1.5 border-b pb-3 @2xl:flex-row @2xl:items-baseline @2xl:justify-between @2xl:gap-4">
          <h3 id="zp-batches" className="font-display text-[17px] font-semibold">
            Các đợt <span className="font-sans text-sm font-normal text-muted-foreground">· 30 ngày</span>
          </h3>
          {telegram}
        </div>
        <motion.ul variants={stagger} initial="hidden" animate="show" className="flex flex-col divide-y divide-border/70" aria-label="Các đợt dán">
          {batches.map((r) => (
            <BatchRow
              key={r.id}
              report={r}
              status={telegramStatus(r, telegramConnected, now)}
              nickNames={r.connectionIds.map(nickName)}
              onShow={() => onShowBatch(r.id)}
            />
          ))}
        </motion.ul>
      </section>
    </div>
  );
}

/**
 * Một đợt = một dòng. Khung rộng (≥ 48rem): 4 cột — đợt nào | thanh phễu trên chú thích | tỷ lệ | nút. Hẹp: 3 hàng — đợt nào + tỷ lệ,
 * thanh, chú thích + nút. Chú thích gọn "■ nhãn số"; giải thích từng nhóm khi rê chuột (và cho trình đọc màn hình).
 */
function BatchRow({ report: r, status, nickNames, onShow }: { report: BatchReport; status: string; nickNames: string[]; onShow: () => void }) {
  const entrance = useEntrance();
  const parts = reportParts(r);
  const visible = parts.filter((p) => p.value > 0);
  const legend = parts.filter((p) => p.value > 0 || mainParts.includes(p.key));
  const summary = parts.map((p) => `${p.label} ${p.value}`).join(", ");
  const rate = replyRate(r);
  return (
    <motion.li
      variants={entrance}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2.5 py-4 @3xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto_auto] @3xl:gap-y-2"
    >
      <div className="flex min-w-0 flex-col gap-1 @3xl:col-start-1 @3xl:row-span-2 @3xl:row-start-1">
        <h4 className="text-sm font-semibold tracking-tight text-pretty">{batchTitle(r)}</h4>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {nickNames.length > 0 && (
            <span className="flex min-w-0 items-center gap-1">
              <Smartphone className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{nickNames.join(", ")}</span>
            </span>
          )}
          <span className="flex items-center gap-1">
            <Send className="size-3.5 shrink-0" aria-hidden />
            {status}
          </span>
        </p>
      </div>

      <RateBlock rate={rate} report={r} className="@3xl:col-start-3 @3xl:row-span-2 @3xl:row-start-1" />

      <div
        role="img"
        aria-label={summary}
        className="col-span-2 flex h-2.5 w-full gap-0.5 self-end overflow-hidden rounded-full bg-muted @3xl:col-span-1 @3xl:col-start-2 @3xl:row-start-1"
      >
        {visible.map((p) => (
          <span key={p.key} className={cn("h-full min-w-1.5 first:rounded-l-full last:rounded-r-full", partColors[p.key])} style={{ flex: `${p.value} 1 0%` }} />
        ))}
      </div>
      <dl className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 self-start text-xs @3xl:col-start-2 @3xl:row-start-2">
        {legend.map((p) => (
          <div key={p.key} title={p.hint} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2 shrink-0 rounded-[3px]", partColors[p.key])} />
            <dt className="text-muted-foreground">
              {p.label}
              <span className="sr-only"> ({p.hint})</span>
            </dt>
            <dd className="font-semibold tabular-nums">{p.value}</dd>
          </div>
        ))}
      </dl>

      <Button variant="outline" className="h-11 justify-self-end rounded-full sm:h-8 @3xl:col-start-4 @3xl:row-span-2 @3xl:row-start-1" onClick={onShow}>
        Xem từng người
        <ArrowRight aria-hidden />
      </Button>
    </motion.li>
  );
}

/** Tỷ lệ trả lời của đợt (số lớn) + "trả lời · 1/1 liên lạc"; chưa liên lạc được ai → câu giải thích thay cho 0%. */
function RateBlock({ rate, report: r, className }: { rate: number | null; report: BatchReport; className?: string }) {
  if (rate === null) return <p className={cn("max-w-36 text-right text-xs text-muted-foreground", className)}>{reachLine(r)}</p>;
  return (
    <p className={cn("flex flex-col items-end", className)} title={reachLine(r)}>
      <span className="num-display text-[24px] leading-none">{rate}%</span>
      <span className="mt-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        trả lời · {r.reached ?? 0}/{r.total ?? 0} liên lạc
      </span>
    </p>
  );
}
