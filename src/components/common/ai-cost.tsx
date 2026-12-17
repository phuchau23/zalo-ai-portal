"use client";

import { Info } from "lucide-react";
import { costFootnote, costPeriods, type CostPeriod, type NickCostReport } from "@/lib/ai-cost";
import { cn } from "@/lib/utils";
import { FilterPills } from "./filter-pills";

/** Chọn kỳ xem chi phí AI: Tháng này / Tháng trước / 30 ngày qua (nằm trong thẻ → kiểu soft). */
export function CostPeriodPills({ value, onChange, className }: { value: CostPeriod; onChange: (period: CostPeriod) => void; className?: string }) {
  return <FilterPills label="Kỳ xem chi phí" variant="soft" value={value} options={costPeriods} onChange={onChange} className={className} />;
}

/** Chú thích tỷ giá (nguồn, tỷ giá trung bình, phí thẻ, ngày phải dùng tỷ giá gần nhất) — để con số tiền minh bạch. */
export function CostFootnote({ report, className }: { report: Pick<NickCostReport, "averageRate" | "cardFeePercent" | "approximatedDays" | "rateSource">; className?: string }) {
  return (
    <p className={cn("flex items-start gap-1.5 text-xs text-pretty text-muted-foreground", className)}>
      <Info className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{costFootnote(report)}.</span>
    </p>
  );
}
