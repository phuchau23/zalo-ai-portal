"use client";

import "./office.css";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "motion/react";
import { Clock, PhoneCall, Plus, QrCode, ShieldAlert, type LucideIcon } from "lucide-react";
import { glassBar, glassControl, useGlass } from "@/components/common/glass";
import { IconTile } from "@/components/common/icon-tile";
import { ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import type { ApiProblem } from "@/lib/api/problem";
import { VB_H, VB_W } from "@/lib/office/iso";
import {
  ROBOT_STATES,
  STATION_IDS,
  STATIONS,
  STEP_LABEL,
  accessoryOf,
  buildOfficeScene,
  nickLight,
  nickLineText,
  NICK_LIGHT,
  stationCount,
  tickerItems,
  vnTime,
  type OfficeSelection,
} from "@/lib/office/scene";
import { cn } from "@/lib/utils";
import type { HubTab } from "@/lib/zalo-personal-hub";
import { CallListBanner } from "../call-list-banner";
import { OfficeStage } from "./office-stage";
import { CloseBtn, DetailPanel, type OfficeCtx } from "./panels";
import { RobotFigure } from "./robot";
import { ICONS } from "./stage-parts";

/** Phần trang Zalo cá nhân đưa vào văn phòng: dữ liệu + thao tác (thẻ thông tin dùng chung) — trừ cảnh, lọc, chọn do văn phòng tự giữ. */
export type OfficeProps = Omit<OfficeCtx, "scene" | "onOpen" | "onClose"> & {
  loaded: boolean;
  loadProblem: ApiProblem | null;
  onRetry: () => void;
};

/** Thanh tab trong văn phòng gọn dần theo bề rộng còn lại: bỏ tên trang, bỏ biểu tượng, rút "Đang chăm sóc" thành "Chăm sóc". */
export type NavDensity = { title: boolean; icons: boolean; short: boolean };

/** Tab có thẻ lớn dưới văn phòng (máy tính). */
export type CardTab = Exclude<HubTab, "overview">;

/**
 * Thẻ lớn của một tab (Thêm số / Đang chăm sóc / Báo cáo) trên máy tính: nằm DƯỚI văn phòng, trên cùng nền chấm — nền chấm cuộn được
 * như một trang dài. Bấm tab → thẻ hiện ra (lần đầu) và trang lướt xuống đúng chỗ; thẻ đã mở ở lại theo thứ tự tab tới khi bấm X.
 */
export type OfficeSection = { tab: CardTab; icon: LucideIcon; title: string; description: ReactNode; content: ReactNode };

/** Yêu cầu lướt tới một khu; đổi `n` để lướt lại cùng khu. `n = 0` = lúc mở trang: nhảy thẳng tới, không lướt. */
export type ScrollRequest = { tab: HubTab; n: number };

/** Esc đóng thẻ thông tin. */
function useEscape(onEscape: () => void) {
  const ref = useRef(onEscape);
  useEffect(() => {
    ref.current = onEscape;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") ref.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Bộ lọc nick còn hiệu lực (nick bị ngắt / chỉ còn một nick → bỏ lọc). */
function useNickFilter(nickIds: string[]) {
  const [filter, setFilter] = useState<string | null>(null);
  const active = filter && nickIds.length >= 2 && nickIds.includes(filter) ? filter : null;
  return [active, setFilter] as const;
}

// ---------------------------------------------------------------------------------------------------------------------
// Máy tính
// ---------------------------------------------------------------------------------------------------------------------

/** Đáy thanh trên (cách đỉnh 20px + cao 44px) + khoảng thở: khu được lướt tới đứng ngay dưới thanh. */
const BAR_BOTTOM = 76;

/**
 * Văn phòng trên máy tính: chiếm trọn vùng bên phải menu, nổi trên nền chấm, không đầu trang. Nền chấm cuộn được: văn phòng cao đúng
 * một màn, bên dưới là thẻ lớn của các tab đã mở (`sections`). Thanh trên đứng yên khi cuộn; tab tô sáng theo khu đang xem.
 * Trên trái: tên trang + tab; dưới (thuộc văn phòng) là trạng thái nick + giờ + lọc nick. Trên phải: số liệu gọn (→ "Hôm nay của đội")
 * + Thêm số. Dưới trái: việc mới nhất. Dưới phải: số cần gọi điện. Thẻ thông tin bên phải chỉ hiện khi bấm khu / robot / điện thoại
 * (đóng bằng X, bấm chỗ trống hoặc Esc) và đứng yên khi cuộn. Mở thẻ chỉ thu nhỏ + dịch sân khấu bằng transform — không đổi kích thước
 * thật, để robot không chạy lại về vị trí mới; thẻ lớn bên dưới cũng chừa chỗ cho nó.
 */
export function OfficeDesktop({
  nav,
  alerts,
  sections,
  view,
  onView,
  scrollTo,
  onCloseSection,
  className,
  ...props
}: OfficeProps & {
  nav: (d: NavDensity) => ReactNode;
  alerts: ReactNode;
  /** Thẻ của các tab đã mở, theo thứ tự tab. */
  sections: OfficeSection[];
  /** Khu đang xem — tab tô sáng. */
  view: HubTab;
  /** Người dùng tự cuộn sang khu khác. */
  onView: (tab: HubTab) => void;
  scrollTo: ScrollRequest | null;
  onCloseSection: (tab: CardTab) => void;
  className?: string;
}) {
  const reduce = useReducedMotion() ?? false;
  const { nicks, people, now, loaded } = props;
  const [filter, setFilter] = useNickFilter(nicks.map((n) => n.id));
  const [selected, setSelected] = useState<OfficeSelection | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const scene = useMemo(() => buildOfficeScene(nicks, people, { filter, now }), [nicks, people, filter, now]);
  const ticker = useMemo(() => tickerItems(scene.scopeNicks, 1), [scene.scopeNicks]);
  const close = () => setSelected(null);
  useEscape(close);
  const ctx: OfficeCtx = { ...props, scene, onOpen: setSelected, onClose: close };
  const uid = useId();
  // Kính trong (design.md § Kính): viên nổi = kính (glassBar / glassControl khi bấm được), thẻ = glass-card. Cổ điển: trắng đặc.
  const glass = useGlass();
  const chip = glass ? cn("border", glassBar) : "border border-border bg-card-base shadow-float";
  const chipBtn = glass ? cn("border", glassControl) : "border border-border bg-card-base shadow-float hover:bg-muted";
  const sheet = glass
    ? "glass-card"
    : "border border-border bg-card-base shadow-[0_2px_6px_oklch(0.2_0.016_262/0.05),0_24px_48px_-16px_oklch(0.2_0.016_262/0.22)]";

  const rootRef = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState({ w: 1200, h: 800 });
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setRoot({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cardOpen = !!selected;
  // Vùng đặt sân khấu: trừ lề 24px hai bên, 124px trên (thanh tiêu đề + lọc nick), 72px dưới (dòng việc mới).
  const area = { w: root.w - 48, h: root.h - 124 - 72 };
  const stageW = Math.max(480, Math.min(area.w, (area.h * VB_W) / VB_H));
  const cardW = Math.min(384, root.w * 0.46);
  const freeW = area.w - cardW - 12;
  const fitScale = Math.min(1, freeW / stageW);
  const fitShift = Math.max(0, area.w / 2 - freeW / 2);
  // Màn đủ rộng: sân khấu thu nhỏ + dạt trái, các nút nổi và thẻ lớn nhường chỗ cho thẻ. Màn hẹp: thẻ phủ lên trên.
  const roomy = root.w >= 960;
  const fit = cardOpen && roomy;
  const rightGap = fit ? cardW + 36 : 20;
  // Bề rộng thanh trên cùng → bớt dần chữ để viên tab và nút không bao giờ chồng nhau (đo thật: viên đủ 642px, số liệu 319px).
  const barW = root.w - 20 - rightGap;
  const density: NavDensity = { title: barW >= 1100, icons: barW >= 660, short: barW < 600 };
  const showMetrics = loaded && !scene.noNick && !cardOpen && barW >= 900;
  const addIconOnly = barW < 520;
  const a = scene.agg;
  const careTotal = a.invited + a.greeted + a.friend + a.replied;
  const callCount = props.callCount?.toCall ?? 0;

  // Lướt tới khu được yêu cầu (bấm tab, nút Thêm số, Xem tất cả…). Đợi một khung hình để thẻ vừa thêm có chỗ đứng thật.
  // Trong lúc lướt, tab tô sáng giữ theo tab vừa bấm (không đổi theo vị trí cuộn).
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sectionEls = useRef(new Map<CardTab, HTMLElement>());
  const autoUntil = useRef(0);
  const spyFrame = useRef(0);
  // Đã cuộn khỏi đỉnh → nội dung mờ dần ngay dưới thanh trên (không chạy lộn xộn sau viên tab).
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!scrollTo || !el) return;
    const frame = requestAnimationFrame(() => {
      const node = scrollTo.tab === "overview" ? null : sectionEls.current.get(scrollTo.tab);
      const top = node ? Math.max(0, node.offsetTop - BAR_BOTTOM) : 0;
      const smooth = scrollTo.n > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      autoUntil.current = performance.now() + (smooth ? 900 : 0);
      el.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollTo]);

  // Người dùng tự cuộn: tab tô sáng = khu đang chiếm phần trên màn hình.
  const onScroll = () => {
    cancelAnimationFrame(spyFrame.current);
    spyFrame.current = requestAnimationFrame(() => {
      const el = scrollerRef.current;
      if (!el) return;
      setScrolled(el.scrollTop > 8);
      if (performance.now() < autoUntil.current) return;
      const probe = el.scrollTop + BAR_BOTTOM + el.clientHeight * 0.3;
      let current: HubTab = "overview";
      for (const s of sections) {
        const node = sectionEls.current.get(s.tab);
        if (node && node.offsetTop <= probe) current = s.tab;
      }
      if (current !== view) onView(current);
    });
  };

  return (
    <div ref={rootRef} className={cn("of-root relative isolate min-h-0 flex-1 overflow-hidden bg-canvas", className)} onClick={close}>
      {/* Nền chấm 22px (như mặt bàn) cuộn cùng nội dung: văn phòng cao đúng một màn, rồi tới thẻ lớn của các tab đã mở. */}
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="scrollbar-thin absolute inset-0 overflow-x-hidden overflow-y-auto"
        style={{
          backgroundImage: "radial-gradient(circle, color-mix(in oklch, var(--foreground) 13%, transparent) 1.1px, transparent 1.2px)",
          backgroundSize: "22px 22px",
          backgroundAttachment: "local",
          maskImage: scrolled ? "linear-gradient(to bottom, transparent 0, transparent 52px, #000 88px)" : undefined,
        }}
      >
        <section aria-label="Văn phòng" className="relative h-full">
          <div className="absolute inset-0 flex items-center justify-center px-6 pt-[124px] pb-[72px]">
            <div
              style={{ width: stageW, transform: fit ? `translateX(${-fitShift}px) scale(${fitScale})` : "none", transition: "transform .4s var(--of-ease)", transformOrigin: "50% 50%" }}
              onClick={(e) => e.stopPropagation()}
            >
              <OfficeStage
                scene={scene}
                nicks={nicks}
                selected={selected}
                hover={hover}
                setHover={setHover}
                onSelect={setSelected}
                reduce={reduce}
                filter={filter}
                owner={props.isOwner}
                canAddNick={props.canAddNick}
                addNickNote={props.addNickNote}
                slotsMax={props.slotsMax}
                onAddNick={props.onAddNick}
                now={now}
                loading={!loaded}
              />
            </div>
          </div>

          {/* dưới thanh tab: trạng thái nick + giờ + lọc nick (cuộn đi cùng văn phòng) */}
          <div
            className="of-noscroll absolute top-[72px] left-5 z-30 flex w-fit items-center gap-1.5 overflow-x-auto pb-1"
            style={{ maxWidth: `calc(100% - ${20 + rightGap}px)` }}
            onClick={(e) => e.stopPropagation()}
          >
            {loaded && (
              <span className={cn("flex h-8 flex-none items-center gap-2 rounded-full px-3 text-[12px] whitespace-nowrap text-muted-foreground", chip)}>
                <span className="truncate">{nickLineText(scene.nickLine)}</span>
                <span className="flex items-center gap-1 tabular-nums">
                  <Clock className="size-3.5" aria-hidden />
                  {scene.offHours ? "Ngoài giờ nhắn" : vnTime(now)}
                </span>
              </span>
            )}
            {nicks.length >= 2 && (
              <div role="radiogroup" aria-label="Lọc theo nick" className="flex gap-1.5">
                {[{ id: null as string | null, name: "Tất cả", index: -1 }, ...nicks].map((n) => (
                  <button
                    key={n.id ?? "all"}
                    type="button"
                    role="radio"
                    aria-checked={filter === n.id}
                    onClick={() => setFilter(n.id)}
                    className={cn(
                      "flex h-8 flex-none cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      filter === n.id ? "bg-foreground text-background" : chipBtn,
                    )}
                  >
                    {n.id && <span className="size-2 rounded-full" style={{ background: accessoryOf(n.index) }} aria-hidden="true" />}
                    <span className="max-w-[10rem] truncate">{n.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* thông báo sau thao tác (kết nối nick, chia lại hàng chờ…) */}
          <div className="absolute top-[124px] left-1/2 z-40 w-[min(560px,60%)] -translate-x-1/2 empty:hidden" onClick={(e) => e.stopPropagation()}>
            {alerts}
          </div>

          {props.loadProblem && !loaded && (
            <div className="absolute inset-x-0 top-1/3 z-40 mx-auto w-[min(520px,80%)]" onClick={(e) => e.stopPropagation()}>
              <ErrorState problem={props.loadProblem} onRetry={props.onRetry} />
            </div>
          )}
          {!loaded && !props.loadProblem && (
            <p role="status" className={cn("absolute top-1/2 left-1/2 z-40 -translate-x-1/2 rounded-full px-4 py-2 text-[13px] text-muted-foreground", chip)}>
              Đang mở văn phòng…
            </p>
          )}

          {/* dưới trái: việc mới nhất */}
          <div
            className="absolute bottom-5 left-5 z-30 flex items-center gap-2 overflow-hidden"
            style={{ maxWidth: Math.max(240, root.w - rightGap - 280) }}
            onClick={(e) => e.stopPropagation()}
            aria-live="polite"
          >
            {ticker[0] && (
              <div key={ticker[0].key} className={cn("of-toast flex h-10 min-w-0 items-center gap-2 rounded-full px-3.5 text-[13px]", chip)}>
                <span className="size-2 flex-none rounded-full" style={{ background: accessoryOf(ticker[0].nickIndex) }} aria-hidden="true" />
                <span className="truncate">{ticker[0].text}</span>
              </div>
            )}
          </div>

          {/* dưới phải: số cần gọi điện */}
          {callCount > 0 && (
            <div className="absolute bottom-5 z-30" style={{ right: rightGap, transition: "right .35s var(--of-ease)" }} onClick={(e) => e.stopPropagation()}>
              <Link
                href="/care#call-list"
                className={cn(
                  "flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  chipBtn,
                  "border-warning/35",
                )}
              >
                <PhoneCall className="size-4 text-warning" aria-hidden />
                <span>
                  <b className="tabular-nums">{callCount}</b> số cần gọi điện
                </span>
              </Link>
            </div>
          )}
        </section>

        {/* thẻ lớn của các tab đã mở — cách nhau đúng chiều cao thanh trên (lướt tới thẻ nào thì phía trên chỉ còn nền chấm, không ló
            đáy văn phòng hay thẻ trước), mỗi thẻ cao ít nhất một màn trừ thanh để thẻ cuối cũng lướt tới được */}
        {/* Mỗi thẻ ôm vừa nội dung, nền chấm lộ ra bên dưới. Khung bọc của thẻ CUỐI cao ít nhất một màn (trừ thanh) để
            lướt tới được thẻ đó dù thẻ ngắn; khung bọc trong suốt nên chỗ thừa vẫn là nền chấm. */}
        {sections.map((s) => (
          <div
            key={s.tab}
            ref={(node) => {
              if (!node) return;
              sectionEls.current.set(s.tab, node);
              return () => {
                sectionEls.current.delete(s.tab);
              };
            }}
            className="mt-[76px] ml-5 last:mb-5 last:min-h-[calc(100%-96px)]"
            style={{ marginRight: rightGap, transition: "margin-right .35s var(--of-ease)" }}
          >
            <section
              aria-labelledby={`${uid}-${s.tab}`}
              className={cn("of-panel @container relative flex flex-col rounded-[24px]", sheet)}
              onClick={(e) => e.stopPropagation()}
            >
              <header className="flex flex-none items-center gap-3.5 border-b border-border px-6 py-4">
                <IconTile icon={s.icon} size="md" />
                <div className="min-w-0 flex-1">
                  <h2 id={`${uid}-${s.tab}`} className="font-display text-[20px] leading-tight font-semibold">
                    {s.title}
                  </h2>
                  <p className="mt-0.5 max-w-3xl text-[13px] text-pretty text-muted-foreground">{s.description}</p>
                </div>
                <CloseBtn onClose={() => onCloseSection(s.tab)} label={`Đóng thẻ ${s.title}`} />
              </header>
              <div className="px-6 pt-5 pb-6">{s.content}</div>
            </section>
          </div>
        ))}
      </div>

      {/* Thanh trên (đứng yên khi cuộn): trái = tên trang + tab; phải = số liệu gọn (→ Hôm nay của đội) + Thêm số.
          Cả thanh không nhận chuột (để bấm xuyên xuống dưới), chỉ các viên bên trong nhận. */}
      <div
        className="pointer-events-none absolute top-5 left-5 z-30 flex items-center justify-between gap-3"
        style={{ right: rightGap, transition: "right .35s var(--of-ease)" }}
      >
        <div className={cn("pointer-events-auto flex h-11 min-w-0 items-center rounded-full pr-1 pl-4", chip)} onClick={(e) => e.stopPropagation()}>
          <h1 className={cn("font-display text-[16px] font-semibold whitespace-nowrap", !density.title && "sr-only")}>Zalo cá nhân</h1>
          {density.title && <span className="mx-3 h-4 w-px bg-border" aria-hidden="true" />}
          <div className={cn(!density.title && "-ml-3")}>{nav(density)}</div>
        </div>
        <div className="pointer-events-auto flex flex-none items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {showMetrics && (
            <button
              type="button"
              onClick={() => setSelected({ type: "team" })}
              aria-label="Xem số liệu hôm nay của đội"
              className={cn(
                "flex h-11 cursor-pointer items-center gap-3 rounded-full px-4 text-[13px] whitespace-nowrap tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                chipBtn,
              )}
            >
              <span>
                <b className="text-[15px]">{careTotal}</b> <span className="text-muted-foreground">đang chăm sóc</span>
              </span>
              {barW >= 1100 && (
                <span>
                  <b className="text-[15px]">{a.replied}</b> <span className="text-muted-foreground">đang tư vấn</span>
                </span>
              )}
              <span>
                <b className="text-[15px]">{a.upcoming}</b> <span className="text-muted-foreground">lịch hẹn</span>
              </span>
            </button>
          )}
          {view !== "add" && (
            <Button
              className={cn("h-11 rounded-full text-[14px] font-semibold shadow-float", addIconOnly ? "w-11 px-0" : "px-5")}
              onClick={() => props.onAddNumbers(null)}
              aria-label={addIconOnly ? "Thêm số" : undefined}
              title={addIconOnly ? "Thêm số" : undefined}
            >
              <Plus aria-hidden />
              {!addIconOnly && "Thêm số"}
            </Button>
          )}
        </div>
      </div>

      {/* thẻ thông tin bên phải: chỉ hiện khi bấm, đứng yên khi cuộn. Màn hẹp (thẻ phủ lên) → bắt đầu dưới thanh trên để tab luôn bấm được. */}
      {cardOpen && (
        <aside
          key={selected.type === "team" ? "team" : `${selected.type}:${selected.id}`}
          style={{ width: cardW, top: roomy ? 16 : BAR_BOTTOM }}
          className={cn("of-drawer absolute right-4 bottom-4 z-40 overflow-y-auto rounded-[22px]", sheet)}
          aria-label="Thẻ thông tin"
          onClick={(e) => e.stopPropagation()}
        >
          <DetailPanel selected={selected} ctx={ctx} />
        </aside>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Điện thoại
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Văn phòng trên điện thoại (< md): không vẽ văn phòng. Dải điện thoại (nick) + chip từng quầy + thẻ người đang chăm sóc gần đây +
 * việc vừa xong; chi tiết mở bằng tấm trượt từ dưới lên (cùng thẻ thông tin với máy tính).
 */
export function MobileOffice(props: OfficeProps) {
  const { nicks, people, now, loaded } = props;
  const [sheet, setSheet] = useState<OfficeSelection | null>(null);
  const scene = useMemo(() => buildOfficeScene(nicks, people, { now }), [nicks, people, now]);
  const ticker = useMemo(() => tickerItems(scene.scopeNicks, 8), [scene.scopeNicks]);
  const close = () => setSheet(null);
  useEscape(close);
  const ctx: OfficeCtx = { ...props, scene, onOpen: setSheet, onClose: close };
  const empty = Math.max(0, props.slotsMax - nicks.length);

  if (props.loadProblem && !loaded) return <ErrorState problem={props.loadProblem} onRetry={props.onRetry} />;
  if (!loaded)
    return (
      <div role="status" aria-label="Đang tải văn phòng" className="flex flex-col gap-3">
        <div className="skeleton h-28 rounded-2xl" />
        <div className="skeleton h-10 rounded-full" />
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-20 rounded-2xl" />
      </div>
    );

  return (
    <div className="of-root flex flex-col gap-4">
      {props.callCount && props.callCount.toCall > 0 && <CallListBanner count={props.callCount.toCall} warm={props.callCount.warm} />}
      <section aria-labelledby="of-m-phones">
        <h2 id="of-m-phones" className="mb-2 font-display text-[18px] font-semibold">
          Tủ điện thoại
        </h2>
        <ul className="of-noscroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-2" aria-label="Các nick">
          {nicks.map((n) => {
            const L = NICK_LIGHT[nickLight(n)];
            const Icon = ICONS[L.icon];
            return (
              <li key={n.id} className="flex-none">
                <button
                  type="button"
                  onClick={() => setSheet({ type: "nick", id: n.id })}
                  aria-label={`Nick ${n.name}, ${L.label}`}
                  className="flex h-[110px] w-[84px] cursor-pointer flex-col rounded-[12px] p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  style={{ background: "var(--of-ink)" }}
                >
                  <span className="flex h-5 items-center justify-center gap-1 text-[12px] font-medium" style={{ color: L.color }}>
                    <span className="size-2 rounded-full" style={{ background: L.color }} />
                    <Icon className="size-3" aria-hidden />
                  </span>
                  <span
                    className="grid flex-1 place-items-center overflow-hidden rounded-[8px] px-1 text-center text-[13px] leading-tight font-semibold break-words"
                    style={{ background: "oklch(0.95 0.02 255)", color: "var(--of-ink)" }}
                  >
                    {n.name}
                  </span>
                </button>
              </li>
            );
          })}
          {Array.from({ length: empty }).map((_, i) => (
            <li key={`e${i}`} className="flex-none">
              {props.isOwner && props.canAddNick && i === 0 ? (
                <button
                  type="button"
                  onClick={props.onAddNick}
                  aria-label="Khe trống, thêm nick Zalo"
                  className="grid h-[110px] w-[84px] cursor-pointer place-items-center rounded-[12px] border-2 border-dashed border-muted-foreground/40 text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Plus className="size-[18px]" aria-hidden />
                </button>
              ) : (
                <span className="block h-[110px] w-[84px] rounded-[12px] border-2 border-dashed border-muted-foreground/25" />
              )}
            </li>
          ))}
        </ul>
        {scene.noNick &&
          (props.isOwner ? (
            <div className="mt-2 flex flex-col gap-3">
              <p className="text-[14px] text-pretty">Cắm chiếc điện thoại đầu tiên để bot bắt đầu tìm Zalo, chào hỏi và chốt lịch cho số bạn dán.</p>
              <p className="flex items-start gap-2 text-[13px] text-pretty text-muted-foreground">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                Kết nối không chính thức: Zalo có thể hạn chế hoặc khóa nick. Nên dùng nick phụ của tiệm.
              </p>
              <Button variant="zalo" className="h-11 w-full" disabled={!props.canAddNick} onClick={props.onAddNick}>
                <QrCode aria-hidden />
                Kết nối nick đầu tiên
              </Button>
              {!props.canAddNick && props.addNickNote && <p className="text-[13px] text-muted-foreground">{props.addNickNote}</p>}
            </div>
          ) : (
            <p className="mt-2 text-[14px]">Nhờ chủ tiệm kết nối nick Zalo — văn phòng chạy ngay sau đó.</p>
          ))}
        {scene.waitNick && <p className="mt-2 text-[14px] text-muted-foreground">Chưa có nick nào đang chạy — kiểm tra Tủ điện thoại</p>}
      </section>

      {!scene.noNick && (
        <>
          <ul className="of-noscroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-2" aria-label="Các quầy">
            {STATION_IDS.map((id) => (
              <li key={id} className="flex-none">
                <button
                  type="button"
                  onClick={() => setSheet({ type: "zone", id })}
                  className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card py-1 pr-1 pl-3 text-[13px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {STATIONS[id].name}
                  <span className={cn("rounded-full px-2 tabular-nums", id === "booking" ? "bg-lime font-semibold text-lime-foreground" : "bg-muted")}>
                    {stationCount(id, scene.agg)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <section aria-labelledby="of-m-people">
            <h2 id="of-m-people" className="mb-2 font-display text-[18px] font-semibold">
              Đang chăm sóc gần đây
            </h2>
            {scene.robots.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-4 text-[14px] text-muted-foreground">
                Chưa có ai đang được chăm sóc. Bấm Thêm số để dán danh sách số điện thoại.
              </p>
            ) : (
              <ul className="space-y-3">
                {scene.robots
                  .filter((r) => !r.leaving)
                  .map((r) => {
                    const st = ROBOT_STATES[r.state];
                    const Icon = ICONS[st.icon];
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => setSheet({ type: "robot", id: r.id })}
                          className="surface flex w-full cursor-pointer items-center gap-3 rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <span className="flex h-12 w-10 flex-none items-end justify-center">
                            <RobotFigure state={r.state} accessory={accessoryOf(r.nick.index)} size={44} act={r.act} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-display text-[17px] font-semibold">{r.person.name}</span>
                            <span className="block truncate text-[13px] text-muted-foreground">
                              {STEP_LABEL[r.person.status]} · nick {r.nick.name}
                            </span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-[12px] font-medium" style={{ color: st.color }}>
                            <Icon className="size-3.5" aria-hidden />
                            {st.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>
          <section aria-labelledby="of-m-ticker">
            <h2 id="of-m-ticker" className="mb-2 text-[13px] font-semibold">
              Việc vừa xong
            </h2>
            {ticker.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">Chưa có việc nào hôm nay.</p>
            ) : (
              <ol className="of-noscroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
                {ticker.map((it) => (
                  <li key={it.key} className="flex flex-none items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-[13px] whitespace-nowrap">
                    <span className="size-2 rounded-full" style={{ background: accessoryOf(it.nickIndex) }} aria-hidden="true" />
                    {it.text}
                  </li>
                ))}
              </ol>
            )}
          </section>
          <Button variant="outline" className="h-11" onClick={() => setSheet({ type: "team" })}>
            Hôm nay của đội
          </Button>
        </>
      )}

      {/* Tấm trượt gắn thẳng vào body: vùng nội dung có `isolate` nên z-index bên trong không vượt được thanh dưới của điện thoại. */}
      {sheet &&
        createPortal(
          <div className="of-root fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Chi tiết">
            <button type="button" aria-label="Đóng" className="absolute inset-0 size-full bg-foreground/35" onClick={close} />
            <div className="of-sheet absolute inset-x-0 bottom-0 max-h-[86vh] overflow-y-auto rounded-t-[18px] bg-card-base pb-[env(safe-area-inset-bottom)]">
              <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-border" aria-hidden="true" />
              <DetailPanel selected={sheet} ctx={ctx} />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
