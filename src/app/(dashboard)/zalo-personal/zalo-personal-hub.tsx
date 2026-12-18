"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  CalendarCheck,
  ChartColumn,
  ClipboardPaste,
  EyeOff,
  LayoutGrid,
  ListChecks,
  MessagesSquare,
  Plus,
  ScanQrCode,
  Send,
  ShieldAlert,
  Smartphone,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useEntrance } from "@/components/common/glass";
import { MetricTile } from "@/components/common/metric-tile";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { stagger } from "@/lib/motion";
import { useApiData, useNow, usePolling } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { costOf, formatVndCost, personalCostTotal } from "@/lib/ai-cost";
import { hubNicks, hubTabHref, hubTotals, toHubTab, type HubTab, type HubTotals } from "@/lib/zalo-personal-hub";
import { AddPhones } from "./add-phones";
import { BatchReports } from "./batch-reports";
import { CallListBanner } from "./call-list-banner";
import { NickHubCard, type NickFix } from "./nick-hub-card";
import { TargetsBoard } from "./targets-board";
import { usePersonalChannel, type NickActions } from "./use-personal-channel";
import { IconTile } from "@/components/common/icon-tile";

/** Hỏi lại trạng thái nick + hàng chờ mỗi 20 giây (nick chạy, phanh, giờ gửi đổi theo thời gian). */
const pollMs = 20_000;

/**
 * Trang "Zalo cá nhân" (tách khỏi Zalo OA, chủ dự án chốt 2026-11-15): mỗi nick một thẻ — đang chạy không, đang chăm sóc bao nhiêu
 * người, tới bước nào — cộng hai việc chính: **Thêm số** (dán danh sách, chia tự động cho các nick hoặc giao một nick, xem trước)
 * và **Đang chăm sóc** (từng người, đổi phụ trách, chuyển nick, dừng). Chủ doanh nghiệp thêm nick bằng mã QR; nhân viên dùng
 * được mọi phần còn lại (BE kiểm quyền). Tab nằm trên URL (?tab=overview|add|list|reports, ?nick= khi thêm số cho một nick).
 * **Báo cáo** (2026-12-12): mỗi đợt dán một phễu — liên lạc được, đã trả lời, cần gọi điện (cùng số với tin Telegram sau X giờ).
 */
