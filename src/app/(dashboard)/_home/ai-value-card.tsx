"use client";

import Link from "next/link";
import { ArrowRight, Bot, CalendarCheck2, Coins } from "lucide-react";
import { AnimatedNumber } from "@/components/common/animated-number";
import { HashLink } from "@/components/common/hash-link";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { addDays, defaultTimeZone, todayKey } from "@/lib/appointments";
import { formatMoney } from "@/lib/format";
import { percent } from "@/lib/home";
import { useApiData } from "@/lib/use-api-data";
import { aiCostView, revenuePerCostDong } from "@/lib/ai-cost";
import { IconTile } from "@/components/common/icon-tile";

/**
 * Thẻ "giá trị của trợ lý AI" 30 ngày qua: doanh thu từ khách do bot chốt lịch, lịch bot tự chốt, tỷ lệ hội thoại bot tự xử lý,
 * chi phí AI. Đây là con số chủ doanh nghiệp cần thấy để biết bot đáng tiền (BE: GET /reports/ai, quyền xem báo cáo).
 */
export function AiValueCard() {
  const today = todayKey(defaultTimeZone);
  const from = addDays(today, -29);
  const { data, problem } = useApiData(() => call(() => api.GET("/reports/ai", { params: { query: { from, to: today } } })));

  // Không có quyền xem báo cáo (403) hoặc lỗi: không chiếm chỗ trang chủ.
  if (problem && !data) return null;

  const handledRate = data ? percent(data.conversationsHandledByBot, data.conversationsTotal) : null;
  // Doanh thu và chi phí cùng là VND (chi phí do BE đổi theo giá bán USD Vietcombank từng ngày); chưa có tỷ giá → không tính.
  const perDong = data ? revenuePerCostDong(data.revenueFromBot, data.aiCostVnd) : null;
  const roi = perDong === null ? null : Math.round(perDong);
  const cost = data ? aiCostView(data.aiCostUsd, data.aiCostVnd) : null;
  const empty = data && data.conversationsTotal === 0 && data.botBookedAppointments === 0;

  return (
    <section
      aria-labelledby="ai-value"
      className="glass-ink isolate flex flex-col gap-5 overflow-hidden p-5 text-white sm:p-6"
    >

      <div className="relative flex items-center justify-between gap-3">
        <h2 id="ai-value" className="flex items-center gap-2.5 text-sm font-semibold text-white/90">
          <IconTile icon={Bot} tone="ai" size="sm" />
          Trợ lý · 30 ngày qua
        </h2>
        {data && !empty && (
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white/90 ring-1 ring-white/20 ring-inset">
            <span className="relative flex size-1.5" aria-hidden>
              <span className="relative size-1.5 rounded-full bg-white" />
            </span>
            Đang trả lời khách
          </span>
        )}
      </div>

      {!data ? (
        <div role="status" aria-label="Đang tải kết quả của trợ lý AI" className="relative flex flex-col gap-3">
          <div className="h-9 w-2/3 animate-pulse rounded-lg bg-white/20 motion-reduce:animate-none" />
          <div className="h-24 animate-pulse rounded-xl bg-white/10 motion-reduce:animate-none" />
        </div>
      ) : empty ? (
        <div className="relative flex flex-col gap-3">
          <p className="text-lg leading-snug font-semibold">Bot chưa có khách thật nào trong 30 ngày qua.</p>
          <p className="text-sm text-white/85">
            Kết nối Zalo OA để bot trả lời khách 24/7, tự chốt lịch và mang khách về cho bạn. Số liệu sẽ hiện ở đây.
          </p>
          <Link
            href="/channels"
            className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full bg-zalo px-4 text-sm font-semibold text-zalo-foreground transition-colors hover:bg-zalo/90 focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none sm:min-h-9"
          >
            Kết nối Zalo OA
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <>
          <div className="relative flex flex-col gap-1">
            <p className="text-sm text-white/80">Doanh thu từ khách do bot chốt lịch</p>
            <p className="text-3xl font-bold tracking-tight sm:text-[2.25rem]">
              <AnimatedNumber value={data.revenueFromBot} format={formatMoney} />
            </p>
            {roi !== null && (
              <p className="text-sm text-white/85">
                Mỗi 1 đồng chi phí AI mang về khoảng <strong className="font-semibold text-white">{roi.toLocaleString("vi-VN")} đồng</strong>.
              </p>
            )}
          </div>

          <dl className="relative grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            <Stat icon={CalendarCheck2} label="Lịch bot tự chốt" value={data.botBookedAppointments.toLocaleString("vi-VN")} hint={`${data.botBookedDone} lịch khách đã đến làm`} />
            <Stat
              icon={Bot}
              label="Bot tự xử lý"
              value={handledRate === null ? "—" : `${handledRate}%`}
              hint={`${data.conversationsHandledByBot}/${data.conversationsTotal} hội thoại không cần người`}
            />
            {cost && <Stat icon={Coins} label="Chi phí AI" value={cost.main} hint={cost.hasVnd ? `${cost.secondary} · giá bán USD VCB` : cost.secondary} />}
          </dl>

          <HashLink
            href="#bot-activity"
            className="relative inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-white/90 underline-offset-4 hover:text-white hover:underline focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none"
          >
            Xem hoạt động của bot
            <ArrowRight className="size-4" aria-hidden />
          </HashLink>
        </>
      )}
    </section>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Bot; label: string; value: string; hint: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-white/10 p-3 shadow-[inset_0_1px_0_0_oklch(1_0_0/0.16)] ring-1 ring-white/12 transition-colors ring-inset hover:bg-white/[0.15]">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-white/80">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </dt>
      <dd className="tabular text-xl font-semibold">{value}</dd>
      <dd className="text-xs leading-snug text-white/75">{hint}</dd>
    </div>
  );
}
