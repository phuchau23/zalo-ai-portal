"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Building, ChartColumn, CircleCheck, CircleX, ClipboardPaste, ListChecks, Plus, UserPlus, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState } from "@/components/common/states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { useApiData, useNow, usePolling } from "@/lib/use-api-data";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";
import { costOf, personalCostTotal } from "@/lib/ai-cost";
import { aggregate, toOfficeNick } from "@/lib/office/scene";
import { hubNicks, hubTabHref, redistributeText, toHubTab, type HubTab } from "@/lib/zalo-personal-hub";
import { AddPhones } from "./add-phones";
import { BatchReports } from "./batch-reports";
import { MobileOffice, OfficeDesktop, type CardTab, type NavDensity, type OfficeProps, type ScrollRequest } from "./office/office-view";
import type { NickFix } from "./office/panels";
import { useOfficePeople } from "./office/use-office-people";
import { TargetsBoard } from "./targets-board";
import { usePersonalChannel } from "./use-personal-channel";

/** Hỏi lại trạng thái nick + hàng chờ (và người trong văn phòng) mỗi 20 giây. */
const pollMs = 20_000;

/** Bộ lọc mở sẵn cho tab Đang chăm sóc khi đi từ văn phòng / báo cáo sang. */
type ListPreset = { state: string | null; nickId: string | null; batchId: string | null };

/** Thứ tự thẻ lớn dưới văn phòng (máy tính) = thứ tự tab. */
const CARD_TABS: CardTab[] = ["add", "list", "reports"];

/** Tiêu đề + một dòng cách dùng ở đầu thẻ lớn (máy tính) — cùng ý với "Cách dùng trang này" trên điện thoại. */
const PANEL_TEXT: Record<CardTab, { icon: LucideIcon; title: string; description: string }> = {
  add: { icon: UserPlus, title: "Thêm số", description: "Dán số, chọn nick, bấm Bắt đầu — bot tự tìm Zalo và chào hỏi." },
  list: { icon: ListChecks, title: "Đang chăm sóc", description: "Ai đang ở bước nào. Chọn nhiều người để đổi phụ trách, chuyển nick hoặc dừng." },
  reports: { icon: ChartColumn, title: "Báo cáo", description: "Mỗi đợt dán một dòng, số cập nhật liên tục." },
};

/**
 * Trang "Zalo cá nhân" (tách khỏi Zalo OA, chủ dự án chốt 2026-11-15). Tab đầu là **Văn phòng** (giao diện 2, 2026-12-23,
 * `docs/office/HANDOFF.md` ở repo BE): văn phòng isometric — mỗi nick là một điện thoại trên tủ, mỗi robot là một người đang được
 * chăm sóc, đi qua các quầy Cổng nhận số → Gửi lời chào / Kết bạn → Tư vấn → Lịch hẹn (hoặc Góc gọi điện). Máy tính: văn phòng
 * chiếm trọn vùng bên phải menu, bấm khu / robot / điện thoại mở thẻ thông tin. Điện thoại: danh sách robot + tấm trượt.
 * Máy tính: nền chấm cuộn được như một trang dài — văn phòng ở trên, bấm tab khác thì thẻ lớn của tab đó hiện dưới văn phòng và
 * trang lướt xuống đúng chỗ (thẻ thông tin bên phải giữ nguyên); thanh tab đứng yên và tô sáng theo khu đang xem. Điện thoại: trang thường.
 * Ba tab còn lại: **Thêm số** (dán danh sách, chia tự động hoặc giao một nick), **Đang chăm sóc** (từng người, đổi phụ
 * trách, chuyển nick, dừng), **Báo cáo** (mỗi đợt dán một phễu). Tab nằm trên URL (?tab=overview|add|list|reports, ?nick= khi
 * thêm số cho một nick). Chủ doanh nghiệp thêm nick bằng mã QR; nhân viên dùng được mọi phần còn lại (BE kiểm quyền).
 */
