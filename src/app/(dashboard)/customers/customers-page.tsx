"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronRight, FileSpreadsheet, RotateCcw, Search, Tag, Upload, Users, type LucideIcon } from "lucide-react";
import { ContactSourceMark, ContactSourceText, contactSourceSwatch } from "@/components/common/contact-source";
import { useEntrance } from "@/components/common/glass";
import { LeadStatusBadge, leadStatusLook } from "@/components/common/lead-status-badge";
import { Pagination } from "@/components/common/pagination";
import { PersonAvatar } from "@/components/common/person-avatar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api, type ContactItem } from "@/lib/api/client";
import { contactSources, leadStatuses, type ContactSourceValue, type LeadStatus } from "@/lib/customers";
import { stagger } from "@/lib/motion";
import { useApiData, useNow } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { elapsed } from "../inbox/inbox-utils";

const allTags = "__all__";

/**
 * Danh sách khách: bộ lọc nằm ngang phía trên (mức độ tiềm năng, **nguồn khách** — 2026-12-01: khách đến từ Zalo OA, Zalo cá nhân,
 * dán SĐT, nhập file, nhân viên thêm, chat thử —, tìm, nhãn), bảng trọn bề ngang **có phân trang** (BE trả từng trang + tổng + số theo
 * nguồn; đổi bộ lọc hay số dòng / trang thì về trang 1).
 */
