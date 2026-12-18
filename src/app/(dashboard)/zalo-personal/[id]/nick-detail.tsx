"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  CirclePause,
  CircleX,
  Gauge,
  Globe,
  Hourglass,
  LoaderCircle,
  Lock,
  Plus,
  RefreshCw,
  ScanQrCode,
  Settings2,
  ShieldOff,
  Shuffle,
  Smartphone,
  Snail,
  Sprout,
  Timer,
  Unplug,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { SectionHeader, PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api, type ChannelConnection } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { formatVnDayMonth } from "@/lib/format";
import { useApiData, useNow, usePolling } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { outreachStateOf } from "@/lib/zalo-outreach";
import { brakeInfo, modeLabel, newNickLine, nextSendLabel, proxyLine, ratesInfo, safetyModel, usageRows, type BrakeLevel, type UsageRow } from "@/lib/zalo-pacing";
import {
  activityName,
  activityVerb,
  allocationRows,
  endedLine,
  etaPhrase,
  funnel,
  hubNicks,
  hubTabHref,
  redistributeText,
  timeAgo,
  type HubNick,
  type OutreachActivity,
  type OutreachAllocation,
} from "@/lib/zalo-personal-hub";
import { ToCallBadge } from "../call-list-banner";
import { AllocationBars, BookedBadge, FunnelBar, FunnelLegend, NickStatusPill, NickTile, stateIcons, UsageBars } from "../nick-visuals";
import { TargetsBoard } from "../targets-board";
import { usePersonalChannel, type NickActions } from "../use-personal-channel";
import { PersonalSimulator } from "../zalo-personal-simulator";
import { NickCostCard } from "./nick-cost-card";

const pollMs = 20_000;

const brakeIcons: Record<BrakeLevel, LucideIcon> = { normal: CircleCheck, slow: Snail, paused: CirclePause };

/** Nhãn ngắn cho 3 thanh "hôm nay". */
const usageLabels: Record<UsageRow["key"], string> = { invites: "Lời mời kết bạn", newContacts: "Người mới", messages: "Tin đã gửi" };

const toneText: Record<string, string> = {
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  muted: "text-muted-foreground",
  primary: "text-foreground",
  ai: "text-ai",
};

const toneDot: Record<string, string> = {
  success: "bg-success/12 text-success",
  warning: "bg-warning/12 text-warning",
  destructive: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
  primary: "bg-muted text-foreground/75",
  ai: "bg-ai-soft text-ai",
};

/**
 * Trang chi tiết một nick Zalo cá nhân: trạng thái + việc cần làm (quét lại QR / kết nối lại), phễu chăm sóc lớn, hôm nay đã dùng
 * bao nhiêu + phanh + tỷ lệ 7 ngày, hoạt động gần đây, chia lại hàng chờ cho nick khác, cài đặt nick (nhịp gửi, tạm im, bạn bè, IP
 * riêng — chuyển từ trang Kênh), và danh sách người của nick này. Chủ doanh nghiệp sửa; nhân viên xem (chia lại hàng chờ thì được).
 */
