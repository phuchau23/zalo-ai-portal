"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { iso } from "@/lib/office/iso";
import { DOOR, routeTo, type Place } from "@/lib/office/routes";
import { ROBOT_STATES, STATUS_STATION, accessoryOf, type Act, type Robot as RobotModel, type RobotState } from "@/lib/office/scene";

type FigureAct = Act | "walk" | "sleep" | "wait" | "sip";

const actOf = (state: RobotState, act: Act | null, walking: boolean): FigureAct =>
  walking ? "walk" : state === "sleep" ? "sleep" : state === "wait" ? "wait" : act || "type";
const speedOf = (state: RobotState) => (state === "slow" || state === "night" ? 2 : 1);

/** Đồ robot cầm trên tay phải theo hành động (phong bì, thiệp, con dấu, giấy nhớ, cốc). */
function Prop({ act }: { act: FigureAct | "" }) {
  const line = "oklch(0.2 0.016 262 / 0.4)";
  if (act === "place")
    return (
      <g>
        <rect x="29.6" y="35.2" width="7" height="4.8" rx=".8" fill="var(--of-card)" stroke={line} strokeWidth=".6" />
        <path d="M30.2 35.8l2.9 2 2.9-2" fill="none" stroke={line} strokeWidth=".6" />
      </g>
    );
  if (act === "give")
    return (
      <g>
        <rect x="29.8" y="35" width="6.2" height="4.4" rx=".8" fill="var(--of-card)" stroke={line} strokeWidth=".6" />
        <circle cx="31.8" cy="37.2" r=".9" fill="oklch(0.7 0.08 45)" />
        <circle cx="34" cy="37.2" r=".9" fill="oklch(0.6 0.08 232)" />
      </g>
    );
  if (act === "stamp")
    return (
      <g>
        <rect x="31.3" y="34.4" width="2.6" height="3.4" rx=".6" fill="var(--of-ink)" />
        <rect x="30.1" y="37.6" width="5" height="1.6" rx=".5" fill="oklch(0.54 0.2 27)" />
      </g>
    );
  if (act === "note") return <rect x="30.2" y="35" width="5" height="5" rx=".4" fill="var(--of-butter)" stroke="oklch(0.8 0.08 98)" strokeWidth=".6" />;
  if (act === "sip")
    return (
      <g>
        <rect x="30.6" y="34.4" width="4.8" height="5.4" rx="1" fill="var(--of-card)" stroke={line} strokeWidth=".6" />
        <path d="M35.4 35.6h.9a1.2 1.2 0 0 1 0 2.4h-.9" fill="none" stroke={line} strokeWidth=".6" />
      </g>
    );
  return null;
}

/**
 * Hình robot Remi: thân là bong bóng chat, mặt màn hình mực, ăng-ten chữ "r" với đèn trạng thái.
 * `act` chọn keyframes (gõ phím, đưa thiệp, đóng dấu, ghi giấy…); `still` = đứng yên (thẻ thông tin).
 */
