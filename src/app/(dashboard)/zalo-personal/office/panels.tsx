"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Bot,
  CalendarCheck,
  ChevronRight,
  Inbox,
  MessagesSquare,
  PhoneCall,
  Plus,
  QrCode,
  RefreshCw,
  ScanQrCode,
  Send,
  Smartphone,
  Shuffle,
  UserPlus,
  Wallet,
  WifiOff,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatedNumber } from "@/components/common/animated-number";
import { LeadStatusBadge } from "@/components/common/lead-status-badge";
import { Button } from "@/components/ui/button";
import type { TenantMember } from "@/lib/api/client";
import { formatUsdCost, formatVndCost } from "@/lib/ai-cost";
import { formatVnDayTime } from "@/lib/format";
import {
  NICK_LIGHT,
  ROBOT_STATES,
  STATIONS,
  STEPS,
  STEP_LABEL,
  ZONE_NAMES,
  accessoryOf,
  aggregate,
  endedText,
  journey,
  nickLight,
  nickLineText,
  running,
  shortWhen,
  stationCount,
  zoneStats,
  type OfficeNick,
  type OfficePerson,
  type OfficeScene,
  type OfficeSelection,
  type Robot,
  type StationId,
  type ZoneId,
} from "@/lib/office/scene";
import { originShort, targetHref } from "@/lib/zalo-outreach";
import { activityVerb } from "@/lib/zalo-personal-hub";
import { cn } from "@/lib/utils";
import { RobotFigure } from "./robot";
import { ICONS, ZoneIcon } from "./stage-parts";

/** Việc sửa lỗi kết nối của một nick (chủ doanh nghiệp): quét lại mã QR / kết nối lại. */
export type NickFix = { label: string; icon: "rescan" | "reconnect"; busy: boolean; onClick: () => void };

/** Mọi thứ thẻ thông tin cần (dữ liệu + thao tác do trang Zalo cá nhân cung cấp). */
export type OfficeCtx = {
  scene: OfficeScene;
  nicks: OfficeNick[];
  people: OfficePerson[];
  now: number;
  isOwner: boolean;
  members: TenantMember[];
  slotsMax: number;
  canAddNick: boolean;
  addNickNote?: string;
  /** Chi phí AI tháng này của các nick cá nhân (chủ doanh nghiệp; null = không hiện). */
  costTotal: { vnd: number; usd: number } | null;
  costOf: (nickId: string) => { costVnd: number; costUsd: number } | null;
  /** Số cần gọi điện cả doanh nghiệp (trang Cần chăm sóc). */
  callCount: { toCall: number; warm: number } | null;
  onOpen: (sel: OfficeSelection) => void;
  onClose: () => void;
  onAddNumbers: (nickId: string | null) => void;
  onShowList: (f: { state?: string | null; nickId?: string | null }) => void;
  onAddNick: () => void;
  fixFor: (nickId: string) => NickFix | null;
  onRedistribute: (nickId: string) => void;
};

// ---------------------------------------------------------------------------------------------------------------------
// Mảnh nhỏ
// ---------------------------------------------------------------------------------------------------------------------

function Pill({ icon: Icon, color, children }: { icon: LucideIcon; color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap" style={{ color }}>
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}

function Bar({ label, value, max, warn = false }: { label: string; value: number; max?: number; warn?: boolean }) {
  const r = max ? Math.min(1, value / max) : 0;
  return (
    <div>
      <div className="flex justify-between gap-2 text-[13px]">
        <span className="truncate text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{max ? `${value}/${max}` : value}</span>
      </div>
      {max ? (
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
          <div className={cn("h-full rounded-full", warn && r >= 0.7 ? "bg-warning" : "bg-foreground")} style={{ width: `${r * 100}%` }} />
        </div>
      ) : null}
    </div>
  );
}

function BigNumber({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0">
      <AnimatedNumber value={value} className="num-display block text-[40px] leading-none" />
      <div className="mt-1 truncate text-[12px] text-muted-foreground">{label}</div>
    </div>
  );
}

export function CloseBtn({ onClose, label = "Đóng" }: { onClose: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      title={label === "Đóng" ? undefined : label}
      className="grid size-9 flex-none cursor-pointer place-items-center rounded-full border border-border transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:size-11"
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-1 text-[13px] font-semibold">{children}</h3>;
}

/** Dòng danh sách bấm được trong thẻ (mở robot / nick / hội thoại). */
function RowButton({ onClick, children, className }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2 border-b border-border py-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
        className,
      )}
    >
      {children}
    </button>
  );
}