export function NickDetail({ connectionId }: { connectionId: string }) {
  const { me } = useSession();
  const router = useRouter();
  const tenantId = me.currentTenant?.id;
  const isOwner = me.currentTenant?.role === "owner";
  const channels = useApiData(() => call(() => api.GET("/channels")));
  const summary = useApiData(() => call(() => api.GET("/zalo-outreach/summary")));
  const members = useApiData(() => call(() => api.GET("/tenant/members")));
  const now = useNow();
  const [boardVersion, setBoardVersion] = useState(0);
  const [confirmSplit, setConfirmSplit] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [splitResult, setSplitResult] = useState<OutreachAllocation[] | null>(null);
  const [splitProblem, setSplitProblem] = useState<ApiProblem | null>(null);

  const reloadChannels = channels.reload;
  const reloadSummary = summary.reload;
  const reloadMembers = members.reload;
  const reloadNicks = useCallback(() => {
    reloadChannels();
    reloadSummary();
  }, [reloadChannels, reloadSummary]);

  const tenantRef = useRef(tenantId);
  useEffect(() => {
    if (tenantRef.current === tenantId) return;
    tenantRef.current = tenantId;
    reloadNicks();
    reloadMembers();
  }, [tenantId, reloadNicks, reloadMembers]);

  usePolling(true, reloadNicks, pollMs);
  useEffect(() => {
    window.addEventListener("focus", reloadNicks);
    return () => window.removeEventListener("focus", reloadNicks);
  }, [reloadNicks]);

  // Ngắt nick = xóa kết nối ở BE → trang này không còn gì để xem, quay về danh sách nick.
  const personal = usePersonalChannel({ info: channels.data, reload: reloadNicks, onDisconnected: () => router.push("/zalo-personal") });

  const loaded = channels.data !== undefined && summary.data !== undefined;
  const loadProblem = (!channels.data && channels.problem) || (!summary.data && summary.problem) || null;
  const nicks = hubNicks(channels.data?.connections ?? [], summary.data ?? [], new Date(now));
  const nick = nicks.find((n) => n.id === connectionId);

  async function redistribute() {
    setConfirmSplit(false);
    setSplitting(true);
    setSplitResult(null);
    setSplitProblem(null);
    const result = await call(() => api.POST("/zalo-outreach/nicks/{connectionId}/redistribute", { params: { path: { connectionId } } }));
    setSplitting(false);
    if (!result.ok) return setSplitProblem(result.problem);
    setSplitResult(result.data);
    setBoardVersion((v) => v + 1);
    reloadNicks();
  }

  if (!loaded) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        {loadProblem ? (
          <ErrorState problem={loadProblem} onRetry={reloadNicks} />
        ) : (
          <div role="status" aria-label="Đang tải nick" className="flex flex-col gap-4">
            <div className="skeleton h-12 w-64 rounded-xl" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="skeleton h-72 rounded-2xl" />
              <div className="skeleton h-72 rounded-2xl" />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!nick) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <EmptyState icon={Smartphone} title="Không tìm thấy nick này" description="Nick có thể đã bị ngắt kết nối. Xem các nick đang có ở trang Zalo cá nhân.">
          <Link href="/zalo-personal" className={cn(buttonVariants(), "h-11 sm:h-9")}>
            Về trang Zalo cá nhân
          </Link>
        </EmptyState>
      </div>
    );
  }

  const c = nick.connection;
  const s = nick.summary;
  const status = nick.status;
  const actions = c ? personal.actionsFor(c) : null;
  const connectedAt = c?.personal?.connectedAt ?? c?.createdAt ?? null;
  const addHref = hubTabHref("add", connectionId);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/zalo-personal", label: "Zalo cá nhân" }}
        title={
          <span className="flex items-center gap-3">
            <NickTile name={nick.name} />
            <span className="min-w-0 break-words">{nick.name}</span>
          </span>
        }
        helpKey="zalo-personal-nick"
        description={`Nick Zalo cá nhân${connectedAt ? ` · kết nối từ ${formatVnDayMonth(connectedAt)}` : ""}`}
        meta={
          <div className="flex flex-col gap-1.5 pt-1">
            <NickStatusPill status={status} />
            {status.detail && <p className={cn("max-w-2xl text-sm text-pretty", status.tone === "destructive" ? "text-destructive" : "text-muted-foreground")}>{status.detail}</p>}
          </div>
        }
        actions={<HeaderActions nick={nick} canEdit={isOwner} canRescan={personal.configured} actions={actions} addHref={addHref} />}
        help={
          <ul>
            <li>Số lớn là người nick này còn đang chăm sóc; thanh màu là các bước Chờ lượt → Đã mời/kết bạn → Đã nhắn → Đã trả lời.</li>
            <li>
              <strong>Chia lại hàng chờ</strong>: chuyển những người nick này chưa liên hệ sang các nick đang chạy khác (khi nick này mất kết nối,
              bị phanh hoặc bạn muốn nghỉ nick). Người đã được nhắn vẫn ở lại.
            </li>
            <li>
              <strong>Chi phí AI</strong> (chủ doanh nghiệp): tiền gọi AI của nick, đổi ra đồng theo giá bán USD của Vietcombank từng ngày. Rê hoặc
              chạm vào cột để xem từng ngày.
            </li>
            <li>Cài đặt nick (nhịp gửi, tạm im khi bạn nhắn tay, bạn bè, IP riêng) chỉ chủ doanh nghiệp đổi được.</li>
          </ul>
        }
      />

      {personal.alerts}

      {!isOwner && (
        <Alert>
          <Lock aria-hidden />
          <AlertDescription>Bạn đang xem với quyền nhân viên: xem, thêm số và chia lại hàng chờ được; đổi cài đặt nick do chủ doanh nghiệp làm.</AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <FunnelPanel
          nick={nick}
          now={now}
          splitting={splitting}
          onSplit={() => setConfirmSplit(true)}
          result={splitResult}
          problem={splitProblem}
          nameOf={(id) => nicks.find((n) => n.id === id)?.name}
        />
        <TodayPanel connection={c} nick={nick} />
      </div>

      {/* Tiền AI chỉ chủ doanh nghiệp xem (BE trả 403 cho nhân viên) → nhân viên không gọi API này. */}
      {isOwner && <NickCostCard connectionId={connectionId} />}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ActivityTimeline recent={s?.recent ?? []} now={now} />
        {c && <SettingsPanel connection={c} canEdit={isOwner} actions={actions} />}
      </div>

      <section aria-labelledby="nick-people" className="flex flex-col gap-4">
        <SectionHeader
          title={<span id="nick-people">Người của nick này</span>}
          description="Chỉ những người nick này phụ trách. Bấm một người để mở hội thoại; chọn nhiều người để đổi nhân viên, chuyển nick hoặc dừng."
        />
        <TargetsBoard
          version={boardVersion}
          initialBatchId={null}
          scopeNickId={connectionId}
          nicks={nicks.map((n) => ({ id: n.id, name: n.name }))}
          members={members.data ?? []}
          onChanged={reloadNicks}
          onAdd={() => router.push(addHref)}
        />
      </section>

      {personal.fakeMode && isOwner && c && <PersonalSimulator connection={c} onDone={reloadNicks} />}

      {personal.dialogs}

      <AlertDialog open={confirmSplit} onOpenChange={setConfirmSplit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Chia {s?.queued ?? 0} người đang chờ cho nick khác?</AlertDialogTitle>
            <AlertDialogDescription>
              Chỉ những người nick {nick.name} chưa liên hệ (đang chờ lượt) được chuyển sang các nick đang chạy khác; nick khỏe nhận nhiều hơn. Người
              nick này đã mời kết bạn hoặc đã nhắn vẫn ở lại, để khách không thấy hai nick lạ cùng nhắn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction onClick={() => void redistribute()}>Chia lại</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/zalo-personal"
      className="-ml-1 inline-flex min-h-8 w-fit items-center gap-1 rounded-md px-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-11"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Zalo cá nhân
    </Link>
  );
}

/** Thao tác đầu trang: việc cần làm theo trạng thái (chủ doanh nghiệp), thêm số (mọi người), ngắt kết nối (chủ doanh nghiệp). */
function HeaderActions({
  nick,
  canEdit,
  canRescan,
  actions,
  addHref,
}: {
  nick: HubNick;
  canEdit: boolean;
  canRescan: boolean;
  actions: NickActions | null;
  addHref: string;
}) {
  const a = actions;
  return (
    <>
      {canEdit && a && nick.status.action === "rescan" && canRescan && (
        <Button className="h-11 sm:h-9" onClick={a.onRescan}>
          <ScanQrCode aria-hidden />
          Quét lại mã QR
        </Button>
      )}
      {canEdit && a && nick.status.action === "reconnect" && (
        <Button className="h-11 sm:h-9" onClick={a.onReconnect} disabled={a.busy}>
          <RefreshCw className={cn(a.busy && "animate-spin motion-reduce:animate-none")} aria-hidden />
          Kết nối lại
        </Button>
      )}
      <Link href={addHref} className={cn(buttonVariants({ variant: nick.status.action ? "outline" : "default" }), "h-11 sm:h-9")}>
        <Plus aria-hidden />
        Thêm số cho nick này
      </Link>
      {canEdit && a && (
        <Button variant="ghost" className="h-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:h-9" onClick={a.onDisconnect}>
          <Unplug aria-hidden />
          Ngắt kết nối
        </Button>
      )}
    </>
  );
}

/** Phễu lớn + hàng chờ + nút chia lại hàng chờ (và kết quả). */
function FunnelPanel({
  nick,
  now,
  splitting,
  onSplit,
  result,
  problem,
  nameOf,
}: {
  nick: HubNick;
  now: number;
  splitting: boolean;
  onSplit: () => void;
  result: OutreachAllocation[] | null;
  problem: ApiProblem | null;
  nameOf: (id: string) => string | undefined;
}) {
  const s = nick.summary;
  const f = funnel(s?.stateCounts);
  const ended = endedLine(f);
  const queued = s?.queued ?? 0;
  const noOther = problem?.code === "zalo_personal_no_running_nick";
  return (
    <section aria-labelledby="funnel-title" className="surface flex min-w-0 flex-col gap-5 rounded-2xl p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="funnel-title" className="text-sm font-medium text-muted-foreground">
            Đang chăm sóc
          </h2>
          <p className="flex items-baseline gap-2">
            <span className="num-display text-[56px] leading-none sm:text-[64px]">{f.caring}</span>
            <span className="text-base text-muted-foreground">người</span>
          </p>
        </div>
        <BookedBadge count={s?.booked ?? 0} />
        <ToCallBadge count={s?.toCall} />
      </div>
      <FunnelBar funnel={f} size="lg" />
      <FunnelLegend funnel={f} columns={4} />
      {ended && <p className="text-sm text-muted-foreground">{ended}</p>}

      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm">
          <Hourglass className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          {queued > 0 ? (
            <span>
              <span className="font-semibold tabular-nums">{queued}</span> người chờ lượt
              <span className="text-muted-foreground"> · {s?.nextSendAt ? nextSendLabel(s.nextSendAt, new Date(now)) : etaPhrase(s?.etaDays ?? 0)}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Không ai chờ lượt</span>
          )}
        </p>
        <Button
          variant="outline"
          className="h-11 sm:h-9"
          disabled={queued === 0 || splitting}
          title={queued === 0 ? "Không có ai đang chờ lượt để chia." : undefined}
          onClick={onSplit}
        >
          {splitting ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Shuffle aria-hidden />}
          Chia lại hàng chờ cho nick khác
        </Button>
      </div>

      {result && (
        <Alert variant="success" role="status">
          <CircleCheck aria-hidden />
          <AlertTitle>{redistributeText(result)}</AlertTitle>
          {result.some((r) => r.assigned > 0) && (
            <AlertDescription>
              <AllocationBars rows={allocationRows(result.filter((r) => r.assigned > 0), nameOf)} className="mt-1 w-full max-w-lg" />
            </AlertDescription>
          )}
        </Alert>
      )}
      {problem && (
        <Alert variant={noOther ? "warning" : "destructive"}>
          <CircleAlert aria-hidden />
          <AlertDescription>
            {noOther
              ? "Không còn nick nào khác đang chạy để nhận những người này. Kết nối thêm nick, hoặc chờ nick khác chạy lại rồi thử lại."
              : problemMessage(problem)}
          </AlertDescription>
        </Alert>
      )}
    </section>
  );
}

/** Hôm nay đã dùng bao nhiêu + phanh tự động + tỷ lệ 7 ngày + bậc nick mới. */
function TodayPanel({ connection, nick }: { connection: ChannelConnection | undefined; nick: HubNick }) {
  const safety = safetyModel(connection, nick.summary);
  const rows =
    safety?.limits && safety.usage ? usageRows(safety.limits, safety.usage).map((r) => ({ ...r, label: usageLabels[r.key] })) : [];
  const brake = safety
    ? brakeInfo({ level: safety.level, reason: safety.levelReason, pausedUntil: safety.pausedUntil, mode: safety.mode, autoBrake: safety.autoBrake })
    : null;
  const BrakeIcon = brake ? (brake.brakeOn ? brakeIcons[brake.level] : ShieldOff) : null;
  const rates = safety?.rates ? ratesInfo(safety.rates) : null;
  const newNick = safety ? newNickLine(safety.limits?.newNickWeek, safety.connectedAt) : null;

  return (
    <section aria-labelledby="today-title" className="surface flex min-w-0 flex-col gap-4 rounded-2xl p-4 sm:p-5">
      <h2 id="today-title" className="text-sm font-semibold">
        Hôm nay
      </h2>
      {rows.length > 0 ? <UsageBars rows={rows} labelWidth="w-28" /> : <p className="text-sm text-muted-foreground">Chưa có số liệu hôm nay.</p>}
      {(brake || rates || newNick) && (
        <div className="flex flex-col gap-2.5 border-t pt-3">
          {brake && BrakeIcon && (
            <p className="flex items-start gap-2 text-sm">
              <BrakeIcon className={cn("mt-0.5 size-4 shrink-0", toneText[brake.tone])} aria-hidden />
              <span className="text-pretty">
                <span className="font-medium">Phanh tự động: {brake.label.toLowerCase()}.</span>{" "}
                <span className="text-muted-foreground">{brake.text}</span>
              </span>
            </p>
          )}
          {rates && (
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Activity className="mt-px size-3.5 shrink-0" aria-hidden />
              <span className="text-pretty">
                {rates.line}
                {rates.band && <span className={cn("font-medium", toneText[rates.band.tone])}> · {rates.band.label}</span>}
                {rates.note && <span className="block">{rates.note}</span>}
              </span>
            </p>
          )}
          {newNick && (
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Sprout className="mt-px size-3.5 shrink-0" aria-hidden />
              {newNick}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Dòng thời gian việc gần nhất của nick (tối đa 5 việc, mới nhất trước). */
function ActivityTimeline({ recent, now }: { recent: OutreachActivity[]; now: number }) {
  return (
    <section aria-labelledby="activity-title" className="surface flex min-w-0 flex-col gap-4 rounded-2xl p-4 sm:p-5">
      <h2 id="activity-title" className="text-sm font-semibold">
        Hoạt động gần đây
      </h2>
      {recent.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có hoạt động chăm sóc nào. Thêm số cho nick này để bot bắt đầu.</p>
      ) : (
        <ol className="relative flex flex-col gap-4 before:absolute before:top-4 before:bottom-4 before:left-4 before:w-px before:bg-border">
          {recent.map((a) => {
            const info = outreachStateOf(a.state);
            const Icon = stateIcons[info.value] ?? CircleX;
            const sub = [a.name?.trim() ? a.phoneMasked : null, timeAgo(a.at, now)].filter(Boolean).join(" · ");
            return (
              <li key={`${a.targetId}-${a.at}`} className="relative flex items-start gap-3">
                <span className="relative z-10 rounded-full bg-card p-0.5" aria-hidden>
                  <span className={cn("flex size-7 items-center justify-center rounded-full", toneDot[info.tone])}>
                    <Icon className="size-3.5" />
                  </span>
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1">
                  <p className="text-sm text-pretty">
                    <span className="font-medium">{activityVerb(a.state)}</span>
                    <span className="text-muted-foreground"> · </span>
                    {activityName(a)}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">{sub}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Cài đặt nick (chuyển từ trang Kênh): mỗi dòng một cài đặt + giá trị hiện tại + nút mở hộp sửa (chủ doanh nghiệp). */
function SettingsPanel({ connection: c, canEdit, actions: a }: { connection: ChannelConnection; canEdit: boolean; actions: NickActions | null }) {
  const p = c.personal;
  const limits = p?.limits;
  const brakeOn = (p?.pacingMode ?? "safe") !== "custom" || (p?.autoBrake ?? true);
  const pause = p?.staffPauseMinutes ?? 30;
  const pending = p?.pendingPeers ?? 0;
  const ip = proxyLine(p?.proxy);
  const ipValue = ip.text.replace(/^IP riêng:\s*/, "");

  return (
    <section aria-labelledby="settings-title" className="surface flex min-w-0 flex-col rounded-2xl p-4 sm:p-5">
      <h2 id="settings-title" className="flex items-center gap-2 text-sm font-semibold">
        <Settings2 className="size-4 text-muted-foreground" aria-hidden />
        Cài đặt nick
      </h2>
      <ul className="mt-2 flex flex-col">
        <SettingRow
          icon={Gauge}
          label="Nhịp gửi"
          value={`${modeLabel(p?.pacingMode ?? "safe")} · phanh tự động ${brakeOn ? "bật" : "tắt"}`}
          sub={limits ? `Hôm nay tối đa ${limits.invitesPerDay} lời mời, ${limits.newContactsPerDay} người mới, ${limits.messagesPerDay} tin.` : null}
          warn={!brakeOn}
          action={canEdit && a ? <RowButton onClick={a.onPacing}>Đổi nhịp gửi</RowButton> : null}
        />
        <SettingRow
          icon={Timer}
          label="Khi bạn nhắn tay trên điện thoại"
          value={pause > 0 ? `Bot tạm im ${pause} phút ở hội thoại đó` : "Bot không tạm im"}
          sub={p?.treatFriendsAsCustomers ? "Bạn bè Zalo được coi là khách (bot trả lời cả bạn bè)." : "Bạn bè Zalo được giữ riêng tư cho tới khi bạn đánh dấu là khách."}
          action={canEdit && a ? <RowButton onClick={a.onSettings}>Sửa cài đặt</RowButton> : null}
        />
        <SettingRow
          icon={UsersRound}
          label="Bạn bè nhắn vào nick"
          value={pending > 0 ? `${pending} người chờ phân loại` : "Không có ai chờ phân loại"}
          sub="Chọn từng người là khách (bot trả lời) hay riêng tư (bot bỏ qua)."
          highlight={pending > 0}
          action={canEdit && a ? <RowButton onClick={a.onPeers}>{pending > 0 ? "Phân loại" : "Xem"}</RowButton> : null}
        />
        <SettingRow
          icon={Globe}
          label="IP riêng"
          value={ipValue.charAt(0).toUpperCase() + ipValue.slice(1)}
          sub="Mỗi nick một đường kết nối riêng để Zalo không thấy nhiều nick chung một chỗ. Remi quản lý."
          warn={ip.state === "failing"}
        />
      </ul>
    </section>
  );
}

function SettingRow({
  icon: Icon,
  label,
  value,
  sub,
  action,
  warn = false,
  highlight = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string | null;
  action?: ReactNode;
  warn?: boolean;
  highlight?: boolean;
}) {
  return (
    <li className="flex flex-col gap-2 border-b py-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon className={cn("mt-0.5 size-4 shrink-0", warn ? "text-warning" : "text-muted-foreground")} aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={cn("text-sm font-medium", warn && "text-warning")}>
            {highlight ? <span className="rounded-md bg-lime px-1.5 py-0.5 text-lime-foreground">{value}</span> : value}
          </p>
          {sub && <p className="text-xs text-pretty text-muted-foreground">{sub}</p>}
        </div>
      </div>
      {action && <div className="shrink-0 pl-7 sm:pl-0">{action}</div>}
    </li>
  );
}

function RowButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="outline" size="sm" className="h-10 sm:h-8" onClick={onClick}>
      {children}
    </Button>
  );
}