export function RobotFigure({
  state,
  accessory,
  size = 44,
  selected = false,
  act: actName = null,
  walking = false,
  still = false,
}: {
  state: RobotState;
  accessory: string;
  size?: number;
  selected?: boolean;
  act?: Act | null;
  walking?: boolean;
  still?: boolean;
}) {
  const light = ROBOT_STATES[state].color;
  const act = still ? "" : actOf(state, actName, walking);
  const mood = state === "sleep" ? "sleep" : state === "wait" ? "wait" : actName === "give" || actName === "place" ? "happy" : actName === "stamp" ? "proud" : "focus";
  const eye = mood === "sleep" ? "oklch(0.72 0.05 230)" : mood === "wait" ? "oklch(0.85 0.12 80)" : mood === "proud" ? "oklch(0.9 0.2 125)" : "oklch(0.86 0.13 210)";
  const shell = "oklch(0.985 0.004 250)";
  const shade = "oklch(0.91 0.012 250)";
  const edge = "oklch(0.2 0.016 262 / 0.16)";
  const ink = "oklch(0.22 0.025 262)";
  const awake = state !== "sleep";
  const bubble = "M18 5.5h4a12 12 0 0 1 12 12v4a12 12 0 0 1-12 12h-6.6l-6.2 5.6 1.3-6.4A12 12 0 0 1 6 21.5v-4a12 12 0 0 1 12-12Z";
  return (
    <svg
      className={act ? `of-rb of-rb-${act}` : "of-rb"}
      style={{ overflow: "visible", "--k": speedOf(state) } as CSSProperties}
      width={(size * 40) / 48}
      height={size}
      viewBox="0 -2 40 48"
      aria-hidden="true"
    >
      <ellipse cx="19" cy="44" rx="9.5" ry="2.4" fill="oklch(0.2 0.016 262 / 0.16)" />
      {awake && <ellipse className="of-thr" cx="19" cy="44" rx="5.5" ry="1.6" fill="oklch(0.8 0.13 205 / 0.5)" />}
      {selected && <ellipse cx="19" cy="44" rx="15" ry="5" fill="none" stroke="var(--of-ink)" strokeWidth="2" />}
      <g className="of-float">
        <g className="of-body">
          <g className="of-arm of-armL">
            <rect x="2.6" y="20.5" width="4.6" height="8.4" rx="2.3" fill={shade} stroke={edge} />
          </g>
          <path d={bubble} fill={shell} stroke={edge} strokeLinejoin="round" />
          <path d="M27.6 6.9a12 12 0 0 1 6.4 10.6v4a12 12 0 0 1-12 12h-3.4c6.6-1.4 11.2-7 11.2-14.6 0-5-1-9.2-2.2-12Z" fill={shade} />
          <ellipse cx="13.6" cy="8.6" rx="4.6" ry="1.4" fill="#fff" />
          <circle cx="27.4" cy="29.4" r="2.3" fill={accessory} stroke={shell} strokeWidth="1" />
          <g className="of-arm of-armR">
            <rect x="32.8" y="20.5" width="4.6" height="8.4" rx="2.3" fill={shade} stroke={edge} />
            <g transform="translate(0.6 -7)">
              <Prop act={act} />
            </g>
          </g>
          <g className="of-head">
            <rect x="9.4" y="10.4" width="21.2" height="13.4" rx="6.7" fill={ink} />
            <rect x="9.4" y="10.4" width="21.2" height="13.4" rx="6.7" fill="none" stroke={accessory} strokeWidth="0.9" opacity=".75" />
            <path d="M12.4 13.4q2.8-1.7 6.6-1.6" fill="none" stroke="oklch(1 0 0 / 0.26)" strokeWidth="1.1" strokeLinecap="round" />
            <g className="of-eyes">
              {mood === "sleep" && (
                <g fill="none" stroke={eye} strokeWidth="1.6" strokeLinecap="round">
                  <path d="M13.4 17.4q2 1.8 4 0" />
                  <path d="M22.6 17.4q2 1.8 4 0" />
                </g>
              )}
              {mood === "focus" && (
                <>
                  <rect x="13.4" y="13.6" width="4.6" height="7" rx="2.3" fill={eye} opacity=".22" />
                  <rect x="22" y="13.6" width="4.6" height="7" rx="2.3" fill={eye} opacity=".22" />
                  <rect x="14.2" y="14.4" width="3" height="5.4" rx="1.5" fill={eye} />
                  <rect x="22.8" y="14.4" width="3" height="5.4" rx="1.5" fill={eye} />
                  <rect x="14.8" y="15" width="1" height="1.5" rx=".5" fill="#fff" opacity=".85" />
                  <rect x="23.4" y="15" width="1" height="1.5" rx=".5" fill="#fff" opacity=".85" />
                </>
              )}
              {(mood === "happy" || mood === "proud") && (
                <g fill="none" stroke={eye} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M13.6 18.6l2.1-2.6 2.1 2.6" />
                  <path d="M22.2 18.6l2.1-2.6 2.1 2.6" />
                </g>
              )}
              {mood === "proud" && <path d="M18.2 20.6q1.8 1.4 3.6 0" fill="none" stroke={eye} strokeWidth="1.3" strokeLinecap="round" />}
              {mood === "wait" && (
                <>
                  <circle cx="15.7" cy="17.2" r="1.9" fill={eye} />
                  <circle cx="24.3" cy="17.2" r="1.9" fill={eye} />
                </>
              )}
            </g>
            <path d="M20 5.6V2.2c0-2.3 1.7-3.6 4-3.6" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
            {awake && <circle cx="24.6" cy="-1.4" r="3.6" fill={light} opacity=".25" />}
            <circle cx="24.6" cy="-1.4" r="2.2" fill={light} stroke="var(--of-card)" strokeWidth="0.8" />
          </g>
        </g>
      </g>
    </svg>
  );
}

type Pos = { x: number; y: number; dur: number };

/**
 * Một người đang được chăm sóc, vẽ thành robot đứng ở quầy của bước hiện tại. Đổi bước → robot đi theo lối (`routeTo`) tới quầy mới
 * bằng CSS transition trên `transform` (chỉ GPU, không đổi left/top). Người vừa được dán số đi vào từ cửa.
 */
