"use client";

import { useState } from "react";
import { FlaskConical, MessageCircleMore, Smartphone, Wallet } from "lucide-react";
import { CostFootnote, CostPeriodPills } from "@/components/common/ai-cost";
import { SectionHeader } from "@/components/common/page-header";
import { ErrorState } from "@/components/common/states";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import {
  aiCalls,
  costPeriodRange,
  costRowChannel,
  costRowName,
  costShareRows,
  formatUsdCost,
  formatVndCost,
  unitCost,
  type CostPeriod,
  type NickCost,
} from "@/lib/ai-cost";
import { rangeLabel } from "@/lib/reports";
import { useApiQuery } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";

function rowIcon(n: NickCost) {
  if (n.connectionId === null) return FlaskConical;
  return n.channel === "zalo" ? MessageCircleMore : Smartphone;
}

function perPerson(n: NickCost): string {
  const v = unitCost(n.costVnd, n.contactsReached);
  return v === null ? "—" : formatVndCost(v, n.costUsd);
}

/**
 * "Chi phí AI theo nick" của một doanh nghiệp (super admin): mỗi nick một dòng — tên, kênh, VND (giá bán USD Vietcombank từng ngày),
 * USD, số lần gọi AI, đ/người đã nhắn, thanh tỷ lệ trên tổng — rồi dòng "Không thuộc nick nào" (chat thử, nạp kho kiến thức, hỏi số
 * liệu) và dòng tổng. Tổng lấy từ BE (cộng trên số chưa làm tròn); chỉ làm tròn khi hiển thị.
 */