export function CustomersPage() {
  const entrance = useEntrance();
  const { me } = useSession();
  const isOwner = me.currentTenant?.role === "owner";
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [source, setSource] = useState<ContactSourceValue | "all">("all");
  const [hideTest, setHideTest] = useState(false);
  const [tag, setTag] = useState(allTags);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(""); // giá trị đã "chốt" sau khi ngừng gõ
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const now = useNow();

  const { data, problem, loading, reload } = useApiData(() =>
    call(() =>
      api.GET("/contacts", {
        params: {
          query: {
            status: status === "all" ? undefined : status,
            tag: tag === allTags ? undefined : tag,
            q: search || undefined,
            includeTest: !hideTest,
            source: source === "all" ? undefined : source,
            page,
            pageSize,
          },
        },
      }),
    ),
  );

  // Tìm theo tên/SĐT: chờ người dùng ngừng gõ 300ms rồi mới gọi API (và về trang 1 khi chữ tìm đổi).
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
  }, [status, tag, search, hideTest, source, page, pageSize, me.currentTenant?.id, reload]);

  // Đổi bộ lọc → về trang 1 (trang 4 của bộ lọc cũ có thể không còn).
  function changeStatus(value: LeadStatus | "all") {
    setStatus(value);
    setPage(1);
  }
  function changeSource(value: ContactSourceValue | "all") {
    setSource(value);
    setPage(1);
  }
  function changeTag(value: string) {
    setTag(value);
    setPage(1);
  }

  const counts = data?.counts ?? {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const sourceCounts = data?.sourceCounts ?? {};
  const sourceTotal = Object.values(sourceCounts).reduce((a, b) => a + b, 0);
  const rows = data?.items ?? [];
  const exportQuery = new URLSearchParams({ includeTest: "false" });
  if (status !== "all") exportQuery.set("status", status);
  if (tag !== allTags) exportQuery.set("tag", tag);
  if (search) exportQuery.set("q", search);

  const filtered = status !== "all" || source !== "all" || hideTest || tag !== allTags || query !== "";
  function resetFilters() {
    setStatus("all");
    setSource("all");
    setHideTest(false);
    setTag(allTags);
    setQuery("");
    setPage(1);
  }

  function goTo(next: number) {
    setPage(next);
    // Sang trang mới → về đầu bảng (bảng nằm dưới khung lọc).
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("customer-table")?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Bộ lọc nằm ngang (chủ dự án 2026-12-01): một khung 3 tầng — mức độ (dải ô số lớn) → nguồn khách (thanh tỉ lệ + viên) → tìm / nhãn /
          nhập / xuất. Bảng bên dưới dùng trọn bề ngang. */}
      <section aria-label="Bộ lọc khách" className="surface flex flex-col overflow-hidden rounded-2xl">
        <StatusStrip value={status} onChange={changeStatus} counts={counts} total={total} />
        {data && (sourceTotal > 0 || hideTest) && (
          <SourceRow
            counts={sourceCounts}
            total={sourceTotal}
            value={source}
            onChange={changeSource}
            hideTest={hideTest}
            onHideTest={(v) => {
              setHideTest(v);
              setPage(1);
              if (v && source === "test") setSource("all");
            }}
            hasTest={hideTest || (sourceCounts.test ?? 0) > 0}
          />
        )}
        <div className="flex flex-col gap-2 border-t border-border/70 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:p-4">
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="customer-search"
              type="search"
              aria-label="Tìm khách theo tên hoặc số điện thoại"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên hoặc số điện thoại"
              className="h-11 w-full rounded-full border-transparent bg-muted/60 pl-9 shadow-none focus-visible:bg-background sm:h-10"
            />
          </div>
          {(data?.allTags.length ?? 0) > 0 && (
            <Select value={tag} onValueChange={changeTag}>
              <SelectTrigger aria-label="Lọc theo nhãn" className="h-11 w-full justify-start rounded-full sm:h-10 sm:w-44 [&>svg:last-child]:ml-auto">
                <Tag className="text-muted-foreground" aria-hidden />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={allTags}>Mọi nhãn</SelectItem>
                {data?.allTags.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {filtered && (
            <Button variant="ghost" className="h-11 rounded-full text-muted-foreground sm:h-10" onClick={resetFilters}>
              <RotateCcw aria-hidden />
              Xóa lọc
            </Button>
          )}
          <div className="flex gap-2 max-sm:[&>*]:flex-1 sm:ml-auto">
            <Link href="/customers/import" className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-full sm:h-10")}>
              <Upload aria-hidden />
              Nhập danh sách
            </Link>
            {isOwner && (
              <a className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-full sm:h-10")} href={`/api/contacts/export?${exportQuery}`} download>
                <FileSpreadsheet aria-hidden />
                Xuất Excel
              </a>
            )}
          </div>
        </div>
      </section>

      {problem && !data && <ErrorState problem={problem} onRetry={reload} />}
      {loading && !data && <LoadingRows rows={6} columns={4} label="Đang tải danh sách khách" />}
      {data && rows.length === 0 && (
        <EmptyState
          icon={Users}
          title={total === 0 ? "Chưa có khách nào" : "Không có khách khớp bộ lọc"}
          description={
            total === 0
              ? "Khi khách nhắn vào Zalo OA / Zalo cá nhân (hoặc bạn thử ở trang Chat thử), khách sẽ tự hiện ở đây. Có danh sách khách cũ thì bấm Nhập danh sách."
              : "Thử bỏ bớt bộ lọc hoặc tìm bằng từ khác."
          }
        >
          {total === 0 ? (
            <Link href="/chat-test" className={buttonVariants({ variant: "outline" })}>
              Mở Chat thử
            </Link>
          ) : (
            <Button variant="outline" onClick={resetFilters}>
              Bỏ bộ lọc
            </Button>
          )}
        </EmptyState>
      )}

      {data && rows.length > 0 && (
        <section id="customer-table" aria-label="Danh sách khách" className="flex scroll-mt-6 flex-col overflow-hidden rounded-2xl border bg-card shadow-card">
          {/* Điện thoại: danh sách liền trong một khung, ngăn bằng vạch. */}
          <motion.ul key={`${status}-${source}-${tag}-${search}-${page}`} variants={stagger} initial="hidden" animate="show" className="flex flex-col divide-y divide-border/70 md:hidden">
            {rows.map((c) => {
              const act = activity(c, now);
              return (
                <motion.li key={c.id} variants={entrance}>
                  <Link
                    href={`/customers/${c.id}`}
                    className="flex min-h-11 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <SourceAvatar contact={c} size="md" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex min-w-0 items-center justify-between gap-2">
                        <span className={cn("truncate font-semibold", c.isTest && "text-foreground/75")}>{c.name}</span>
                        <LeadStatusBadge status={c.leadStatus} manual={c.leadStatusManual} />
                      </span>
                      <ContactSourceText source={c.source} origin={c.origin} />
                      {c.interest && <span className="truncate text-sm text-foreground/80">{c.interest}</span>}
                      <span className="tabular truncate text-xs text-muted-foreground">
                        {act.what} {act.when}
                        {c.phone && ` · ${c.phone}`}
                      </span>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </motion.li>
              );
            })}
          </motion.ul>

          {/* Máy tính: bảng cột cố định. Cả dòng bấm được (liên kết phủ dòng); rê chuột nền nhạt + mũi tên đậm lên. */}
          <div className="hidden md:block">
            <Table className="table-fixed">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="h-11 w-[42%] pl-5 text-xs font-medium tracking-normal normal-case lg:w-[38%]">Khách</TableHead>
                  <TableHead className="hidden h-11 w-[28%] text-xs font-medium tracking-normal normal-case lg:table-cell">Nhu cầu</TableHead>
                  <TableHead className="h-11 w-[20%] text-xs font-medium tracking-normal normal-case lg:w-[15%]">Mức độ</TableHead>
                  <TableHead className="h-11 text-right text-xs font-medium tracking-normal normal-case">Hoạt động gần nhất</TableHead>
                  <TableHead className="h-11 w-12">
                    <span className="sr-only">Mở hồ sơ</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => {
                  const act = activity(c, now);
                  return (
                    <TableRow key={c.id} className="group relative hover:bg-muted/40">
                      <TableCell className="py-3.5 pl-5">
                        <div className="flex min-w-0 items-center gap-3">
                          <SourceAvatar contact={c} size="md" />
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <Link
                                href={`/customers/${c.id}`}
                                className={cn(
                                  "truncate rounded-sm text-[15px] font-semibold after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                                  c.isTest && "text-foreground/70",
                                )}
                              >
                                {c.name}
                              </Link>
                              {c.tags.slice(0, 2).map((t) => (
                                <Badge key={t} variant="secondary" className="shrink-0">
                                  {t}
                                </Badge>
                              ))}
                              {c.tags.length > 2 && <span className="shrink-0 text-xs text-muted-foreground">+{c.tags.length - 2}</span>}
                            </span>
                            <span className="flex min-w-0 items-center gap-1.5">
                              <ContactSourceText source={c.source} origin={c.origin} />
                              {c.phone && <span className="tabular truncate text-xs text-muted-foreground">· {c.phone}</span>}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden py-3.5 lg:table-cell">
                        {c.interest ? (
                          <span className="block truncate text-sm text-foreground/85" title={c.interest}>
                            {c.interest}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground/60">—</span>
                        )}
                      </TableCell>
                      <TableCell className="py-3.5">
                        <LeadStatusBadge status={c.leadStatus} manual={c.leadStatusManual} />
                      </TableCell>
                      <TableCell className="py-3.5 text-right">
                        <span className="flex flex-col items-end leading-tight">
                          <span className="tabular text-sm font-medium">{act.when}</span>
                          <span className="text-xs text-muted-foreground">{act.what}</span>
                        </span>
                      </TableCell>
                      <TableCell className="py-3.5 pr-4">
                        <ChevronRight
                          className="ml-auto size-4 text-muted-foreground/40 transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none"
                          aria-hidden
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <Pagination
            className="border-t border-border/70 px-4 py-3 sm:px-5"
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            noun="khách"
            onPageChange={goTo}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>
      )}
      {data?.truncated && <p className="text-sm text-muted-foreground">Doanh nghiệp có hơn 5.000 khách: danh sách chỉ xét 5.000 khách tương tác gần nhất. Dùng ô tìm kiếm hoặc bộ lọc để thu hẹp.</p>}
    </div>
  );
}

/**
 * Tầng 1 — mức độ tiềm năng: dải ô (Tất cả + 5 tầng), mỗi ô nhãn nhỏ + số lớn, bấm để lọc (ô đang chọn = nền mực). "Nóng" có khách thì số
 * tô cam. Điện thoại: 3 cột × 2 hàng. Các ô ngăn bằng vạch 1px (lưới gap-px trên nền viền).
 */
function StatusStrip({
  value,
  onChange,
  counts,
  total,
}: {
  value: LeadStatus | "all";
  onChange: (value: LeadStatus | "all") => void;
  counts: Record<string, number>;
  total: number;
}) {
  const cells: { value: LeadStatus | "all"; label: string; count: number; icon: LucideIcon }[] = [
    { value: "all", label: "Tất cả", count: total, icon: Users },
    ...leadStatuses.map((s) => ({ value: s.value, label: s.label, count: counts[s.value] ?? 0, icon: leadStatusLook[s.value].icon })),
  ];
  return (
    <div role="group" aria-label="Lọc theo mức độ tiềm năng" className="grid grid-cols-3 gap-px bg-border/70 sm:grid-cols-6">
      {cells.map((c) => {
        const active = value === c.value;
        const hot = c.value === "hot" && c.count > 0;
        const Icon = c.icon;
        return (
          <button
            key={c.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(c.value)}
            className={cn(
              "flex min-h-[4.75rem] cursor-pointer flex-col items-start justify-center gap-1.5 px-4 py-3 text-left transition-colors focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset",
              active ? "bg-foreground text-background" : "bg-card hover:bg-muted/50",
            )}
          >
            <span className={cn("flex min-w-0 items-start gap-1.5 text-xs leading-tight font-medium", active ? "text-background/75" : "text-muted-foreground", !active && hot && "text-warning")}>
              <Icon className="mt-px size-3.5 shrink-0" aria-hidden />
              <span className="line-clamp-2 text-pretty">{c.label}</span>
            </span>
            <span className={cn("num-display text-[1.75rem] leading-none", !active && hot && "text-warning", !active && c.count === 0 && "text-muted-foreground/50")}>
              {c.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Tầng 2 — nguồn khách: thanh tỉ lệ (mỗi nguồn một màu, khe 2px giữa các đoạn; chỉ để nhìn, rê chuột hiện số) + viên lọc có chữ và số
 * đếm (viên đang chọn = mực) + "Ẩn khách chat thử" (lọc ở BE để số ở dải mức độ cũng khớp).
 */
function SourceRow({
  counts,
  total,
  value,
  onChange,
  hideTest,
  onHideTest,
  hasTest,
}: {
  counts: Record<string, number>;
  total: number;
  value: ContactSourceValue | "all";
  onChange: (value: ContactSourceValue | "all") => void;
  hideTest: boolean;
  onHideTest: (value: boolean) => void;
  hasTest: boolean;
}) {
  const present = contactSources.filter((s) => (counts[s.value] ?? 0) > 0);
  const chip = (active: boolean) =>
    cn(
      "inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-11",
      active ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/25",
    );
  return (
    <div aria-label="Nguồn khách" role="region" className="flex flex-col gap-3 border-t border-border/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="tabular text-sm" aria-live="polite">
          <span className="font-semibold">Nguồn khách</span>
          <span className="text-muted-foreground">
            {" "}
            · {total} khách từ {present.length} nguồn
          </span>
        </p>
        {hasTest && (
          <Label htmlFor="hide-test" className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-normal text-muted-foreground sm:min-h-0">
            <Switch id="hide-test" checked={hideTest} onCheckedChange={onHideTest} />
            Ẩn khách chat thử
          </Label>
        )}
      </div>
      {total > 0 && (
        <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full" aria-hidden>
          {present.map((s) => (
            <span
              key={s.value}
              title={`${s.label}: ${counts[s.value]} khách (${Math.round(((counts[s.value] ?? 0) / total) * 100)}%)`}
              className={cn("h-full min-w-1.5 first:rounded-l-full last:rounded-r-full", contactSourceSwatch[s.value], value !== "all" && value !== s.value && "opacity-30")}
              style={{ flexGrow: counts[s.value] ?? 0, flexBasis: 0 }}
            />
          ))}
        </div>
      )}
      {/* Điện thoại: một hàng vuốt ngang (7 viên xếp 4 hàng thì khung lọc quá cao, bảng bị đẩy xuống). */}
      <div role="group" aria-label="Lọc theo nguồn khách" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <button type="button" aria-pressed={value === "all"} className={chip(value === "all")} onClick={() => onChange("all")}>
          Mọi nguồn <span className="tabular font-semibold">{total}</span>
        </button>
        {present.map((s) => (
          <button
            key={s.value}
            type="button"
            title={s.hint}
            aria-pressed={value === s.value}
            className={chip(value === s.value)}
            onClick={() => onChange(value === s.value ? "all" : s.value)}
          >
            <span aria-hidden className={cn("size-2.5 rounded-full", contactSourceSwatch[s.value])} />
            {s.label}
            <span className="tabular font-semibold">{counts[s.value]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Ảnh chữ cái + chấm nguồn ở góc (quét nhanh: chấm xanh Zalo = khách tự nhắn qua Zalo). */
function SourceAvatar({ contact, size }: { contact: ContactItem; size: "sm" | "md" }) {
  return (
    <span className="relative shrink-0">
      <PersonAvatar name={contact.name} size={size} src={contact.avatarUrl} className={cn(contact.isTest && "opacity-70")} />
      <ContactSourceMark source={contact.source} />
    </span>
  );
}

/** Hoạt động gần nhất: "2 giờ trước" + "Nhắn tin"; khách chưa nhắn bao giờ (nhập file, nhân viên thêm, dán SĐT) → "3 ngày trước" + "Được thêm". */
function activity(c: ContactItem, now: number): { when: string; what: string } {
  return c.lastCustomerMessageAt ? { when: ago(c.lastCustomerMessageAt, now), what: "Nhắn tin" } : { when: ago(c.createdAt, now), what: "Được thêm" };
}

function ago(iso: string, now: number) {
  const e = elapsed(iso, now);
  return e === "vừa xong" ? e : `${e} trước`;
}