export function Robot({
  robot,
  k,
  selected,
  hovered,
  onSelect,
  onHover,
  reduce,
}: {
  robot: RobotModel;
  /** Tỉ lệ sân khấu / viewBox. */
  k: number;
  selected: boolean;
  hovered: boolean;
  onSelect: () => void;
  onHover: (on: boolean) => void;
  reduce: boolean;
}) {
  const fresh = !!robot.person.fresh;
  const [pos, setPos] = useState<Pos>(() => {
    const start = fresh ? DOOR : robot.spot;
    return { x: start[0], y: start[1], dur: 0 };
  });
  const [walking, setWalking] = useState(false);
  // Chỗ robot đã được giao (điểm cuối của chặng gần nhất) và khu của chỗ đó — để tính đường đi tiếp.
  const cur = useRef<Pos>(pos);
  const place = useRef<Place>(fresh ? "door" : robot.place);
  // Giá trị mới nhất cho hiệu ứng đi (đọc trong effect, không đọc ref lúc vẽ).
  const latest = useRef({ place: robot.place, slow: robot.state === "slow" });
  useEffect(() => {
    latest.current = { place: robot.place, slow: robot.state === "slow" };
  });

  const [tx, ty] = robot.spot;
  useEffect(() => {
    const from: [number, number] = [cur.current.x, cur.current.y];
    const timers: number[] = [];
    if (from[0] === tx && from[1] === ty) return;
    const { place: toPlace, slow } = latest.current;
    if (reduce) {
      // Giảm chuyển động: tới chỗ mới tức thì, không đi.
      timers.push(
        window.setTimeout(() => {
          cur.current = { x: tx, y: ty, dur: 0 };
          place.current = toPlace;
          setPos(cur.current);
          setWalking(false);
        }, 0),
      );
      return () => timers.forEach(clearTimeout);
    }
    const speed = slow ? 1.6 : 3.2; // ô lưới mỗi giây
    const pts = routeTo(place.current, from, toPlace, [tx, ty]);
    place.current = toPlace;
    let t = 0;
    let prev = from;
    timers.push(window.setTimeout(() => setWalking(true), 0));
    for (const pt of pts) {
      const dur = (Math.abs(pt[0] - prev[0]) + Math.abs(pt[1] - prev[1])) / speed;
      const step: Pos = { x: pt[0], y: pt[1], dur };
      timers.push(
        window.setTimeout(() => {
          cur.current = step;
          setPos(step);
        }, t * 1000),
      );
      t += dur;
      prev = [pt[0], pt[1]];
    }
    timers.push(window.setTimeout(() => setWalking(false), t * 1000));
    return () => timers.forEach(clearTimeout);
  }, [tx, ty, reduce]);

  const [sx, sy] = iso(pos.x, pos.y);
  const size = Math.max(36, 44 * k);
  const showBubble = (robot.state === "working" || robot.state === "slow") && !walking && !robot.leaving;
  const tilt = robot.state === "sleep" ? "rotate(-16deg) translateY(4px)" : robot.state === "wait" ? "rotate(-8deg)" : "none";
  const accessory = accessoryOf(robot.nick.index);
  return (
    <button
      type="button"
      aria-label={robot.aria}
      aria-pressed={selected}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      className="group pointer-events-auto absolute top-0 left-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{
        transform: `translate(${sx * k - size * 0.42}px, ${sy * k - size * 0.92}px)`,
        transition: `transform ${pos.dur}s linear, opacity .4s var(--of-ease)`,
        // Robot đang chọn / rê chuột nổi trên bong bóng tên khu (600) để nhãn tên không bị che.
        zIndex: selected || hovered ? 700 : Math.round((pos.x + pos.y) * 10) + 30,
        opacity: robot.leaving && !walking ? 0 : 1,
      }}
    >
      {(selected || hovered) && (
        <span className="absolute -top-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-foreground bg-card-base px-2 text-[12px] leading-[18px] font-medium whitespace-nowrap text-foreground">
          <span className="size-1.5 rounded-full" style={{ background: accessory }} aria-hidden="true" />
          {robot.person.name}
        </span>
      )}
      {showBubble && (
        <span className="of-blink absolute top-0 -right-4 flex gap-[3px] rounded-full border border-border bg-card-base px-1.5 py-1" aria-hidden="true">
          <i className="block size-1 rounded-full bg-foreground" />
          <i className="block size-1 rounded-full bg-foreground" />
          <i className="block size-1 rounded-full bg-foreground" />
        </span>
      )}
      {robot.act === "type" && STATUS_STATION[robot.person.status] === "greet" && showBubble && (
        <span
          aria-hidden="true"
          className="absolute top-2 left-0 h-2.5 w-3.5 rounded-full bg-zalo"
          style={{ animation: `of-rise ${robot.state === "slow" ? 4.4 : 2.2}s var(--of-ease) infinite` }}
        />
      )}
      {robot.state === "wait" && (
        <span className="absolute -top-1 -right-2 grid size-5 place-items-center rounded-full border border-border bg-card-base font-display text-[12px] font-bold text-foreground" aria-hidden="true">
          ?
        </span>
      )}
      {robot.state === "sleep" && (
        <span className="of-zzz absolute -top-1 -right-2 font-display text-[13px] font-semibold text-muted-foreground" aria-hidden="true">
          Zzz
        </span>
      )}
      <span className="block" style={{ transform: tilt, transformOrigin: "50% 90%" }}>
        <RobotFigure state={robot.state} accessory={accessory} size={size} selected={selected} act={robot.act} walking={walking} />
      </span>
      <span
        role="tooltip"
        className="pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-lg bg-ink px-2 py-1 text-[12px] whitespace-nowrap text-ink-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {robot.sentence}
      </span>
    </button>
  );
}