export function TenantNickCosts({ tenantId }: { tenantId: string }) {
  const [period, setPeriod] = useState<CostPeriod>("month");
  const range = costPeriodRange(period);
  const { data, problem, loading, stale, reload } = useApiQuery(
    () => call(() => api.GET("/admin/tenants/{tenantId}/costs", { params: { path: { tenantId }, query: { from: range.from, to: range.to } } })),
    `${tenantId}|${range.from}|${range.to}`,
  );
  const rows = data ? costShareRows(data) : [];

  return (
    <section aria-labelledby="nick-costs" aria-busy={loading || stale} className="surface flex flex-col gap-4 p-5">
      <SectionHeader
        icon={Wallet}
        tone="ai"
        title={<span id="nick-costs">Chi phí AI theo nick</span>}
        description="Tiền gọi AI của từng nick Zalo, đổi ra đồng."
        actions={<CostPeriodPills value={period} onChange={setPeriod} className="w-full sm:w-80" />}
      />

      {problem && !data && <ErrorState problem={problem} onRetry={reload} />}
      {loading && !data && !problem && <div role="status" aria-label="Đang tải chi phí AI theo nick" className="skeleton h-48 rounded-xl" />}

      {data && (
        <div className={cn("flex flex-col gap-4 transition-opacity", stale && "opacity-60")}>
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="num-display text-[36px] leading-none">{formatVndCost(data.totalVnd, data.totalUsd)}</span>
            <span className="text-sm text-muted-foreground tabular-nums">
              ≈ {formatUsdCost(data.totalUsd)} · {rangeLabel({ from: data.from, to: data.to })}
            </span>
          </p>

          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-sm text-muted-foreground">Doanh nghiệp chưa có nick Zalo nào và chưa tốn tiền AI trong kỳ này.</p>
          ) : (
            <>
              {/* Màn hẹp: mỗi nick một khối */}
              <ul className="flex flex-col divide-y md:hidden" aria-label="Chi phí AI theo nick">
                {rows.map(({ row, share }) => {
                  const Icon = rowIcon(row);
                  const other = row.connectionId === null;
                  return (
                    <li key={row.connectionId ?? "other"} className="flex flex-col gap-2 py-3 first:pt-0">
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="flex min-w-0 flex-col">
                            <span className={cn("truncate text-sm font-medium", other && "text-muted-foreground")}>{costRowName(row)}</span>
                            <span className="text-xs text-muted-foreground">{other ? "Chat thử, nạp kho kiến thức, hỏi số liệu" : costRowChannel(row)}</span>
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end">
                          <span className="text-sm font-semibold tabular-nums">{formatVndCost(row.costVnd, row.costUsd)}</span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">{formatUsdCost(row.costUsd)}</span>
                        </span>
                      </div>
                      <ShareBar share={share} muted={other} />
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {aiCalls(row)} lần gọi AI
                        {other ? "" : row.contactsReached > 0 ? ` · ${perPerson(row)} / người đã nhắn (${row.contactsReached} người)` : " · chưa nhắn ai"}
                      </p>
                    </li>
                  );
                })}
                <li className="flex items-center justify-between gap-3 pt-3 text-sm font-semibold">
                  <span>Tổng</span>
                  <span className="tabular-nums">{formatVndCost(data.totalVnd, data.totalUsd)}</span>
                </li>
              </ul>

              {/* Màn rộng: bảng */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Chi phí AI theo nick, {rangeLabel({ from: data.from, to: data.to })}</caption>
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Nick
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Chi phí
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Lần gọi AI
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Người đã nhắn
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        đ / người
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ row, share }) => {
                      const Icon = rowIcon(row);
                      const other = row.connectionId === null;
                      return (
                        <tr key={row.connectionId ?? "other"} className="border-b align-top last:border-0">
                          <th scope="row" className="py-3 pr-3 font-normal">
                            <span className="flex min-w-0 items-start gap-2.5">
                              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                                <span className="flex flex-col">
                                  <span className={cn("font-medium", other && "text-muted-foreground")}>{costRowName(row)}</span>
                                  <span className="text-xs text-muted-foreground">{other ? "Chat thử, nạp kho kiến thức, hỏi số liệu" : costRowChannel(row)}</span>
                                </span>
                                <ShareBar share={share} muted={other} className="max-w-56" />
                              </span>
                            </span>
                          </th>
                          <td className="py-3 pr-3 text-right whitespace-nowrap">
                            <span className="block font-semibold tabular-nums">{formatVndCost(row.costVnd, row.costUsd)}</span>
                            <span className="block text-xs text-muted-foreground tabular-nums">{formatUsdCost(row.costUsd)}</span>
                          </td>
                          <td className="py-3 pr-3 text-right tabular-nums">{aiCalls(row).toLocaleString("vi-VN")}</td>
                          <td className="py-3 pr-3 text-right tabular-nums">{other ? "—" : row.contactsReached.toLocaleString("vi-VN")}</td>
                          <td className="py-3 text-right whitespace-nowrap tabular-nums">{other ? "—" : perPerson(row)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 font-semibold">
                      <th scope="row" className="py-3 pr-3">
                        Tổng
                      </th>
                      <td className="py-3 pr-3 text-right whitespace-nowrap">
                        <span className="block tabular-nums">{formatVndCost(data.totalVnd, data.totalUsd)}</span>
                        <span className="block text-xs font-normal text-muted-foreground tabular-nums">{formatUsdCost(data.totalUsd)}</span>
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums">
                        {rows.reduce((s, r) => s + aiCalls(r.row), 0).toLocaleString("vi-VN")}
                      </td>
                      <td className="py-3 pr-3" />
                      <td className="py-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}

          <CostFootnote report={data} />
        </div>
      )}
    </section>
  );
}

/** Thanh tỷ lệ của một dòng trên tổng chi phí kỳ (chỉ để nhìn nhanh; số chính xác nằm ở cột Chi phí). */
function ShareBar({ share, muted = false, className }: { share: number; muted?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className={cn("block h-full rounded-full", muted ? "bg-foreground/30" : "bg-foreground/75")} style={{ width: `${share}%` }} />
      </span>
      <span className="w-9 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">{share > 0 && share < 0.5 ? "< 1%" : `${Math.round(share)}%`}</span>
    </span>
  );
}
