"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowUpDown,
  BatteryLow,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  CircleCheckBig,
  CirclePause,
  CircleSlash,
  Coins,
  Layers,
  List,
  RotateCcw,
  Search,
  type LucideIcon,
} from "lucide-react";
import { useEntrance } from "@/components/common/glass";
import type { Tone } from "@/components/common/icon-tile";
import { Pagination } from "@/components/common/pagination";
import { PersonAvatar } from "@/components/common/person-avatar";
import { SessionMeter } from "@/components/common/session-meter";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/states";
import { StatusPill } from "@/components/common/status-pill";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api, type PackageOverview, type PackageOverviewItem } from "@/lib/api/client";
import { formatDay } from "@/lib/customers";
import { formatMoney } from "@/lib/format";
import { stagger } from "@/lib/motion";
import { expiryView, lastUsedText, packageFilters, packageSorts, packageStateLabel, paymentView, type PackageFilter, type PackageSort } from "@/lib/packages";
import { vnToday } from "@/lib/reports";
import { useApiData, useNow } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";

const allPackages = "__all__";

const filterIcons: Record<PackageFilter, LucideIcon> = {
  usable: Layers,
  low: BatteryLow,
  expiring: CalendarClock,
  owing: Coins,
  paused: CirclePause,
  used_up: CircleCheckBig,
  expired: CalendarX2,
  ended: CircleSlash,
  all: List,
};

/** Viên tình trạng cho gói không còn dùng được (gói đang dùng không cần viên — đỡ rối mắt). */
const stateLook: Record<string, { icon: LucideIcon; tone: Tone }> = {
  paused: { icon: CirclePause, tone: "primary" },
  used_up: { icon: CircleCheckBig, tone: "muted" },
  expired: { icon: CalendarX2, tone: "destructive" },
  ended: { icon: CircleSlash, tone: "muted" },
};

const expiryTone = { muted: "text-muted-foreground", warning: "text-warning", destructive: "text-destructive" } as const;

/**
 * Gói liệu trình của mọi khách (2026-12-02, chủ dự án: "chỗ show dòm cho dễ dòm"). Bộ lọc nằm ngang như trang Khách hàng: dải ô đếm theo tình
 * trạng (bấm để lọc) + một câu tổng (khách đang có gói, buổi chưa dùng, trị giá — chỉ người có quyền xem doanh thu) → tìm / loại gói / sắp xếp.
 * Danh sách: điện thoại là thẻ, máy tính là bảng; cả dòng mở hồ sơ khách, nút Đặt lịch mở sẵn hộp đặt lịch cho khách đó.
 */
