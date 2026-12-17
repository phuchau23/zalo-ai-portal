"use client";

import { useState } from "react";
import { Wallet } from "lucide-react";
import { CostFootnote, CostPeriodPills } from "@/components/common/ai-cost";
import { ErrorState } from "@/components/common/states";
import { ColumnChart } from "@/components/charts/column-chart";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import {
  costChartTop,
  costColumns,
  costOf,
  costPeriodRange,
  dailyCostSeries,
  formatUsdCost,
  formatVndCost,
  unitCosts,
  type CostPeriod,
  type NickCost,
} from "@/lib/ai-cost";
import { rangeLabel } from "@/lib/reports";
import { useApiQuery } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";

const zero = (connectionId: string): NickCost => ({
  connectionId,
  name: null,
  channel: "zalopersonal",
  costUsd: 0,
  costVnd: 0,
  chatCalls: 0,
  embedCalls: 0,
  inputTokens: 0,
  outputTokens: 0,
  contactsReached: 0,
  contactsReplied: 0,
  appointments: 0,
  days: [],
});

/**
 * "Chi phí AI" của một nick (chỉ chủ doanh nghiệp — BE trả 403 cho nhân viên, trang không gọi): tiền VND trong kỳ (giá bán USD của
 * Vietcombank từng ngày), tiền trên mỗi người đã nhắn / khách trả lời / lịch hẹn, cột chi phí theo ngày (rê / chạm / phím mũi tên để
 * xem ngày, USD và tỷ giá ngày đó), chú thích tỷ giá. Mọi phép tính dùng số chưa làm tròn từ BE; chỉ làm tròn khi hiển thị.
 */
export function NickCostCard({ connectionId }: { connectionId: string }) {
  const [period, setPeriod] = useState<CostPeriod>("month");
  const range = costPeriodRange(period);
  const { data, problem, loading, stale, reload } = useApiQuery(
    () => call(() => api.GET("/channels/costs", { params: { query: { from: range.from, to: range.to } } })),
    `${connectionId}|${range.from}|${range.to}`,
  );
  const n = data ? (costOf(data, connectionId) ?? zero(connectionId)) : null;
  const shownRange = data ? { from: data.from, to: data.to } : range;
  const columns = n ? costColumns(dailyCostSeries(shownRange, n.days)) : [];
  const top = costChartTop(columns.map((c) => c.value));
  const total = n ? formatVndCost(n.costVnd, n.costUsd) : "";

  return (
    <section aria-labelledby="nick-cost-title" aria-busy={loading || stale} className="surface flex min-w-0 flex-col gap-5 rounded-2xl p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="nick-cost-title" className="flex items-center gap-2 text-sm font-semibold">
          <Wallet className="size-4 text-muted-foreground" aria-hidden />
          Chi phí AI
        </h2>
        <CostPeriodPills value={period} onChange={setPeriod} className="w-full sm:w-80" />
      </div>

      {problem && !data && <ErrorState problem={problem} onRetry={reload} />}
      {loading && !data && !problem && <div role="status" aria-label="Đang tải chi phí AI" className="skeleton h-56 rounded-xl" />}

      {n && data && (
        <div className={cn("grid gap-6 transition-opacity lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]", stale && "opacity-60")}>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-xs text-muted-foreground tabular-nums">{rangeLabel(shownRange)}</p>
              <p className="num-display text-[44px] leading-none" aria-label={`Chi phí AI: ${total}, khoảng ${formatUsdCost(n.costUsd)}`}>
                {total}
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">
                ≈ {formatUsdCost(n.costUsd)} · {n.chatCalls + n.embedCalls} lần gọi AI
              </p>
            </div>
            <p className="text-xs text-pretty text-muted-foreground">Tiền gọi AI để trả lời, viết lời chào, tóm tắt, tìm dữ liệu cho nick này.</p>
            <dl className="flex flex-col divide-y rounded-xl bg-muted/50 px-3">
              {unitCosts(n).map((u) => (
                <div key={u.key} className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-sm text-muted-foreground">{u.label}</dt>
                  <dd className="flex shrink-0 items-baseline gap-2 tabular-nums">
                    <span className="text-xs text-muted-foreground">{u.countLabel}</span>
                    <span className={cn("min-w-14 text-right font-semibold", u.value === "—" && "text-muted-foreground")}>{u.value}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Theo ngày (đ)</p>
            <ColumnChart
              data={columns}
              max={top}
              height={150}
              mutedZero
              format={(v) => formatVndCost(v)}
              valueLabel="Chi phí AI"
              summary={`Chi phí AI của nick theo ngày, ${rangeLabel(shownRange)}, tổng ${total}.`}
            />
          </div>
        </div>
      )}

      {data && <CostFootnote report={data} />}
    </section>
  );
}