export function ZaloPersonalHub() {
  const { me } = useSession();
  const tenantId = me.currentTenant?.id;
  const isOwner = me.currentTenant?.role === "owner";
  const summary = useApiData(() => call(() => api.GET("/zalo-outreach/summary")));
  const channels = useApiData(() => call(() => api.GET("/channels")));
  const members = useApiData(() => call(() => api.GET("/tenant/members")));
  // Chi phí AI tháng này (mặc định của BE: mùng 1 → hôm nay giờ VN). Chỉ chủ doanh nghiệp — nhân viên không gọi (BE trả 403).
  const costs = useApiData(() => (isOwner ? call(() => api.GET("/channels/costs")) : Promise.resolve({ ok: true as const, data: null })));
  // Số cần gọi điện (cả DN) cho dải báo đầu trang — cùng số với huy hiệu menu Cần chăm sóc.
  const callCount = useApiData(() => call(() => api.GET("/care/count")));
  const searchParams = useSearchParams();
  const tab = toHubTab(searchParams.get("tab"));
  const presetNick = tab === "add" ? searchParams.get("nick") : null;
  const [batchId, setBatchId] = useState<string | null>(null);
  const [boardVersion, setBoardVersion] = useState(0);
  const now = useNow();

  const reloadSummary = summary.reload;
  const reloadChannels = channels.reload;
  const reloadMembers = members.reload;
  const reloadCosts = costs.reload;
  const reloadCallCount = callCount.reload;
  const reloadNicks = useCallback(() => {
    reloadSummary();
    reloadChannels();
    reloadCallCount();
  }, [reloadSummary, reloadChannels, reloadCallCount]);

  // Đổi doanh nghiệp (thanh bên) không gắn lại trang → tải lại khi tenant đổi (lần đầu useApiData đã tự tải).
  const tenantRef = useRef(tenantId);
  useEffect(() => {
    if (tenantRef.current === tenantId) return;
    tenantRef.current = tenantId;
    reloadNicks();
    reloadMembers();
    reloadCosts();
  }, [tenantId, reloadNicks, reloadMembers, reloadCosts]);

  usePolling(true, reloadNicks, pollMs);
  useEffect(() => {
    window.addEventListener("focus", reloadNicks);
    return () => window.removeEventListener("focus", reloadNicks);
  }, [reloadNicks]);

  const personal = usePersonalChannel({ info: channels.data, reload: reloadNicks });

  const nicks = hubNicks(channels.data?.connections ?? [], summary.data ?? [], new Date(now));
  const totals = hubTotals(summary.data ?? [], channels.data?.connections ?? [], new Date(now));
  const loaded = summary.data !== undefined && channels.data !== undefined;
  const loadProblem = (!summary.data && summary.problem) || (!channels.data && channels.problem) || null;
  const noNick = loaded && nicks.length === 0;
  const nickOptions = nicks.map((n) => ({ id: n.id, name: n.name }));
  const choices = nicks.map((n) => ({ id: n.id, name: n.name, receiving: n.receiving, reason: n.reason }));
  const canAddNick = isOwner && personal.configured && !personal.slots.full;
  const costReport = isOwner ? (costs.data ?? null) : null;
  const personalCost = costReport ? personalCostTotal(costReport) : null;
  const addNickNote = !personal.configured
    ? "Hệ thống chưa cấu hình kết nối Zalo cá nhân."
    : personal.slots.full
      ? `Đã đủ ${personal.slots.max} nick. Ngắt một nick để thêm nick khác.`
      : undefined;

  // Điện thoại: hàng tab cuộn ngang → tab đang chọn (kể cả mở thẳng link ?tab=reports từ Telegram) luôn nằm trong khung.
  // Chỉ cuộn hàng tab, không đụng tới vị trí cuộn của trang.
  const tabStripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = tabStripRef.current;
    const active = strip?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!strip || !active) return;
    const s = strip.getBoundingClientRect();
    const a = active.getBoundingClientRect();
    if (a.left < s.left) strip.scrollLeft -= s.left - a.left + 16;
    else if (a.right > s.right) strip.scrollLeft += a.right - s.right + 16;
    // Chạy lại khi số liệu về: số đếm trên tab "Chăm sóc" làm hàng tab dài ra, tab cuối bị đẩy ra ngoài khung.
  }, [tab, loaded]);

  /** Đổi tab = đổi URL tại chỗ (không tải lại trang): gửi link, tải lại, nút Quay lại đều đúng tab. */
  function changeTab(next: HubTab, nickId: string | null = null) {
    const href = hubTabHref(next, nickId);
    if (`${window.location.pathname}${window.location.search}` !== href) window.history.pushState(null, "", href);
  }

  /** Nút sửa lỗi trên thẻ nick (chủ doanh nghiệp): quét lại mã QR / kết nối lại. */
  function fixFor(action: "reconnect" | "rescan" | null, a: NickActions, canRescan: boolean): NickFix | null {
    if (action === "rescan" && canRescan) return { label: "Quét lại mã QR", icon: "rescan", busy: false, onClick: a.onRescan };
    if (action === "reconnect") return { label: "Kết nối lại", icon: "reconnect", busy: a.busy, onClick: a.onReconnect };
    return null;
  }

  function addNumbersFor(nickId: string | null) {
    changeTab("add", nickId);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Zalo cá nhân"
        description="Các nick Zalo cá nhân của tiệm: nick nào đang chạy, đang chăm sóc bao nhiêu người. Dán số điện thoại để bot chia cho các nick tự tìm Zalo, chào hỏi và chốt lịch."
        meta={
          isOwner && personal.configured && personal.slots.max > 0 ? (
            <p className="text-xs text-muted-foreground">
              Đang dùng <span className="font-semibold text-foreground tabular-nums">{personal.slots.used}</span>/{personal.slots.max} nick
            </p>
          ) : undefined
        }
        actions={
          <>
            {isOwner && (
              <Button variant="outline" className="h-11 sm:h-9" disabled={!canAddNick} title={addNickNote} onClick={personal.startConnect}>
                <Plus aria-hidden />
                Thêm nick
              </Button>
            )}
            <Button className="h-11 sm:h-9" onClick={() => addNumbersFor(null)}>
              <ClipboardPaste aria-hidden />
              Dán danh sách SĐT
            </Button>
          </>
        }
        help={
          <ol>
            <li>
              Tab <strong>Tổng quan</strong>: mỗi thẻ là một nick. Chấm xanh nhấp nháy = đang gửi; xám = ngoài giờ gửi (ghi giờ chạy lại); cam, đỏ =
              cần xem (phanh, mất kết nối).
            </li>
            <li>
              Thanh màu trên thẻ là các bước: <strong>Chờ lượt → Đã mời/kết bạn → Đã nhắn → Đã trả lời</strong>. Số lớn là người còn đang chăm sóc.
            </li>
            <li>
              Tab <strong>Thêm số</strong>: dán mỗi dòng một số. Chọn <strong>Chia tự động</strong> (nick khỏe nhận nhiều hơn, người đã quen nick nào
              giữ nick đó) hoặc <strong>Giao cho một nick</strong>. Khung Xem trước cho biết mỗi nick nhận bao nhiêu, rồi tích xác nhận và bấm Bắt đầu.
            </li>
            <li>
              Tab <strong>Đang chăm sóc</strong>: từng người đang ở bước nào. Chọn nhiều người để đổi nhân viên, chuyển sang nick khác (chỉ người đang
              chờ lượt) hoặc dừng.
            </li>
            <li>
              Tab <strong>Báo cáo</strong>: mỗi đợt dán một thẻ — bao nhiêu số liên lạc được, bao nhiêu khách đã trả lời, bao nhiêu cần gọi điện.
              Dán xong vài giờ (đặt ở Cài đặt → Thông báo), nhóm Telegram nhận báo cáo của đợt đó.
            </li>
          </ol>
        }
      />

      {personal.alerts}

      <Tabs value={tab} onValueChange={(v) => changeTab(v === "add" || v === "list" || v === "reports" ? v : "overview")} className="gap-0">
        <div ref={tabStripRef} className="-mx-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <TabsList variant="pill" aria-label="Mục Zalo cá nhân">
            {/* Điện thoại: bỏ biểu tượng, rút "Đang chăm sóc" thành "Chăm sóc" để 4 tab vừa một hàng (máy hẹp hơn thì hàng tab cuộn ngang). */}
            <TabsTrigger value="overview" className="max-sm:px-2.5">
              <LayoutGrid className="max-sm:hidden" aria-hidden />
              Tổng quan
            </TabsTrigger>
            <TabsTrigger value="add" className="max-sm:px-2.5">
              <UserPlus className="max-sm:hidden" aria-hidden />
              Thêm số
            </TabsTrigger>
            <TabsTrigger value="list" className="max-sm:px-2.5">
              <ListChecks className="max-sm:hidden" aria-hidden />
              <span className="max-sm:hidden">Đang chăm sóc</span>
              <span className="sm:hidden">Chăm sóc</span>
              {loaded && totals.caring > 0 && (
                <span className={cn("rounded-full px-1.5 text-[11px] font-semibold tabular-nums", tab === "list" ? "bg-white/20" : "bg-muted text-muted-foreground")}>
                  {totals.caring}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="reports" className="max-sm:px-2.5">
              <ChartColumn className="max-sm:hidden" aria-hidden />
              Báo cáo
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="flex flex-col gap-5 pt-4">
          {tab === "overview" && (
            <>
              {loadProblem && !loaded && <ErrorState problem={loadProblem} onRetry={reloadNicks} />}

              {!loaded && !loadProblem && (
                <div role="status" aria-label="Đang tải nick Zalo cá nhân" className="flex flex-col gap-4">
                  <div className="skeleton h-20 rounded-2xl sm:hidden" />
                  <div className="hidden gap-3 sm:grid sm:grid-cols-3 xl:grid-cols-5">
                    {Array.from({ length: 5 }, (_, i) => (
                      <div key={i} className="skeleton h-[72px] rounded-2xl" />
                    ))}
                  </div>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <div className="skeleton h-96 rounded-2xl" />
                    <div className="skeleton hidden h-96 rounded-2xl md:block" />
                  </div>
                </div>
              )}

              {noNick &&
                (isOwner ? (
                  <ConnectFirstNick ready={canAddNick} note={addNickNote} onConnect={personal.startConnect} />
                ) : (
                  <EmptyState
                    icon={Smartphone}
                    title="Chưa có nick Zalo cá nhân"
                    description="Bot cần một nick Zalo cá nhân để tìm và nhắn khách theo số điện thoại. Nhờ chủ doanh nghiệp kết nối nick ở trang này."
                  />
                ))}

              {loaded && nicks.length > 0 && (
                <>
                  <CallListBanner count={callCount.data?.toCall} warm={callCount.data?.toCallWarm} />
                  <CompactTotals totals={totals} />
                  <dl className={cn("hidden gap-3 sm:grid sm:grid-cols-3", personalCost ? "2xl:grid-cols-6" : "xl:grid-cols-5")}>
                    <MetricTile
                      icon={Smartphone}
                      tone={totals.attention > 0 ? "warning" : totals.running > 0 ? "success" : "muted"}
                      highlight={totals.attention > 0}
                      label="Nick đang chạy"
                      value={totals.running}
                      format={(n) => `${n}/${totals.nicks}`}
                      hint={totals.attention > 0 ? `${totals.attention} nick cần xử lý` : "Không nick nào lỗi"}
                    />
                    <MetricTile icon={Users} label="Đang chăm sóc" value={totals.caring} hint={`${totals.queued} người chờ lượt`} />
                    <MetricTile icon={MessagesSquare} tone="success" label="Đã trả lời" value={totals.replied} hint="Bot đang tư vấn" />
                    <MetricTile icon={CalendarCheck} label="Có lịch hẹn" value={totals.booked} hint="Lịch hẹn sắp tới" />
                    <MetricTile icon={Send} label="Tin gửi hôm nay" value={totals.messagesToday} hint="Cộng mọi nick" />
                    {personalCost && (
                      <MetricTile
                        icon={Wallet}
                        label="Chi phí AI tháng này"
                        value={personalCost.vnd}
                        format={(v) => formatVndCost(v, personalCost.usd)}
                        hint="Các nick cá nhân, giá bán USD VCB"
                      />
                    )}
                  </dl>

                  <motion.ul
                    variants={stagger}
                    initial="hidden"
                    animate="show"
                    className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3"
                    aria-label="Nick Zalo cá nhân"
                  >
                    {nicks.map((n) => (
                      <NickHubCard
                        key={n.id}
                        id={n.id}
                        name={n.name}
                        status={n.status}
                        summary={n.summary}
                        now={now}
                        onAddNumbers={() => addNumbersFor(n.id)}
                        aiCost={costReport ? (costOf(costReport, n.id) ?? { costVnd: 0, costUsd: 0 }) : null}
                        fix={isOwner && n.connection ? fixFor(n.status.action, personal.actionsFor(n.connection), personal.configured) : null}
                      />
                    ))}
                    {canAddNick && <AddNickSlot used={personal.slots.used} max={personal.slots.max} onClick={personal.startConnect} />}
                  </motion.ul>
                </>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="add" className="pt-4">
          {tab === "add" && !loaded && !loadProblem && <div role="status" aria-label="Đang tải" className="skeleton h-96 rounded-2xl" />}
          {tab === "add" && loadProblem && !loaded && <ErrorState problem={loadProblem} onRetry={reloadNicks} />}
          {tab === "add" && loaded && (
            <AddPhones
              key={presetNick ?? "auto"}
              nicks={choices}
              noNick={noNick}
              presetNickId={presetNick}
              onCreated={() => {
                reloadSummary();
                setBoardVersion((v) => v + 1);
              }}
              onShowBatch={(id) => {
                setBatchId(id);
                changeTab("list");
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="list" className="pt-4">
          {tab === "list" && (
            <TargetsBoard
              key={batchId ?? "all"}
              version={boardVersion}
              initialBatchId={batchId}
              nicks={nickOptions}
              members={members.data ?? []}
              onChanged={reloadSummary}
              onAdd={() => addNumbersFor(null)}
            />
          )}
        </TabsContent>

        <TabsContent value="reports" className="pt-4">
          {tab === "reports" && (
            <BatchReports
              nicks={nickOptions}
              isOwner={isOwner}
              onShowBatch={(id) => {
                setBatchId(id);
                changeTab("list");
              }}
              onAdd={() => addNumbersFor(null)}
            />
          )}
        </TabsContent>
      </Tabs>

      {personal.dialogs}
    </div>
  );
}

/** Điện thoại: một hàng số gọn thay 5 ô (để thẻ nick lên sớm). */
function CompactTotals({ totals: t }: { totals: HubTotals }) {
  const items = [
    { label: "Nick chạy", value: `${t.running}/${t.nicks}`, warn: t.attention > 0 },
    { label: "Đang chăm sóc", value: String(t.caring), warn: false },
    { label: "Đã trả lời", value: String(t.replied), warn: false },
    { label: "Lịch hẹn", value: String(t.booked), warn: false },
    { label: "Tin hôm nay", value: String(t.messagesToday), warn: false },
  ];
  return (
    <dl className="surface grid grid-cols-5 divide-x rounded-2xl py-3 sm:hidden">
      {items.map((i) => (
        <div key={i.label} className="flex min-w-0 flex-col-reverse items-center justify-end gap-1 px-1 text-center">
          <dt className="text-[11px] leading-tight text-muted-foreground">{i.label}</dt>
          <dd className={cn("num-display text-[22px] leading-none", i.warn && "text-warning")}>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Ô viền đứt cuối lưới nick: thêm nick bằng mã QR (chủ doanh nghiệp, còn chỗ). */
function AddNickSlot({ used, max, onClick }: { used: number; max: number; onClick: () => void }) {
  const entrance = useEntrance();
  return (
    <motion.li variants={entrance} className="flex">
      <button
        type="button"
        onClick={onClick}
        className="group flex min-h-40 w-full cursor-pointer flex-col items-start justify-between gap-5 rounded-2xl border border-dashed border-foreground/20 p-5 text-left transition-colors hover:border-foreground/40 hover:bg-card/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <IconTile icon={ScanQrCode} size="lg" className="size-11 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
        <span className="flex flex-col gap-1">
          <span className="font-display text-lg font-semibold tracking-tight">Thêm nick Zalo cá nhân</span>
          <span className="max-w-sm text-sm text-pretty text-muted-foreground">
            Quét mã QR bằng nick của tiệm. Có nhiều nick thì danh sách được chia theo sức từng nick, xong nhanh hơn. Còn {max - used}/{max} chỗ.
          </span>
        </span>
      </button>
    </motion.li>
  );
}

type Point = { icon: LucideIcon; text: string; warn?: boolean };

const nickPoints: Point[] = [
  { icon: ScanQrCode, text: "Quét mã QR bằng nick của tiệm, không hỏi mật khẩu Zalo." },
  { icon: EyeOff, text: "Bot trả lời khách và tự nhắn chào khách cũ, khách được giới thiệu; không đọc tin nhóm hay chuyện riêng." },
  { icon: ShieldAlert, text: "Kết nối không chính thức: Zalo có thể hạn chế hoặc khóa nick. Nên dùng nick phụ của tiệm.", warn: true },
];

/** Chưa có nick nào (chủ doanh nghiệp): giới thiệu ngắn + nút kết nối bằng mã QR (hộp cảnh báo rủi ro mở trước). */
function ConnectFirstNick({ ready, note, onConnect }: { ready: boolean; note?: string; onConnect: () => void }) {
  return (
    <section aria-labelledby="first-nick" className="surface flex max-w-2xl flex-col gap-4 rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <IconTile icon={Smartphone} size="lg" className="size-11" />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="first-nick" className="text-base font-semibold tracking-tight">
            Kết nối nick Zalo cá nhân đầu tiên
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Bot dùng nick Zalo của tiệm để trả lời khách nhắn tới, và tự tìm Zalo, chào hỏi những số điện thoại bạn dán vào.
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {nickPoints.map((p) => (
          <li key={p.text} className="flex items-start gap-2">
            <p.icon className={cn("mt-0.5 size-4 shrink-0", p.warn ? "text-warning" : "text-success")} aria-hidden />
            <span className="text-pretty">{p.text}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col items-start gap-2">
        <Button className="h-11 w-full sm:w-auto sm:px-5" disabled={!ready} onClick={onConnect}>
          <ScanQrCode aria-hidden />
          Kết nối nick bằng mã QR
        </Button>
        {note && <p className="text-xs text-pretty text-muted-foreground">{note}</p>}
      </div>
    </section>
  );
}