export function PackagesPage() {
  const entrance = useEntrance();
  const { me } = useSession();
  const [filter, setFilter] = useState<PackageFilter>("usable");
  const [catalogItemId, setCatalogItemId] = useState(allPackages);
  const [sort, setSort] = useState<PackageSort>("expiry");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(""); // giá trị đã "chốt" sau khi ngừng gõ
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const now = useNow();

  const { data, problem, loading, reload } = useApiData(() =>
    call(() =>
      api.GET("/customer-packages/overview", {
        params: {
          query: {
            filter,
            q: search || undefined,
            catalogItemId: catalogItemId === allPackages ? undefined : catalogItemId,
            sort,
            page,
            pageSize,
          },
        },
      }),
    ),
  );

  // Tìm: chờ ngừng gõ 300ms rồi mới gọi API (và về trang 1 khi chữ tìm đổi).
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = query.trim();
      if (next === search) return;
      setSearch(next);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  useEffect(() => {
    reload();
  }, [filter, catalogItemId, sort, search, page, pageSize, me.currentTenant?.id, reload]);

  function changeFilter(value: PackageFilter) {
    setFilter(value);
    setPage(1);
  }

  const filtered = filter !== "usable" || catalogItemId !== allPackages || query !== "" || sort !== "expiry";
  function resetFilters() {
    setFilter("usable");
    setCatalogItemId(allPackages);
    setSort("expiry");
    setQuery("");
    setPage(1);
  }

  function goTo(next: number) {
    setPage(next);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("package-table")?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }

  const rows = data?.items ?? [];
  const noPackagesAtAll = data && data.packages.length === 0;

  return (
    <div className="flex flex-col gap-5">
      {!noPackagesAtAll && (
        <section aria-label="Bộ lọc gói" className="surface flex flex-col overflow-hidden rounded-2xl">
          <FilterStrip value={filter} onChange={changeFilter} counts={data?.counts} />
          {data && <SummaryLine data={data} onShowOwing={() => changeFilter("owing")} />}
          <div className="flex flex-col gap-2 border-t border-border/70 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:p-4">
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="package-search"
                type="search"
                aria-label="Tìm theo tên khách, tên gói hoặc số điện thoại"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm khách, gói hoặc SĐT"
                className="h-11 w-full rounded-full border-transparent bg-muted/60 pl-9 shadow-none focus-visible:bg-background sm:h-10"
              />
            </div>
            {(data?.packages.length ?? 0) > 1 && (
              <Select
                value={catalogItemId}
                onValueChange={(v) => {
                  setCatalogItemId(v);
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Lọc theo loại gói" className="h-11 w-full justify-start rounded-full sm:h-10 sm:w-60 [&>svg:last-child]:ml-auto">
                  <Layers className="text-muted-foreground" aria-hidden />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={allPackages}>Mọi loại gói</SelectItem>
                  {data?.packages.map((p) => (
                    <SelectItem key={p.catalogItemId} value={p.catalogItemId}>
                      {p.name} ({p.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select
              value={sort}
              onValueChange={(v) => {
                setSort(v as PackageSort);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Sắp xếp" className="h-11 w-full justify-start rounded-full sm:h-10 sm:w-52 [&>svg:last-child]:ml-auto">
                <ArrowUpDown className="text-muted-foreground" aria-hidden />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {packageSorts.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {filtered && (
              <Button variant="ghost" className="h-11 rounded-full text-muted-foreground sm:h-10" onClick={resetFilters}>
                <RotateCcw aria-hidden />
                Xóa lọc
              </Button>
            )}
          </div>
        </section>
      )}

      {problem && !data && <ErrorState problem={problem} onRetry={reload} />}
      {loading && !data && <LoadingRows rows={6} columns={5} label="Đang tải danh sách gói" />}

      {noPackagesAtAll && (
        <EmptyState
          icon={Layers}
          title="Chưa có khách nào mua gói"
          description="Gói hiện ở đây ngay khi khách trả tiền lần đầu cho hóa đơn bán gói (đặt cọc / trả góp cũng có gói, phần còn nợ ghi trên gói). Mỗi lần khách đến làm, hệ thống tự trừ 1 buổi."
        >
          <Link href="/sales?new=1" className={buttonVariants({ variant: "outline" })}>
            Tạo hóa đơn bán gói
          </Link>
        </EmptyState>
      )}

      {data && !noPackagesAtAll && rows.length === 0 && (
        <EmptyState
          icon={Layers}
          title="Không có gói nào ở mục này"
          description={search ? "Không tìm thấy khách hay gói khớp chữ bạn gõ. Thử tên khác hoặc vài số cuối điện thoại." : "Chọn ô khác ở trên, hoặc xem tất cả gói."}
        >
          <Button variant="outline" onClick={resetFilters}>
            Bỏ bộ lọc
          </Button>
        </EmptyState>
      )}

      {data && rows.length > 0 && (
        <section id="package-table" aria-label="Danh sách gói" className="flex scroll-mt-6 flex-col overflow-hidden rounded-2xl border bg-card shadow-card">
          {/* Điện thoại: thẻ liền trong một khung, ngăn bằng vạch. */}
          <motion.ul key={`${filter}-${catalogItemId}-${sort}-${search}-${page}`} variants={stagger} initial="hidden" animate="show" className="flex flex-col divide-y divide-border/70 md:hidden">
            {rows.map((p) => (
              <motion.li key={p.id} variants={entrance} className="relative flex flex-col gap-2.5 px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <PersonAvatar name={p.contactName} src={p.avatarUrl} size="md" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <CustomerLink item={p} />
                    <span className="truncate text-sm text-muted-foreground">{p.name}</span>
                  </div>
                  <StateBadge state={p.state} />
                </div>
                <Sessions item={p} />
                <PaymentLine item={p} />
                <div className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 flex-col text-xs leading-snug">
                    <Expiry item={p} now={now} inline />
                    <span className="text-muted-foreground">Lần đến gần nhất: {lastUsedText(p.lastUsedAt, now)}</span>
                  </span>
                  <BookButton item={p} />
                </div>
              </motion.li>
            ))}
          </motion.ul>

          {/* Máy tính: bảng. Cả dòng bấm được (liên kết tên khách phủ dòng); nút Đặt lịch nằm trên lớp phủ. */}
          <div className="hidden md:block">
            <Table className="table-fixed">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="h-11 pl-5 text-xs font-medium tracking-normal normal-case">Khách</TableHead>
                  <TableHead className="h-11 text-xs font-medium tracking-normal normal-case">Gói</TableHead>
                  <TableHead className="h-11 w-[20%] text-xs font-medium tracking-normal normal-case">Buổi</TableHead>
                  <TableHead className="h-11 w-[8.5rem] text-xs font-medium tracking-normal normal-case">Hạn dùng</TableHead>
                  <TableHead className="hidden h-11 w-[9rem] text-xs font-medium tracking-normal normal-case xl:table-cell">Lần đến gần nhất</TableHead>
                  {/* Cột nút: rộng cố định đủ cho "Đặt lịch" (cột % bị bóp hẹp làm nút tràn ra ngoài bảng). */}
                  <TableHead className="h-11 w-[8.5rem] pr-5 text-right text-xs font-medium tracking-normal normal-case">
                    <span className="sr-only">Đặt lịch</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id} className="group relative hover:bg-muted/40">
                    <TableCell className="py-3.5 pl-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <PersonAvatar name={p.contactName} src={p.avatarUrl} size="md" />
                        <CustomerLink item={p} />
                      </div>
                    </TableCell>
                    <TableCell className="py-3.5">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="truncate text-sm font-medium" title={p.name}>
                          {p.name}
                        </span>
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="tabular truncate text-xs text-muted-foreground">Mua {formatDay(vnToday(new Date(p.createdAt).getTime()))}</span>
                          <StateBadge state={p.state} />
                        </span>
                        <PaymentLine item={p} />
                      </div>
                    </TableCell>
                    <TableCell className="py-3.5">
                      <Sessions item={p} />
                    </TableCell>
                    <TableCell className="py-3.5">
                      <Expiry item={p} now={now} />
                    </TableCell>
                    <TableCell className="hidden py-3.5 text-sm text-muted-foreground xl:table-cell">{lastUsedText(p.lastUsedAt, now)}</TableCell>
                    <TableCell className="py-3.5 pr-5 text-right">
                      <BookButton item={p} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <Pagination
            className="border-t border-border/70 px-4 py-3 sm:px-5"
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            noun="gói"
            onPageChange={goTo}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>
      )}
      {data?.truncated && (
        <p className="text-sm text-muted-foreground">Doanh nghiệp có rất nhiều gói: danh sách chỉ xét 2.000 gói mua gần nhất. Dùng ô tìm kiếm để tìm gói cũ hơn.</p>
      )}
    </div>
  );
}

/**
 * Dải ô theo tình trạng (bấm để lọc; ô đang chọn = nền mực). "Sắp hết buổi" / "Sắp hết hạn" / "Còn nợ" có gói thì số tô cam — đó là khách nên liên hệ.
 * Điện thoại 3 cột × 3 hàng, máy tính 9 cột. Các ô ngăn bằng vạch 1px (lưới gap-px trên nền viền).
 */
function FilterStrip({ value, onChange, counts }: { value: PackageFilter; onChange: (value: PackageFilter) => void; counts: Record<string, number> | undefined }) {
  return (
    <div role="group" aria-label="Lọc theo tình trạng gói" className="grid grid-cols-3 gap-px bg-border/70 lg:grid-cols-9">
      {packageFilters.map((f) => {
        const active = value === f.value;
        const count = counts?.[f.value];
        const attention = (f.value === "low" || f.value === "expiring" || f.value === "owing") && (count ?? 0) > 0;
        const Icon = filterIcons[f.value];
        return (
          <button
            key={f.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(f.value)}
            className={cn(
              // Nhãn trên, số dưới (justify-between): nhãn 1 hay 2 dòng thì các số vẫn thẳng hàng.
              "flex min-h-[4.75rem] cursor-pointer flex-col items-start justify-between gap-1.5 px-3 py-3 text-left transition-colors focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset sm:px-4",
              active ? "bg-foreground text-background" : "bg-card hover:bg-muted/50",
            )}
          >
            <span className={cn("flex min-w-0 items-start gap-1.5 text-xs leading-tight font-medium", active ? "text-background/75" : "text-muted-foreground", !active && attention && "text-warning")}>
              <Icon className="mt-px size-3.5 shrink-0 max-sm:hidden" aria-hidden />
              <span className="line-clamp-2 text-pretty">{f.label}</span>
            </span>
            <span className={cn("num-display text-[1.75rem] leading-none", !active && attention && "text-warning", !active && count === 0 && "text-muted-foreground/50")}>
              {count === undefined ? <span className="skeleton inline-block h-6 w-6 align-middle" /> : count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Một câu tổng (không theo bộ lọc): khách đang có gói, buổi chưa làm và trị giá (giá gói × buổi còn lại); có gói khách còn nợ thì thêm
 * "N gói còn nợ, tổng X đ" (bấm để lọc). Trị giá và số nợ chỉ hiện cho người có quyền xem doanh thu.
 */
function SummaryLine({ data, onShowOwing }: { data: PackageOverview; onShowOwing: () => void }) {
  const s = data.summary;
  const owing =
    s.owingPackages > 0 ? (
      <button
        type="button"
        onClick={onShowOwing}
        className="cursor-pointer rounded-sm font-semibold text-warning underline-offset-2 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {s.owingPackages.toLocaleString("vi-VN")} gói khách còn nợ
        {s.debt !== null && <span className="tabular">, tổng {formatMoney(s.debt)}</span>}
      </button>
    ) : null;
  if (s.usablePackages === 0) {
    return (
      <p className="border-t border-border/70 px-4 py-3 text-sm text-muted-foreground sm:px-5">
        Hiện không có khách nào còn gói đang dùng.
        {owing && <> · {owing}</>}
      </p>
    );
  }
  return (
    <p className="border-t border-border/70 px-4 py-3 text-sm text-pretty sm:px-5">
      <strong className="font-semibold">{s.customers.toLocaleString("vi-VN")} khách</strong> đang có gói ·{" "}
      <strong className="tabular font-semibold">{s.unusedSessions.toLocaleString("vi-VN")} buổi</strong> chưa làm
      {s.unusedValue !== null && (
        <>
          , trị giá <strong className="tabular font-semibold">{formatMoney(s.unusedValue)}</strong>
        </>
      )}
      {owing ? <> · {owing}</> : "."}
    </p>
  );
}

/**
 * Tiền của gói: còn nợ (cam, kèm "HĐ #11: đã thu 5.000.000 đ / 13.000.000 đ" và nút Thu tiếp mở thẳng hóa đơn) hoặc "Đã thu đủ".
 * Nằm trên lớp liên kết phủ dòng (relative z-10) để bấm Thu tiếp không mở hồ sơ khách.
 */
function PaymentLine({ item }: { item: PackageOverviewItem }) {
  const view = paymentView(item.payment);
  if (!view) return null;
  if (!view.owing) {
    return <span className="tabular truncate text-xs text-muted-foreground">{view.headline} · {view.detail}</span>;
  }
  return (
    <span className="flex min-w-0 flex-col gap-0.5 text-xs">
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="tabular font-semibold text-warning">{view.headline}</span>
        <Link
          href={`/sales?invoice=${item.payment!.invoiceId}`}
          className="relative z-10 inline-flex items-center gap-1 rounded-full font-medium text-foreground underline underline-offset-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-11"
        >
          <Coins className="size-3.5" aria-hidden />
          Thu tiếp
        </Link>
      </span>
      <span className="tabular text-pretty text-muted-foreground">{view.detail}</span>
    </span>
  );
}

/** Tên khách: liên kết mở hồ sơ, phủ cả dòng/thẻ (after:absolute) để bấm chỗ nào cũng được. */
function CustomerLink({ item }: { item: PackageOverviewItem }) {
  return (
    <Link
      href={`/customers/${item.contactId}`}
      className="truncate rounded-sm text-[15px] font-semibold after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {item.contactName}
    </Link>
  );
}

function StateBadge({ state }: { state: string }) {
  const look = stateLook[state];
  if (!look) return null;
  return <StatusPill icon={look.icon} tone={look.tone} label={packageStateLabel(state)} size="sm" />;
}

/** Thanh buổi + "Còn 4/10 buổi" (cam khi sắp hết buổi). */
function Sessions({ item }: { item: PackageOverviewItem }) {
  const live = item.state === "usable";
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <SessionMeter used={item.usedSessions} total={item.totalSessions} live={live} />
      <span className={cn("tabular text-xs", item.lowSessions ? "font-semibold text-warning" : "text-muted-foreground")}>
        Còn {item.remaining}/{item.totalSessions} buổi
      </span>
    </div>
  );
}

/** Hạn dùng: "Còn 12 ngày" (cam) + ngày; gói không còn dùng được thì chỉ hiện ngày, chữ xám. */
function Expiry({ item, now, inline = false }: { item: PackageOverviewItem; now: number; inline?: boolean }) {
  const view = expiryView(item.expiresAt, now);
  const live = item.state === "usable";
  const tone = live ? expiryTone[view.tone] : "text-muted-foreground";
  if (inline) {
    return (
      <span className={cn("tabular", tone, live && view.tone !== "muted" && "font-medium")}>
        Hạn: {view.text}
        {view.date && ` (${view.date})`}
      </span>
    );
  }
  return (
    <span className="flex flex-col leading-tight">
      <span className={cn("tabular text-sm", tone, live && view.tone !== "muted" && "font-semibold")}>{view.text}</span>
      {view.date && <span className="tabular text-xs text-muted-foreground">{view.date}</span>}
    </span>
  );
}

/** Đặt lịch cho khách (mở sẵn hộp đặt lịch ở trang Lịch hẹn). Chỉ gói còn dùng được; nằm trên lớp liên kết phủ dòng. */
function BookButton({ item }: { item: PackageOverviewItem }) {
  if (item.state !== "usable") return null;
  return (
    <Link
      href={`/appointments?contactId=${item.contactId}`}
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "relative z-10 h-11 shrink-0 rounded-full sm:h-8")}
    >
      <CalendarPlus aria-hidden />
      Đặt lịch
    </Link>
  );
}