export function ZaloPersonalHub() {
  const { me } = useSession();
  const tenantId = me.currentTenant?.id;
  const isOwner = me.currentTenant?.role === "owner";
  const summary = useApiData(() => call(() => api.GET("/zalo-outreach/summary")));
  const channels = useApiData(() => call(() => api.GET("/channels")));
  const members = useApiData(() => call(() => api.GET("/tenant/members")));
  // Người đang chăm sóc (robot trong văn phòng): tối đa 500 người cập nhật gần nhất.
  const targets = useApiData(() => call(() => api.GET("/zalo-outreach/targets")));
  // Chi phí AI tháng này (mặc định của BE: mùng 1 → hôm nay giờ VN). Chỉ chủ doanh nghiệp — nhân viên không gọi (BE trả 403).
  const costs = useApiData(() => (isOwner ? call(() => api.GET("/channels/costs")) : Promise.resolve({ ok: true as const, data: null })));
  // Số cần gọi điện (cả DN) — cùng số với huy hiệu menu Cần chăm sóc.
  const callCount = useApiData(() => call(() => api.GET("/care/count")));
  const searchParams = useSearchParams();
  const tab = toHubTab(searchParams.get("tab"));
  // Máy tính: thẻ lớn đã mở (dưới văn phòng), khu đang xem, yêu cầu lướt. Mở trang bằng link ?tab=… → thẻ đó mở sẵn, nhảy thẳng tới.
  const [opened, setOpened] = useState<CardTab[]>(() => (tab === "overview" ? [] : [tab]));
  const [view, setView] = useState<HubTab>(tab);
  const [scrollReq, setScrollReq] = useState<ScrollRequest | null>(() => (tab === "overview" ? null : { tab, n: 0 }));
  // Nick giao sẵn cho ô Thêm số (từ "Thêm số cho nick này" hoặc link &nick=). Bấm tab Thêm số không xóa — chữ đã dán không mất.
  const [addNick, setAddNick] = useState<string | null>(() => (tab === "add" ? searchParams.get("nick") : null));
  const [listPreset, setListPreset] = useState<ListPreset>({ state: null, nickId: null, batchId: null });
  const [boardVersion, setBoardVersion] = useState(0);
  const [splitFor, setSplitFor] = useState<string | null>(null);
  const [splitting, setSplitting] = useState(false);
  const [splitDone, setSplitDone] = useState<string | null>(null);
  const [splitProblem, setSplitProblem] = useState<ApiProblem | null>(null);
  const now = useNow();
  const desktop = useMediaQuery("(min-width: 768px)");
  const office = tab === "overview";
  // Văn phòng đang trên màn hình (máy tính: theo vị trí cuộn; điện thoại: theo tab) → mới hỏi lại người mỗi 20 giây.
  const officeOnScreen = desktop ? view === "overview" : office;

  const reloadSummary = summary.reload;
  const reloadChannels = channels.reload;
  const reloadMembers = members.reload;
  const reloadCosts = costs.reload;
  const reloadCallCount = callCount.reload;
  const reloadTargets = targets.reload;
  const reloadNicks = useCallback(() => {
    reloadSummary();
    reloadChannels();
    reloadCallCount();
  }, [reloadSummary, reloadChannels, reloadCallCount]);
  const reloadAll = useCallback(() => {
    reloadNicks();
    reloadTargets();
  }, [reloadNicks, reloadTargets]);

  // Đổi doanh nghiệp (thanh bên) không gắn lại trang → tải lại khi tenant đổi (lần đầu useApiData đã tự tải).
  const tenantRef = useRef(tenantId);
  useEffect(() => {
    if (tenantRef.current === tenantId) return;
    tenantRef.current = tenantId;
    reloadAll();
    reloadMembers();
    reloadCosts();
  }, [tenantId, reloadAll, reloadMembers, reloadCosts]);

  // Quay lại văn phòng (từ tab / thẻ khác) → tải lại người ngay, không đợi lượt hỏi kế tiếp.
  const officeRef = useRef(officeOnScreen);
  useEffect(() => {
    if (officeRef.current === officeOnScreen) return;
    officeRef.current = officeOnScreen;
    if (officeOnScreen) reloadTargets();
  }, [officeOnScreen, reloadTargets]);

  usePolling(true, reloadNicks, pollMs);
  usePolling(officeOnScreen, reloadTargets, pollMs);
  useEffect(() => {
    window.addEventListener("focus", reloadAll);
    return () => window.removeEventListener("focus", reloadAll);
  }, [reloadAll]);

  const personal = usePersonalChannel({ info: channels.data, reload: reloadAll });

  const nicks = useMemo(() => hubNicks(channels.data?.connections ?? [], summary.data ?? [], new Date(now)), [channels.data, summary.data, now]);
  const officeNicks = useMemo(() => nicks.map((h, i) => toOfficeNick(h, i, new Date(now))), [nicks, now]);
  const people = useOfficePeople(targets.data);
  const loaded = summary.data !== undefined && channels.data !== undefined;
  const loadProblem = (!summary.data && summary.problem) || (!channels.data && channels.problem) || null;
  const noNick = loaded && nicks.length === 0;
  const nickOptions = nicks.map((n) => ({ id: n.id, name: n.name }));
  const choices = nicks.map((n) => ({ id: n.id, name: n.name, receiving: n.receiving, reason: n.reason }));
  const canAddNick = isOwner && personal.configured && !personal.slots.full;
  const costReport = isOwner ? (costs.data ?? null) : null;
  const addNickNote = !personal.configured
    ? "Hệ thống chưa cấu hình kết nối Zalo cá nhân."
    : personal.slots.full
      ? `Đã đủ ${personal.slots.max} nick. Ngắt một nick để thêm nick khác.`
      : undefined;
  // "Đang chăm sóc" = đã mời, đã chào, đã kết bạn, đã trả lời (chưa tính người còn chờ lượt) — cùng số với văn phòng.
  const team = aggregate(officeNicks);
  const caring = team.invited + team.greeted + team.friend + team.replied;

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
  }, [tab, loaded, desktop]);

  /** Mở khu `next`: thẻ lớn hiện ra (lần đầu), tab tô sáng, trang lướt tới (máy tính). Chỉ đổi state — dùng được trong popstate. */
  const reveal = useCallback((next: HubTab, nickId: string | null) => {
    if (next !== "overview") setOpened((o) => (o.includes(next) ? o : [...o, next]));
    if (next === "add" && nickId) setAddNick(nickId);
    setView(next);
    setScrollReq((r) => ({ tab: next, n: (r?.n ?? 0) + 1 }));
  }, []);

  /** Đổi tab = đổi URL tại chỗ (không tải lại trang): gửi link, tải lại, nút Quay lại đều đúng tab. */
  function changeTab(next: HubTab, nickId: string | null = null) {
    const href = hubTabHref(next, nickId);
    if (`${window.location.pathname}${window.location.search}` !== href) window.history.pushState(null, "", href);
    reveal(next, nickId);
  }

  // Nút Quay lại / Tới của trình duyệt → mở + lướt tới khu trên URL.
  useEffect(() => {
    const onPop = () => {
      const p = new URLSearchParams(window.location.search);
      const t = toHubTab(p.get("tab"));
      reveal(t, t === "add" ? p.get("nick") : null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [reveal]);

  /** Đóng một thẻ lớn → lướt về khu ngay trên nó (thẻ trước, hoặc văn phòng). */
  function closeCard(t: CardTab) {
    const before = CARD_TABS.filter((x) => opened.includes(x) && CARD_TABS.indexOf(x) < CARD_TABS.indexOf(t));
    setOpened((o) => o.filter((x) => x !== t));
    changeTab(before.at(-1) ?? "overview");
  }

  function showList(preset: Partial<ListPreset>) {
    setListPreset({ state: preset.state ?? null, nickId: preset.nickId ?? null, batchId: preset.batchId ?? null });
    changeTab("list");
  }

  /** Nút sửa lỗi của một nick (chủ doanh nghiệp): quét lại mã QR / kết nối lại. */
  function fixFor(nickId: string): NickFix | null {
    const n = nicks.find((x) => x.id === nickId);
    if (!isOwner || !n?.connection) return null;
    const a = personal.actionsFor(n.connection);
    if (n.status.action === "rescan" && personal.configured) return { label: "Quét lại mã QR", icon: "rescan", busy: false, onClick: a.onRescan };
    if (n.status.action === "reconnect") return { label: "Kết nối lại", icon: "reconnect", busy: a.busy, onClick: a.onReconnect };
    return null;
  }

  async function redistribute(connectionId: string) {
    setSplitFor(null);
    setSplitting(true);
    setSplitDone(null);
    setSplitProblem(null);
    const result = await call(() => api.POST("/zalo-outreach/nicks/{connectionId}/redistribute", { params: { path: { connectionId } } }));
    setSplitting(false);
    if (!result.ok) return setSplitProblem(result.problem);
    setSplitDone(redistributeText(result.data));
    setBoardVersion((v) => v + 1);
    reloadAll();
  }

  const splitNick = officeNicks.find((n) => n.id === splitFor);
  const alerts = (
    <>
      {personal.alerts}
      {splitDone && (
        <Alert variant="success" role="status">
          <CircleCheck aria-hidden />
          <AlertTitle>{splitDone}</AlertTitle>
        </Alert>
      )}
      {splitProblem && (
        <Alert variant="destructive" role="alert">
          <CircleX aria-hidden />
          <AlertTitle>{problemMessage(splitProblem)}</AlertTitle>
        </Alert>
      )}
    </>
  );

  const officeProps: OfficeProps = {
    nicks: officeNicks,
    people,
    now,
    isOwner,
    members: members.data ?? [],
    slotsMax: personal.slots.max,
    canAddNick,
    addNickNote,
    costTotal: costReport ? personalCostTotal(costReport) : null,
    costOf: (id) => (costReport ? (costOf(costReport, id) ?? { costVnd: 0, costUsd: 0 }) : null),
    callCount: callCount.data ? { toCall: callCount.data.toCall, warm: callCount.data.toCallWarm } : null,
    onAddNumbers: (nickId) => changeTab("add", nickId),
    onShowList: (f) => showList({ state: f.state ?? null, nickId: f.nickId ?? null }),
    onAddNick: personal.startConnect,
    fixFor,
    onRedistribute: (id) => {
      if (!splitting) setSplitFor(id);
    },
    loaded,
    loadProblem,
    onRetry: reloadAll,
  };

  /**
   * Hàng tab. Trong văn phòng (máy tính) nằm trong viên tên trang và gọn dần theo chỗ trống (`d`); ngoài văn phòng rút gọn trên
   * điện thoại (bỏ biểu tượng, "Đang chăm sóc" → "Chăm sóc", máy hẹp hơn thì hàng tab cuộn ngang).
   */
  const current = desktop ? view : tab;
  const tabList = (d: NavDensity | null) => {
    const pad = d ? "px-3" : "max-sm:px-2.5";
    const icon = d ? (d.icons ? "" : "hidden") : "max-sm:hidden";
    const long = d ? (d.short ? "hidden" : "") : "max-sm:hidden";
    const short = d ? (d.short ? "" : "hidden") : "sm:hidden";
    return (
      <TabsList variant="pill" aria-label="Mục Zalo cá nhân" className={cn(d && "border-0 bg-transparent p-0 shadow-none")}>
        <TabsTrigger value="overview" className={pad}>
          <Building className={icon} aria-hidden />
          Văn phòng
        </TabsTrigger>
        <TabsTrigger value="add" className={pad}>
          <UserPlus className={icon} aria-hidden />
          Thêm số
        </TabsTrigger>
        <TabsTrigger value="list" className={pad}>
          <ListChecks className={icon} aria-hidden />
          <span className={long}>Đang chăm sóc</span>
          <span className={short}>Chăm sóc</span>
          {loaded && caring > 0 && (
            <span className={cn("rounded-full px-1.5 text-[12px] font-semibold tabular-nums", current === "list" ? "bg-white/20" : "bg-muted text-muted-foreground")}>
              {caring}
            </span>
          )}
        </TabsTrigger>
        <TabsTrigger value="reports" className={pad}>
          <ChartColumn className={icon} aria-hidden />
          Báo cáo
        </TabsTrigger>
      </TabsList>
    );
  };

  const onTabChange = (v: string) => changeTab(v === "add" || v === "list" || v === "reports" ? v : "overview");

  // Nội dung ba tab còn lại — dùng chung cho thẻ lớn trong văn phòng (máy tính) và trang thường (điện thoại).
  const tabBody: Record<CardTab, ReactNode> = {
    add: (
      <>
        {!loaded && !loadProblem && <div role="status" aria-label="Đang tải" className="skeleton h-96 rounded-2xl" />}
        {loadProblem && !loaded && <ErrorState problem={loadProblem} onRetry={reloadNicks} />}
        {loaded && (
          <AddPhones
            key={addNick ?? "auto"}
            nicks={choices}
            noNick={noNick}
            presetNickId={addNick}
            onCreated={() => {
              reloadSummary();
              reloadTargets();
              setBoardVersion((v) => v + 1);
            }}
            onShowBatch={(id) => showList({ batchId: id })}
            embedded={desktop}
          />
        )}
      </>
    ),
    list: (
      <TargetsBoard
        key={`${listPreset.batchId ?? "all"}|${listPreset.state ?? "all"}|${listPreset.nickId ?? "all"}`}
        version={boardVersion}
        initialBatchId={listPreset.batchId}
        initialState={listPreset.state}
        initialNickId={listPreset.nickId}
        nicks={nickOptions}
        members={members.data ?? []}
        onChanged={() => {
          reloadSummary();
          reloadTargets();
        }}
        onAdd={() => changeTab("add")}
        embedded={desktop}
      />
    ),
    reports: (
      <BatchReports nicks={nickOptions} isOwner={isOwner} onShowBatch={(id) => showList({ batchId: id })} onAdd={() => changeTab("add")} embedded={desktop} />
    ),
  };

  return (
    <>
      {desktop ? (
        // Máy tính: cả bốn tab ở trên nền chấm của văn phòng (thanh tab đứng yên); tab khác = thẻ lớn dưới văn phòng, lướt tới.
        <Tabs value={view} onValueChange={onTabChange} className="min-h-0 flex-1 gap-0">
          <OfficeDesktop
            {...officeProps}
            nav={tabList}
            alerts={alerts}
            sections={CARD_TABS.filter((t) => opened.includes(t)).map((t) => ({ tab: t, ...PANEL_TEXT[t], content: tabBody[t] }))}
            view={view}
            onView={setView}
            scrollTo={scrollReq}
            onCloseSection={closeCard}
          />
        </Tabs>
      ) : (
        <div className="flex flex-col gap-6 px-4 py-5 sm:px-6 md:px-8 md:py-8">
          <PageHeader
            title="Zalo cá nhân"
            description="Nick Zalo cá nhân của tiệm và những người bot đang chăm sóc."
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
                <Button className="h-11 sm:h-9" onClick={() => changeTab("add")}>
                  <ClipboardPaste aria-hidden />
                  Dán danh sách SĐT
                </Button>
              </>
            }
            help={
              <ol>
                <li>
                  Tab <strong>Văn phòng</strong>: mỗi điện thoại trên tủ là một nick (đèn xanh = đang chạy, cam = đang chậm lại, xám = tạm dừng hoặc
                  ngoài giờ, đỏ = mất kết nối). Mỗi robot là một người đang được chăm sóc, đi qua các quầy: Cổng nhận số → Gửi lời chào / Kết bạn →
                  Tư vấn → Lịch hẹn. Không liên lạc được thì robot sang Góc gọi điện. Bấm robot, quầy hoặc điện thoại để xem chi tiết.
                </li>
                <li>
                  Tab <strong>Thêm số</strong>: dán mỗi dòng một số. Chọn <strong>Chia tự động</strong> (nick khỏe nhận nhiều hơn, người đã quen nick
                  nào giữ nick đó) hoặc <strong>Giao cho một nick</strong>. Khung Xem trước cho biết mỗi nick nhận bao nhiêu, rồi tích xác nhận và bấm
                  Bắt đầu.
                </li>
                <li>
                  Tab <strong>Đang chăm sóc</strong>: từng người đang ở bước nào. Chọn nhiều người để đổi nhân viên, chuyển sang nick khác (chỉ người
                  đang chờ lượt) hoặc dừng.
                </li>
                <li>
                  Tab <strong>Báo cáo</strong>: mỗi đợt dán một thẻ — bao nhiêu số liên lạc được, bao nhiêu khách đã trả lời, bao nhiêu cần gọi điện.
                  Dán xong vài giờ (đặt ở Cài đặt → Thông báo), nhóm Telegram nhận báo cáo của đợt đó.
                </li>
              </ol>
            }
          />

          {alerts}

          <Tabs value={tab} onValueChange={onTabChange} className="gap-0">
            <div ref={tabStripRef} className="-mx-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
              {tabList(null)}
            </div>

            <TabsContent value="overview" className="pt-4">
              {office && <MobileOffice {...officeProps} />}
            </TabsContent>

            <TabsContent value="add" className="pt-4">
              {tab === "add" && tabBody.add}
            </TabsContent>

            <TabsContent value="list" className="pt-4">
              {tab === "list" && tabBody.list}
            </TabsContent>

            <TabsContent value="reports" className="pt-4">
              {tab === "reports" && tabBody.reports}
            </TabsContent>
          </Tabs>
        </div>
      )}

      {personal.dialogs}

      <AlertDialog open={splitFor !== null} onOpenChange={(open) => !open && setSplitFor(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Chia {splitNick?.people.waiting ?? 0} người đang chờ cho nick khác?</AlertDialogTitle>
            <AlertDialogDescription>
              Chỉ những người nick {splitNick?.name ?? ""} chưa liên hệ (đang chờ lượt) được chuyển sang các nick đang chạy khác; nick khỏe nhận nhiều
              hơn. Người nick này đã mời kết bạn hoặc đã nhắn vẫn ở lại, để khách không thấy hai nick lạ cùng nhắn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction onClick={() => splitFor && void redistribute(splitFor)}>Chia lại</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
