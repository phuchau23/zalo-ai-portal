"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Bot, CalendarCheck2, CalendarDays, CalendarPlus, ReceiptText, Sun, UserPlus, Wallet, type LucideIcon } from "lucide-react";
import { AnimatedNumber } from "@/components/common/animated-number";
import type { Tone } from "@/components/common/icon-tile";
import { PersonAvatar } from "@/components/common/person-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { call } from "@/lib/api/call";
import { api, type Appointment, type Schemas } from "@/lib/api/client";
import { addDays, appointmentHref, defaultTimeZone, formatTime, isTerminal, serviceNames, startOfDayIso, statusLabel, todayKey } from "@/lib/appointments";
import { fitFontSize } from "@/lib/fit-text";
import { formatMoney } from "@/lib/format";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";

type Today = Schemas["TodayReport"];

/**
 * "Hôm nay": doanh thu, lịch hẹn, khách mới, hóa đơn (GET /reports/today) + các lịch còn lại trong ngày (mọi chi nhánh).
 * Không có quyền xem báo cáo thì chỉ hiện danh sách lịch.
 * `loading`: số liệu hôm nay đang tải → giữ chỗ bằng 4 ô cùng cỡ, để khối lịch bên dưới không bị đẩy xuống khi số về.
 */
export function TodayPanel({ today, loading = false, now }: { today: Today | undefined; loading?: boolean; now: number }) {
  const day = todayKey(defaultTimeZone, now);
  const from = startOfDayIso(day, defaultTimeZone);
  const to = startOfDayIso(addDays(day, 1), defaultTimeZone);
  const appointments = useApiData<Appointment[]>(() => call(() => api.GET("/appointments", { params: { query: { from, to } } })));

  const upcoming = useMemo(
    () =>
      (appointments.data ?? [])
        .filter((a) => !isTerminal(a.status) && new Date(a.endAt).getTime() >= now)
        .sort((a, b) => a.startAt.localeCompare(b.startAt))
        .slice(0, 5),
    [appointments.data, now],
  );

  return (
    <section aria-labelledby="today" className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="today" className="flex items-center gap-2 text-xl font-semibold">
              <Sun className="size-5" aria-hidden />
              Hôm nay
            </h2>
            <p className="text-sm text-muted-foreground">Số liệu tính từ 0 giờ, mọi chi nhánh.</p>
          </div>
        </div>
        <Link href="/appointments" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-11 shrink-0 rounded-full sm:h-8")}>
          Mở lịch hẹn
          <ArrowRight aria-hidden />
        </Link>
      </div>

      {!today && loading && (
        <div role="status" aria-label="Đang tải số liệu hôm nay" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {(["lime", "sky", "peach", "butter"] as const).map((t) => (
            <div key={t} className={cn("glass-tint flex min-h-36 flex-col justify-between gap-3 p-4 sm:p-5", tints[t])}>
              <span className="skeleton block h-4 w-20" />
              <span className="flex flex-col gap-2">
                <span className="skeleton block h-9 w-16" />
                <span className="skeleton block h-3 w-28" />
              </span>
            </div>
          ))}
        </div>
      )}

      {today && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi
            icon={Wallet}
            tone="success"
            tint="lime"
            label="Doanh thu"
            value={today.revenue}
            format={formatMoney}
            hint={today.revenue > 0 ? `Tiền mặt ${formatMoney(today.cash)} · CK ${formatMoney(today.transfer)}` : "Chưa có khoản thu"}
          />
          <Kpi
            icon={CalendarDays}
            tone="primary"
            tint="sky"
            label="Lịch hẹn"
            value={today.appointments}
            hint={`Xong ${today.done} · Sắp tới ${today.upcoming}${today.noShows ? ` · Không đến ${today.noShows}` : ""}`}
          />
          <Kpi
            icon={UserPlus}
            tone="ai"
            tint="peach"
            label="Khách mới"
            value={today.newCustomers}
            hint={today.botBooked ? `Bot chốt ${today.botBooked} lịch hôm nay` : "Khách nhắn hoặc đặt lịch lần đầu"}
          />
          <Kpi
            icon={ReceiptText}
            tone={today.openInvoices ? "warning" : "muted"}
            tint="butter"
            label="Hóa đơn"
            value={today.invoices}
            hint={today.openInvoices ? `Tổng ${today.openInvoices} hóa đơn còn nợ (mọi ngày)` : "Không có hóa đơn còn nợ"}
          />
        </dl>
      )}

      <div className="glass-card flex flex-col gap-3 p-5">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          <CalendarCheck2 className="size-4 text-primary" aria-hidden />
          Lịch sắp tới
        </h3>
        {!appointments.data ? (
          <div role="status" aria-label="Đang tải lịch hẹn hôm nay" className="flex flex-col gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : upcoming.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-foreground/15 bg-card-base/35 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Không còn lịch hẹn nào trong hôm nay.</p>
            <Link href="/appointments?new=1" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-11 rounded-full sm:h-8")}>
              <CalendarPlus aria-hidden />
              Đặt lịch hẹn
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-1">
            {upcoming.map((a) => {
              const status = statusLabel(a.status);
              return (
                <li key={a.id}>
                  <Link
                    href={appointmentHref(a, defaultTimeZone)}
                    className="group -mx-2 flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-card-base/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span className="glass-pill tabular flex w-14 shrink-0 flex-col items-center rounded-xl py-1 text-sm leading-tight font-semibold text-foreground">
                      {formatTime(a.startAt, defaultTimeZone)}
                      <span className="text-[10px] font-medium opacity-75">{formatTime(a.endAt, defaultTimeZone)}</span>
                    </span>
                    <PersonAvatar name={a.contactName} size="sm" className="hidden sm:inline-flex" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-medium">{a.contactName}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {serviceNames(a.items)}
                        {a.staffName ? ` · ${a.staffName}` : ""}
                      </span>
                    </span>
                    {a.source === "bot" && (
                      <Badge className="hidden border-ai/25 bg-ai-soft text-ai sm:inline-flex">
                        <Bot aria-hidden />
                        Bot chốt
                      </Badge>
                    )}
                    <Badge variant={status.variant} className="shrink-0">
                      {status.label}
                    </Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

const plainNumber = (n: number) => n.toLocaleString("vi-VN");

/** Kính pha màu (design.md § Kính → Trang Tổng quan): chanh đặc hơn vì là ô chính; ba ô pastel trong hơn. */
const tints = {
  lime: "text-lime-foreground [--glass-tint:var(--lime)] [--glass-tint-mix:90%]",
  sky: "[--glass-tint:var(--tint-sky)]",
  peach: "[--glass-tint:var(--tint-peach)]",
  butter: "[--glass-tint:var(--tint-butter)]",
} as const;

/** Một ô số liệu hôm nay (khối kính pha màu): nhãn + biểu tượng nhỏ, số lớn chữ hẹp chạy từ 0, dòng giải thích. */
function Kpi({
  icon: Icon,
  label,
  value,
  format = plainNumber,
  hint,
  tint,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: number;
  format?: (n: number) => string;
  hint: string;
  tint: keyof typeof tints;
}) {
  return (
    <div className={cn("glass-tint @container flex min-h-36 min-w-0 flex-col justify-between gap-3 p-4 sm:p-5", tints[tint])}>
      <dt className="flex items-center justify-between gap-2 text-[13px] font-medium opacity-80">
        {label}
        <Icon className="size-4" aria-hidden />
      </dt>
      <div className="flex flex-col gap-1.5">
        {/* Tiền ghi đủ số; dài thì chữ tự nhỏ lại cho vừa ô. */}
        <dd className="num-display whitespace-nowrap" style={{ fontSize: fitFontSize(format(value), 40) }}>
          <AnimatedNumber value={value} format={format} />
        </dd>
        <dd className="text-xs leading-snug opacity-75">{hint}</dd>
      </div>
    </div>
  );
}