function CallListLink({ count, warm }: { count: number; warm?: number }) {
  return (
    <Link
      href="/care#call-list"
      className="group mt-4 flex items-center gap-2.5 rounded-2xl bg-warning/[0.08] px-3 py-2.5 text-[13px] transition-colors hover:bg-warning/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <PhoneCall className="size-4 shrink-0 text-warning" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="font-semibold tabular-nums">{count}</span> số cần gọi điện
        {warm ? <span className="text-muted-foreground"> · {warm} khách từng tư vấn — gọi trước</span> : null}
      </span>
      <span className="flex shrink-0 items-center gap-1 font-medium">
        Mở danh sách
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </span>
    </Link>
  );
}

function CostLine({ vnd, usd, label }: { vnd: number; usd: number; label: string }) {
  return (
    <p className="mt-4 flex items-center gap-1.5 text-[13px]" title={`≈ ${formatUsdCost(usd)}`}>
      <Wallet className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="text-muted-foreground">{label}:</span> <span className="font-semibold tabular-nums">{formatVndCost(vnd, usd)}</span>
      <span className="sr-only">, khoảng {formatUsdCost(usd)}</span>
    </p>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Hôm nay của đội
// ---------------------------------------------------------------------------------------------------------------------

function TeamPanel({ ctx }: { ctx: OfficeCtx }) {
  const { scene } = ctx;
  if (scene.noNick)
    return (
      <div className="p-5">
        <div className="flex items-start gap-3">
          <h2 className="flex-1 font-display text-[20px] leading-tight font-semibold">Hôm nay của đội</h2>
          <CloseBtn onClose={ctx.onClose} />
        </div>
        <p className="mt-1 text-[14px] text-muted-foreground">Số liệu sẽ hiện ở đây ngay khi có nick đầu tiên.</p>
        <ul className="mt-5 space-y-3 text-[14px]">
          {(
            [
              [Smartphone, `Nick Zalo là điện thoại cắm trên tủ, tối đa ${ctx.slotsMax || 1} chiếc`],
              [Bot, "Mỗi robot là một người đang được chăm sóc"],
              [CalendarCheck, "Robot đi qua các quầy cho tới khi khách đặt lịch"],
            ] as const
          ).map(([Icon, t]) => (
            <li key={t} className="flex items-start gap-3">
              <Icon className="mt-0.5 size-[18px] flex-none text-muted-foreground" aria-hidden />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  const f = scene.funnel;
  const a = scene.agg;
  const steps: [string, number][] = [
    ["Nhận số", f.received],
    ["Đã chào / mời", f.greeted],
    ["Đã trả lời", f.replied],
    ["Thành khách", f.booked],
  ];
  const max = Math.max(1, f.received);
  const ended = endedText(scene.stateCounts);
  return (
    <div className="p-5">
      <div className="flex items-start gap-3">
        <h2 className="flex-1 font-display text-[20px] leading-tight font-semibold">Hôm nay của đội</h2>
        <CloseBtn onClose={ctx.onClose} />
      </div>
      <p className="mt-1 text-[13px] text-muted-foreground">Mỗi robot là một người đang được chăm sóc. Bấm robot, quầy hoặc điện thoại để xem chi tiết.</p>
      <ol className="mt-4 space-y-2" aria-label="Phễu chăm sóc">
        {steps.map(([label, v], i) => (
          <li key={label} className="flex items-center gap-3 text-[13px]">
            <span className="w-24 flex-none truncate">{label}</span>
            <span className="h-6 flex-1 overflow-hidden rounded-full bg-muted">
              <span
                className={cn("block h-full rounded-full", i === 3 ? "bg-lime" : "bg-foreground")}
                style={{ width: `${Math.max(4, (v / max) * 100)}%`, opacity: i === 3 ? 1 : 1 - i * 0.18 }}
              />
            </span>
            <span className="w-10 text-right font-semibold tabular-nums">{v}</span>
          </li>
        ))}
      </ol>
      {ended && <p className="mt-2 text-[12px] text-muted-foreground">{ended}</p>}
      <div className="mt-6 grid grid-cols-3 gap-3 border-t border-border pt-5">
        <BigNumber value={a.invited + a.greeted + a.friend + a.replied} label="Đang chăm sóc" />
        <BigNumber value={a.replied} label="Đang tư vấn" />
        <BigNumber value={a.upcoming} label="Lịch hẹn" />
      </div>
      <div className="mt-5 space-y-2.5">
        <Bar label="Tin đã gửi hôm nay" value={a.msgUsed} max={a.msgLimit} warn />
        <Bar label="Người mới hôm nay" value={a.newUsed} max={a.newLimit} warn />
      </div>
      <p className="mt-5 flex items-center gap-2 text-[13px]">
        <Smartphone className="size-4 text-muted-foreground" aria-hidden />
        {nickLineText(scene.nickLine)}
      </p>
      {ctx.costTotal && <CostLine vnd={ctx.costTotal.vnd} usd={ctx.costTotal.usd} label="Chi phí AI tháng này (các nick)" />}
      {ctx.callCount && ctx.callCount.toCall > 0 && <CallListLink count={ctx.callCount.toCall} warm={ctx.callCount.warm} />}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Một người (robot)
// ---------------------------------------------------------------------------------------------------------------------

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border py-1.5 text-[13px]">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium">{children}</dd>
    </div>
  );
}

function PersonPanel({ robot, ctx }: { robot: Robot; ctx: OfficeCtx }) {
  const p = robot.person;
  const st = ROBOT_STATES[robot.state];
  const StIcon = ICONS[st.icon];
  const StepIcon = stepIcon[robot.station];
  const toCall = robot.station === "call";
  const stepIdx = STEPS.findIndex(([, ss]) => ss.includes(p.status));
  const staff = p.assignedUserId ? ctx.members.find((m) => m.userId === p.assignedUserId)?.name : null;
  const origin = originShort(p.origin);
  const nextAction = p.nextActionAt && new Date(p.nextActionAt).getTime() > ctx.now ? p.nextActionAt : null;
  const steps = journey(p);
  return (
    <div className="p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-14 w-12 flex-none items-end justify-center">
          <RobotFigure state={robot.state} accessory={accessoryOf(robot.nick.index)} size={50} act={robot.act} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[20px] leading-tight font-semibold">
            {p.name}{" "}
            {p.phone && p.phone !== p.name && <span className="text-[15px] font-medium text-muted-foreground tabular-nums">{p.phone}</span>}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Pill icon={StepIcon} color="var(--foreground)">
              {STEP_LABEL[p.status]}
            </Pill>
            <Pill icon={StIcon} color={st.color}>
              {st.label}
            </Pill>
          </div>
        </div>
        <CloseBtn onClose={ctx.onClose} />
      </div>
      <p className="mt-3 flex items-center gap-2 text-[14px]">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: accessoryOf(robot.nick.index) }} aria-hidden="true" />
        <span className="truncate">
          Nick {robot.nick.name} đang chăm sóc · ở {STATIONS[robot.station].name}
        </span>
      </p>
      <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Các bước chăm sóc">
        {STEPS.map(([label], i) => {
          const done = !toCall && i <= stepIdx;
          return (
            <li key={label} className="min-w-0">
              <span className={cn("block h-1.5 rounded-full", done ? (i === 3 ? "bg-lime" : "bg-foreground") : "bg-border")} />
              <span className={cn("mt-1 block truncate text-[12px]", done ? "font-medium" : "text-muted-foreground")}>{label}</span>
            </li>
          );
        })}
      </ol>
      {toCall && (
        <p className="mt-3 rounded-2xl bg-tint-peach px-3 py-2 text-[13px] text-pretty">
          Bot không nhắn lại số này — đã ghi vào danh sách cho nhân viên gọi điện.{" "}
          <Link href="/care#call-list" className="font-medium underline underline-offset-4">
            Mở danh sách gọi
          </Link>
        </p>
      )}
      <dl className="mt-4">
        <Fact label="Phụ trách">{staff ?? <span className="text-muted-foreground">Chưa giao</span>}</Fact>
        {origin && <Fact label="Nguồn số">{origin}</Fact>}
        <Fact label="Tiềm năng">
          <LeadStatusBadge status={p.leadStatus} size="sm" />
        </Fact>
        {p.nextAppointmentAt && <Fact label="Lịch hẹn">{formatVnDayTime(p.nextAppointmentAt)}</Fact>}
        {nextAction && <Fact label="Việc tiếp theo">{formatVnDayTime(nextAction)}</Fact>}
      </dl>
      <section className="mt-5">
        <SectionTitle>Hành trình</SectionTitle>
        <ul className="text-[13px]">
          {steps.map((h) => (
            <li key={`${h.label}-${h.at}`} className="truncate border-b border-border py-1.5">
              <span className="tabular-nums">{shortWhen(h.at, ctx.now)}</span> · {h.label} · <span className="text-muted-foreground">{h.where}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="outline" className="h-10" asChild>
          <Link href={targetHref(p)}>{p.conversationId ? "Mở hội thoại" : "Hồ sơ khách"}</Link>
        </Button>
        {p.conversationId && (
          <Button variant="ghost" className="h-10" asChild>
            <Link href={`/customers/${encodeURIComponent(p.contactId)}`}>Hồ sơ khách</Link>
          </Button>
        )}
        <Button variant="ghost" className="h-10" onClick={() => ctx.onShowList({ state: STATIONS[robot.station].listState ?? p.state })}>
          Xem người cùng bước
        </Button>
      </div>
    </div>
  );
}

const stepIcon: Record<StationId, LucideIcon> = {
  gate: Inbox,
  greet: Send,
  friend: UserPlus,
  consult: MessagesSquare,
  booking: CalendarCheck,
  call: PhoneCall,
};

// ---------------------------------------------------------------------------------------------------------------------
// Một quầy
// ---------------------------------------------------------------------------------------------------------------------

function StationPanel({ id, ctx }: { id: StationId; ctx: OfficeCtx }) {
  const { scene } = ctx;
  const st = STATIONS[id];
  const a = scene.agg;
  const big = stationCount(id, a);
  const ids = new Set(scene.scopeNicks.map((n) => n.id));
  const list = ctx.people
    .filter((p) => !p.done && ids.has(p.nickId) && st.statuses.includes(p.status))
    .sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime())
    .slice(0, 5);
  const onStage = new Set(scene.robots.map((r) => r.id));
  const here = scene.robots.filter((r) => r.place === id && !r.leaving);
  return (
    <div className="p-5">
      <div className="flex items-start gap-3">
        <ZoneIcon id={id} size={30} />
        <h2 className="flex-1 truncate font-display text-[20px] leading-tight font-semibold">{st.name}</h2>
        <CloseBtn onClose={ctx.onClose} />
      </div>
      <p className="mt-3 text-[14px] text-pretty text-muted-foreground">{st.explain}</p>
      <div className="mt-4 flex items-end gap-6">
        <BigNumber value={big} label={st.unit} />
        {id === "booking" && <BigNumber value={a.customers} label="thành khách" />}
      </div>
      <section className="mt-5 space-y-2.5">
        {zoneStats(id, a).map((x) => (
          <Bar key={x.label} label={x.label} value={x.v} max={x.max} warn />
        ))}
      </section>
      <section className="mt-5">
        <SectionTitle>Robot đang ở khu này</SectionTitle>
        {here.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Chưa có robot nào đứng ở đây.</p>
        ) : (
          <ul className="text-[13px]">
            {here.map((r) => (
              <li key={r.id}>
                <RowButton onClick={() => ctx.onOpen({ type: "robot", id: r.id })}>
                  <span className="size-2 flex-none rounded-full" style={{ background: accessoryOf(r.nick.index) }} aria-hidden="true" />
                  <span className="flex-1 truncate">
                    <span className="font-medium">{r.person.name}</span> <span className="text-muted-foreground">· {STEP_LABEL[r.person.status]}</span>
                  </span>
                  <span className="truncate text-muted-foreground">nick {r.nick.name}</span>
                  <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                </RowButton>
              </li>
            ))}
          </ul>
        )}
      </section>
      {scene.scopeNicks.length >= 2 && (
        <section className="mt-5">
          <h3 className="mb-2 text-[13px] font-semibold">Chia theo nick</h3>
          <ul className="space-y-2">
            {scene.scopeNicks.map((n) => {
              const v = stationCount(id, aggregate([n]));
              return (
                <li key={n.id} className="flex items-center gap-2.5 text-[13px]">
                  <span className="w-24 flex-none truncate">{n.name}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-foreground" style={{ width: `${Math.min(1, v / Math.max(1, big)) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right font-semibold tabular-nums">{v}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="mt-5">
        <SectionTitle>Người gần nhất</SectionTitle>
        {list.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Chưa có ai ở bước này.</p>
        ) : (
          <ul className="text-[13px]">
            {list.map((p) => {
              const body = (
                <>
                  <span className="flex-1 truncate">
                    <span className="font-medium">{p.name}</span>{" "}
                    {p.phone && p.phone !== p.name && <span className="text-muted-foreground tabular-nums">{p.phone}</span>}
                  </span>
                  <span className="text-muted-foreground tabular-nums">{shortWhen(p.at, ctx.now)}</span>
                  <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                </>
              );
              return (
                <li key={p.id}>
                  {onStage.has(p.id) ? (
                    <RowButton onClick={() => ctx.onOpen({ type: "robot", id: p.id })}>{body}</RowButton>
                  ) : (
                    <Link
                      href={targetHref(p)}
                      className="flex items-center gap-2 border-b border-border py-1.5 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                    >
                      {body}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {id === "call" ? (
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild className="h-10">
            <Link href="/care#call-list">
              <PhoneCall aria-hidden />
              Mở danh sách gọi
            </Link>
          </Button>
        </div>
      ) : (
        <Button variant="outline" className="mt-5 h-10" onClick={() => ctx.onShowList({ state: st.listState })}>
          Xem tất cả
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Một nick (điện thoại)
// ---------------------------------------------------------------------------------------------------------------------

function NickPanel({ nick, ctx }: { nick: OfficeNick; ctx: OfficeCtx }) {
  const light = nickLight(nick);
  const L = NICK_LIGHT[light];
  const LIcon = ICONS[L.icon];
  const fix = ctx.isOwner ? ctx.fixFor(nick.id) : null;
  const pill = nick.status === "working" && !nick.offHours ? L.label[0].toUpperCase() + L.label.slice(1) : nick.label;
  const reason =
    nick.detail ??
    (light === "off"
      ? `Ngoài giờ nhắn — ${nick.resume ? nick.resume.toLowerCase() : "sáng mai làm tiếp"}`
      : nick.status === "slow"
        ? "Đang giảm nhịp để giữ nick an toàn"
        : "Đang chạy, bot đang chăm sóc người trong hàng chờ");
  const others = ctx.nicks.some((n) => n.id !== nick.id && running(n));
  const canMove = nick.people.waiting > 0 && others && (nick.status === "disconnected" || nick.status === "paused");
  const cost = ctx.costTotal ? ctx.costOf(nick.id) : null;
  const FixIcon = fix?.icon === "rescan" ? ScanQrCode : RefreshCw;
  return (
    <div className="p-5">
      <div className="flex items-start gap-3">
        <span className="h-12 w-9 flex-none rounded-[7px] p-[3px]" style={{ background: "var(--of-ink)" }} aria-hidden>
          <span className="block size-full rounded-[4px]" style={{ background: "oklch(0.95 0.02 255)" }} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[20px] leading-tight font-semibold">Nick {nick.name}</h2>
          <div className="mt-1">
            <Pill icon={LIcon} color={L.color}>
              {pill}
            </Pill>
          </div>
        </div>
        <CloseBtn onClose={ctx.onClose} />
      </div>
      <p className={cn("mt-3 text-[14px] text-pretty", nick.status === "disconnected" || nick.status === "paused" ? "text-foreground" : "")}>{reason}</p>
      {nick.status === "disconnected" ? (
        <div className="mt-4 rounded-2xl bg-destructive/[0.07] p-4">
          <div className="flex items-start gap-2 text-[14px] text-destructive">
            <WifiOff className="mt-0.5 size-4 flex-none" aria-hidden />
            <span className="font-medium">{nick.label}</span>
          </div>
          {fix ? (
            <Button variant={fix.icon === "rescan" ? "zalo" : "default"} className="mt-3 h-10" onClick={fix.onClick} disabled={fix.busy}>
              <FixIcon className={cn(fix.busy && "animate-spin motion-reduce:animate-none")} aria-hidden />
              {fix.label}
            </Button>
          ) : (
            !ctx.isOwner && <p className="mt-2 text-[13px] text-muted-foreground">Nhờ chủ tiệm quét lại mã QR hoặc kết nối lại nick này.</p>
          )}
          <p className="mt-3 text-[13px] text-muted-foreground">
            {nick.people.waiting} người đang chờ{canMove ? " — có thể chia sang nick khác" : ""}
          </p>
        </div>
      ) : (
        <section className="mt-4">
          <h3 className="mb-2 text-[13px] font-semibold">Hôm nay</h3>
          <div className="space-y-2.5">
            <Bar label="Tin đã nhắn" value={nick.used.msg} max={nick.limits.msg} warn />
            <Bar label="Lời mời kết bạn" value={nick.used.inv} max={nick.limits.inv} />
            <Bar label="Người mới liên hệ" value={nick.used.new} max={nick.limits.new} />
            <Bar label="Tìm Zalo theo số" value={nick.used.search} max={nick.limits.search} />
          </div>
          {nick.holdingForReplies && (
            <p className="mt-2 text-[12px] leading-[18px] text-warning">Đã dùng 70% lượt tin — tạm ngưng nhắn người mới, dành lượt trả lời khách đang chat.</p>
          )}
          <p className="mt-3 text-[13px] text-muted-foreground">
            {nick.people.waiting} số chờ tới lượt
            {nick.people.waiting ? (light === "off" && nick.resume ? ` · ${nick.resume.toLowerCase()}` : ` · xong trong khoảng ${Math.max(1, nick.queueDays)} ngày`) : ""}
          </p>
        </section>
      )}
      {(nick.upcoming > 0 || nick.toCall > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {nick.upcoming > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-2.5 py-0.5 text-[12px] font-semibold text-lime-foreground">
              <CalendarCheck className="size-3.5" aria-hidden />
              <span className="tabular-nums">{nick.upcoming}</span> lịch hẹn sắp tới
            </span>
          )}
          {nick.toCall > 0 && (
            <Link
              href="/care#call-list"
              className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-2.5 py-0.5 text-[12px] font-semibold hover:bg-warning/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <PhoneCall className="size-3.5 text-warning" aria-hidden />
              <span className="tabular-nums">{nick.toCall}</span> cần gọi
            </Link>
          )}
        </div>
      )}
      <section className="mt-5">
        <SectionTitle>Việc gần nhất</SectionTitle>
        {nick.recent.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Chưa có hoạt động chăm sóc nào.</p>
        ) : (
          <ul className="text-[13px]">
            {nick.recent.slice(0, 5).map((it) => {
              const text = [shortWhen(it.at, ctx.now), activityVerb(it.state), it.name, it.phone && it.phone !== it.name ? it.phone : null].filter(Boolean).join(" · ");
              return (
                <li key={`${it.id}-${it.at}`} className="truncate border-b border-border py-1.5" title={text}>
                  {text}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {cost && <CostLine vnd={cost.costVnd} usd={cost.costUsd} label="Chi phí AI tháng này" />}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {nick.status !== "disconnected" && (
          <Button className="h-10" onClick={() => ctx.onAddNumbers(nick.id)}>
            <Plus aria-hidden />
            Thêm số cho nick này
          </Button>
        )}
        {canMove && (
          <Button variant="outline" className="h-10" onClick={() => ctx.onRedistribute(nick.id)}>
            <Shuffle aria-hidden />
            Chia người chờ cho nick khác
          </Button>
        )}
        <Button variant="outline" className="h-10" onClick={() => ctx.onShowList({ nickId: nick.id })}>
          Xem người đang chăm sóc
        </Button>
        <Link
          href={`/zalo-personal/${nick.id}`}
          className="rounded-sm px-2 text-[14px] font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Chi tiết nick
        </Link>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Tủ điện thoại, Phòng nghỉ, Bảng lượt tin
// ---------------------------------------------------------------------------------------------------------------------

function ZoneListPanel({ id, ctx }: { id: Exclude<ZoneId, StationId>; ctx: OfficeCtx }) {
  const { scene, nicks } = ctx;
  const resting = scene.robots.filter((r) => r.state === "sleep");
  return (
    <div className="p-5">
      <div className="flex items-start gap-3">
        <ZoneIcon id={id} size={30} />
        <h2 className="flex-1 font-display text-[20px] leading-tight font-semibold">{ZONE_NAMES[id]}</h2>
        <CloseBtn onClose={ctx.onClose} />
      </div>
      {id === "phones" && (
        <>
          <p className="mt-2 text-[14px] text-pretty text-muted-foreground">
            Mỗi nick Zalo là một điện thoại cắm trên tủ.{ctx.slotsMax ? ` Gói hiện tại cắm được tối đa ${ctx.slotsMax} nick.` : ""}
          </p>
          <ul className="mt-4">
            {nicks.length === 0 && <li className="text-[13px] text-muted-foreground">Chưa có nick nào.</li>}
            {nicks.map((n) => {
              const L = NICK_LIGHT[nickLight(n)];
              const Icon = ICONS[L.icon];
              return (
                <li key={n.id}>
                  <RowButton onClick={() => ctx.onOpen({ type: "nick", id: n.id })} className="gap-2.5 py-2.5 text-[14px]">
                    <Icon className="size-4" style={{ color: L.color }} aria-hidden />
                    <span className="flex-1 truncate font-medium">{n.name}</span>
                    <span className="text-[13px] text-muted-foreground">{L.label}</span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </RowButton>
                </li>
              );
            })}
          </ul>
          {ctx.isOwner && (
            <div className="mt-4">
              <Button variant="zalo" className="h-10" disabled={!ctx.canAddNick} onClick={ctx.onAddNick}>
                <QrCode aria-hidden />
                Thêm nick bằng mã QR
              </Button>
              {!ctx.canAddNick && ctx.addNickNote && <p className="mt-2 text-[13px] text-muted-foreground">{ctx.addNickNote}</p>}
            </div>
          )}
        </>
      )}
      {id === "rest" && (
        <>
          <p className="mt-2 text-[14px] text-pretty text-muted-foreground">
            Ngoài giờ nhắn, bot không nhắn người mới nên robot của họ nghỉ ở đây. Người đang trò chuyện vẫn được trả lời ở Bàn tư vấn.
          </p>
          {resting.length === 0 ? (
            <p className="mt-3 text-[13px] text-muted-foreground">Đang trong giờ nhắn — không có robot nào nghỉ.</p>
          ) : (
            <ul className="mt-4">
              {resting.map((r) => (
                <li key={r.id}>
                  <RowButton onClick={() => ctx.onOpen({ type: "robot", id: r.id })} className="gap-2.5 py-2.5 text-[14px]">
                    <span className="font-medium">{r.person.name}</span>
                    <span className="flex-1 text-right text-[13px] text-muted-foreground">{STEP_LABEL[r.person.status]}</span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </RowButton>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {id === "board" && (
        <>
          <p className="mt-2 text-[14px] text-pretty text-muted-foreground">
            Lượt đã dùng hôm nay của từng nick, theo nhịp gửi đặt cho nick đó. Từ 70% trở lên thanh chuyển màu cam.
          </p>
          <div className="mt-4 space-y-5">
            {nicks.length === 0 && <p className="text-[13px] text-muted-foreground">Chưa có nick nào.</p>}
            {nicks.map((n) => (
              <div key={n.id} className="space-y-2">
                <div className="flex items-center gap-2 text-[14px] font-semibold">
                  <span className="size-2 rounded-full" style={{ background: accessoryOf(n.index) }} aria-hidden />
                  {n.name}
                </div>
                <Bar label="Tin" value={n.used.msg} max={n.limits.msg} warn />
                <Bar label="Mời" value={n.used.inv} max={n.limits.inv} warn />
                <Bar label="Người mới" value={n.used.new} max={n.limits.new} warn />
                <Bar label="Tìm Zalo" value={n.used.search} max={n.limits.search} warn />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Chọn thẻ theo thứ đang mở; không có gì (hoặc mục đã biến mất sau khi tải lại) → "Hôm nay của đội". */
export function DetailPanel({ selected, ctx }: { selected: OfficeSelection | null; ctx: OfficeCtx }) {
  if (!selected || selected.type === "team") return <TeamPanel ctx={ctx} />;
  if (selected.type === "robot") {
    const r = ctx.scene.robots.find((x) => x.id === selected.id);
    return r ? <PersonPanel robot={r} ctx={ctx} /> : <TeamPanel ctx={ctx} />;
  }
  if (selected.type === "nick") {
    const n = ctx.nicks.find((x) => x.id === selected.id);
    return n ? <NickPanel nick={n} ctx={ctx} /> : <TeamPanel ctx={ctx} />;
  }
  if (selected.id in STATIONS) return <StationPanel id={selected.id as StationId} ctx={ctx} />;
  return <ZoneListPanel id={selected.id as Exclude<ZoneId, StationId>} ctx={ctx} />;
}

