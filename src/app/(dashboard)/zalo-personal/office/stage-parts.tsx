"use client";

import { memo, type ReactNode } from "react";
import {
  Activity,
  CircleQuestionMark,
  Gauge,
  Lamp,
  LoaderCircle,
  MessageCircleMore,
  Moon,
  CirclePause,
  Plus,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { M, iso, ok } from "@/lib/office/iso";
import { SLOT_Y } from "@/lib/office/routes";
import { ANCHOR, SCENE } from "@/lib/office/static-scene";
import { NICK_LIGHT, ZONE_NAMES, type IconKey, type NickLight, type OfficeNick, type ZoneId } from "@/lib/office/scene";
import { cn } from "@/lib/utils";

/** Biểu tượng Lucide cho trạng thái robot / đèn điện thoại. */
export const ICONS: Record<IconKey, LucideIcon> = {
  question: CircleQuestionMark,
  moon: Moon,
  lamp: Lamp,
  gauge: Gauge,
  chat: MessageCircleMore,
  activity: Activity,
  pause: CirclePause,
  wifiOff: WifiOff,
  loader: LoaderCircle,
};

// Bộ icon riêng cho bong bóng khu: 2 tông (nét đậm + mảng nhạt), không nền.
const ZI_DEEP: Record<ZoneId, string> = {
  gate: "oklch(0.5 0.13 240)",
  greet: "oklch(0.5 0.13 240)",
  friend: "oklch(0.55 0.14 40)",
  consult: "oklch(0.48 0.11 162)",
  booking: "oklch(0.5 0.15 130)",
  call: "oklch(0.55 0.14 40)",
  phones: "oklch(0.3 0.03 262)",
  rest: "oklch(0.58 0.12 80)",
  board: "oklch(0.3 0.03 262)",
};
const ZI_SOFT: Record<ZoneId, string> = {
  gate: "oklch(0.92 0.055 232)",
  greet: "oklch(0.92 0.055 232)",
  friend: "oklch(0.92 0.06 45)",
  consult: "oklch(0.925 0.055 162)",
  booking: "oklch(0.915 0.195 122)",
  call: "oklch(0.92 0.06 45)",
  phones: "oklch(0.9 0.01 250)",
  rest: "oklch(0.95 0.085 98)",
  board: "oklch(0.9 0.01 250)",
};

export function ZoneIcon({ id, size = 16 }: { id: ZoneId; size?: number }) {
  const c = ZI_DEEP[id];
  const f = ZI_SOFT[id];
  const p = { fill: "none", stroke: c, strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const art: Record<ZoneId, ReactNode> = {
    gate: (
      <>
        <path d="M3 11.5h3.6l1.4 2.2h4l1.4-2.2H17v3.4a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 14.9Z" fill={f} stroke="none" />
        <path {...p} d="M3 11.5h3.6l1.4 2.2h4l1.4-2.2H17M3 11.5l2-6h10l2 6v3.4a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 14.9Z" />
        <path {...p} d="M10 3.4v5.2M7.8 6.6 10 8.8l2.2-2.2" />
      </>
    ),
    greet: (
      <>
        <path d="M3.2 9.2 16.8 3.2l-4.4 13.6-3-5.8Z" fill={f} stroke="none" />
        <path {...p} d="M3.2 9.2 16.8 3.2l-4.4 13.6-3-5.8ZM9.4 11 16.8 3.2" />
      </>
    ),
    friend: (
      <>
        <circle cx="8" cy="7" r="3" fill={f} />
        <path {...p} d="M2.8 16.4c.6-2.8 2.6-4.4 5.2-4.4s4.6 1.6 5.2 4.4" />
        <circle {...p} cx="8" cy="7" r="3" />
        <path {...p} d="M15.4 6.2v4.4M13.2 8.4h4.4" />
      </>
    ),
    consult: (
      <>
        <path d="M2.8 4.6a1.6 1.6 0 0 1 1.6-1.6h7.2a1.6 1.6 0 0 1 1.6 1.6v4.6a1.6 1.6 0 0 1-1.6 1.6H6.6l-2.6 2V10.8h0a1.6 1.6 0 0 1-1.2-1.6Z" fill={f} stroke="none" />
        <path {...p} d="M2.8 4.6a1.6 1.6 0 0 1 1.6-1.6h7.2a1.6 1.6 0 0 1 1.6 1.6v4.6a1.6 1.6 0 0 1-1.6 1.6H6.6l-2.6 2v-2.1a1.6 1.6 0 0 1-1.2-1.5Z" />
        <path {...p} d="M15.6 7.4a1.6 1.6 0 0 1 1.6 1.6v4.4a1.6 1.6 0 0 1-1.2 1.6V17l-2.6-2h-3.8a1.6 1.6 0 0 1-1.4-.9" />
      </>
    ),
    booking: (
      <>
        <rect x="3" y="4.4" width="14" height="12.4" rx="2" fill={f} />
        <rect {...p} x="3" y="4.4" width="14" height="12.4" rx="2" />
        <path {...p} d="M3 8.2h14M6.8 2.8v3M13.2 2.8v3M7.4 12.4l1.8 1.8 3.4-3.4" />
      </>
    ),
    call: (
      <>
        <path d="M5.6 3.2 8 3.6l1 3.4-1.8 1.4a9.6 9.6 0 0 0 4.4 4.4L13 11l3.4 1 .4 2.4a1.8 1.8 0 0 1-1.9 2C8.8 16 4 11.2 3.6 5.1a1.8 1.8 0 0 1 2-1.9Z" fill={f} stroke="none" />
        <path {...p} d="M5.6 3.2 8 3.6l1 3.4-1.8 1.4a9.6 9.6 0 0 0 4.4 4.4L13 11l3.4 1 .4 2.4a1.8 1.8 0 0 1-1.9 2C8.8 16 4 11.2 3.6 5.1a1.8 1.8 0 0 1 2-1.9Z" />
      </>
    ),
    phones: (
      <>
        <rect x="5.6" y="2.6" width="8.8" height="14.8" rx="2" fill={f} />
        <rect {...p} x="5.6" y="2.6" width="8.8" height="14.8" rx="2" />
        <path d="M7.8 7.4h4.4a1 1 0 0 1 1 1v1.8a1 1 0 0 1-1 1H9.4l-1.6 1.2Z" fill="var(--zalo)" />
        <path {...p} d="M9 15.2h2" />
      </>
    ),
    rest: (
      <>
        <path d="M4 8h9.6v4.2a3.6 3.6 0 0 1-3.6 3.6H7.6A3.6 3.6 0 0 1 4 12.2Z" fill={f} stroke="none" />
        <path {...p} d="M4 8h9.6v4.2a3.6 3.6 0 0 1-3.6 3.6H7.6A3.6 3.6 0 0 1 4 12.2ZM13.6 9.2h1a2 2 0 0 1 0 4h-1.2M7 3.4c-.6.8.6 1.4 0 2.4M10.4 3.4c-.6.8.6 1.4 0 2.4" />
      </>
    ),
    board: (
      <>
        <rect x="4" y="10" width="3" height="6" rx=".8" fill={f} />
        <rect x="8.5" y="6.5" width="3" height="9.5" rx=".8" fill="oklch(0.925 0.055 162)" />
        <rect x="13" y="3.5" width="3" height="12.5" rx=".8" fill={f} />
        <path {...p} d="M3 16.8h14M5.5 10v6M10 6.5V16M14.5 3.5V16" strokeWidth="1.4" />
      </>
    ),
  };
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className="flex-none">
      {art[id]}
    </svg>
  );
}

/** Bong bóng tên khu: luôn hiện, treo phía trên đồ vật của khu; bấm để xem chi tiết. Số ở tooltip và nhãn đọc màn hình. */
export function Station({
  id,
  text,
  k,
  active,
  muted,
  onSelect,
  onHover,
}: {
  id: ZoneId;
  text: string;
  k: number;
  active: boolean;
  /** Khu đang trống (số chính = 0): chữ nhạt hơn. */
  muted: boolean;
  onSelect: () => void;
  onHover: (on: boolean) => void;
}) {
  const [ax, ay, az] = ANCHOR[id];
  const [sx, sy] = iso(ax, ay, az);
  return (
    <button
      type="button"
      aria-label={`${ZONE_NAMES[id]}, ${text}`}
      aria-pressed={active}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      className="group pointer-events-auto absolute top-0 left-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{ transform: `translate(${sx * k}px, ${sy * k}px) translate(-50%, -100%)`, zIndex: 600 }}
    >
      <span
        className={cn(
          "flex h-7 items-center gap-1.5 rounded-full border bg-card-base pr-3 pl-2 text-[12px] font-semibold whitespace-nowrap shadow-[0_2px_6px_oklch(0.2_0.016_262/0.12)]",
          active ? "border-ring" : "border-border",
          muted ? "text-muted-foreground" : "text-foreground",
        )}
      >
        <ZoneIcon id={id} size={16} />
        {ZONE_NAMES[id]}
      </span>
      <span
        aria-hidden="true"
        className="mx-auto block size-0"
        style={{ borderLeft: "4px solid transparent", borderRight: "4px solid transparent", borderTop: `5px solid ${active ? "var(--ring)" : "oklch(0.86 0.006 250)"}` }}
      />
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-lg bg-ink px-2 py-1 text-[12px] whitespace-nowrap text-ink-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {text}
      </span>
    </button>
  );
}

/** Một khe trên tủ điện thoại: nick (điện thoại có đèn trạng thái + tên rút gọn) hoặc khe trống (chủ tiệm bấm "+" để thêm nick). */
export function PhoneSlot({
  slot,
  nick,
  light,
  k,
  active,
  addable,
  highlight,
  reduce,
  onSelect,
  onAdd,
}: {
  slot: number;
  nick: OfficeNick | undefined;
  light: NickLight | null;
  k: number;
  active: boolean;
  /** Khe trống đầu tiên, chủ tiệm còn thêm được nick. */
  addable: boolean;
  /** Chưa có nick nào: khe đầu nhấp nháy mời cắm điện thoại. */
  highlight: boolean;
  reduce: boolean;
  onSelect: () => void;
  onAdd: () => void;
}) {
  const [sx, sy] = iso(0.42, SLOT_Y[slot], 31);
  const w = Math.round(38 * Math.max(0.85, Math.min(1, k)));
  const h = Math.round(w * 1.6);
  const base = { transform: `translate(${sx * k - w / 2}px, ${sy * k - h}px)`, width: w, height: h, zIndex: 8 };
  if (!nick) {
    if (addable)
      return (
        <button
          type="button"
          aria-label="Khe trống, thêm nick Zalo"
          title="Thêm nick bằng mã QR"
          onClick={(e) => {
            e.stopPropagation();
            onAdd();
          }}
          className={cn(
            "pointer-events-auto absolute top-0 left-0 grid cursor-pointer place-items-center rounded-[7px] border-[1.5px] border-dashed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            highlight && !reduce && "of-ping",
          )}
          style={{
            ...base,
            borderColor: highlight ? "var(--zalo)" : "oklch(0.48 0.016 258 / 0.5)",
            color: highlight ? "var(--zalo)" : "oklch(0.48 0.016 258)",
            background: highlight ? "oklch(0.95 0.03 255)" : "transparent",
            zIndex: 650,
          }}
        >
          <Plus className="size-3.5" aria-hidden />
        </button>
      );
    return <span aria-hidden="true" className="absolute top-0 left-0 rounded-[7px] border-[1.5px] border-dashed" style={{ ...base, borderColor: "oklch(0.48 0.016 258 / 0.3)" }} />;
  }
  const L = NICK_LIGHT[light ?? "working"];
  const Icon = ICONS[L.icon];
  const words = nick.name.trim().split(/\s+/);
  return (
    <button
      type="button"
      aria-label={`Nick ${nick.name}, ${L.label}`}
      aria-pressed={active}
      title={nick.name}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className="pointer-events-auto absolute top-0 left-0 flex cursor-pointer flex-col rounded-[8px] p-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{ ...base, background: "var(--of-ink)", outline: active ? "2.5px solid var(--ring)" : undefined, outlineOffset: 2 }}
    >
      <span className="absolute -top-[14px] left-1/2 flex h-[14px] -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-card-base px-[3px]" style={{ color: L.color }}>
        <span className={cn("size-[6px] rounded-full", light === "disconnected" && !reduce && "of-slowblink")} style={{ background: L.color }} />
        <Icon className={cn("size-[9px]", light === "connecting" && !reduce && "animate-spin")} strokeWidth={2.6} aria-hidden />
      </span>
      <span
        className="flex min-w-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-[5px] text-center"
        style={{ background: light === "disconnected" ? "oklch(0.9 0.04 27)" : light === "off" ? "oklch(0.85 0.01 250)" : "oklch(0.95 0.02 255)" }}
      >
        {words.slice(0, 2).map((wd, i) => (
          <span
            key={i}
            className="block max-w-full overflow-hidden px-[1px] font-display text-[12px] leading-[13px] font-semibold text-ellipsis whitespace-nowrap"
            style={{ fontStretch: "75%", letterSpacing: "-0.01em", color: "var(--of-ink)" }}
          >
            {wd}
          </span>
        ))}
      </span>
    </button>
  );
}

/** Cảnh tĩnh (sàn, tường, đồ đạc) — vẽ một lần, memo. Bóng đổ mềm gom vào MỘT path có filter blur. */
export const StaticFaces = memo(function StaticFaces() {
  const f = SCENE.floor;
  return (
    <g>
      <defs>
        <filter id="of-softsh" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id="of-fsoft3" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
        <filter id="of-fsoft6" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <path d={f.base} fill="oklch(0.2 0.03 262 / 0.22)" filter="url(#of-softsh)" transform="translate(0 20)" />
      <path d={f.slabL} fill="oklch(0.88 0.006 250)" />
      <path d={f.slabR} fill="oklch(0.82 0.008 250)" />
      <path d={f.mat} fill="oklch(0.86 0.02 60)" />
      <path d={f.base} fill="oklch(0.9 0.028 72)" />
      <path d={f.planks} fill="none" stroke="oklch(0.55 0.05 60 / 0.16)" strokeWidth="0.8" />
      <path d={f.edge} fill="none" stroke="oklch(1 0 0 / 0.9)" strokeWidth="1.2" strokeLinejoin="round" />
      <g transform="translate(0 1.5)" fill="oklch(0.2 0.016 262 / 0.12)">
        <path d={f.gate} />
        <path d={f.consult} />
        <path d={f.call} />
      </g>
      <path d={f.gate} fill="oklch(0.8 0.006 250)" />
      <path d={f.consult} fill="oklch(0.83 0.018 165)" />
      <path d={f.call} fill="oklch(0.82 0.02 55)" />
      <path d={f.rugIn} fill="none" stroke="oklch(0.2 0.016 262 / 0.08)" strokeWidth="1" />
      <g aria-hidden="true">
        <path d={f.walk} fill="none" stroke="oklch(0.8 0.01 250)" strokeWidth="3" strokeLinejoin="round" />
        <path d={f.walk} fill="oklch(0.955 0.004 250)" />
        <path d={f.walkTex} fill="none" stroke="oklch(0.86 0.006 250)" strokeWidth="0.8" />
      </g>
      <path d={f.carpet} fill="none" stroke="oklch(0.5 0.06 162 / 0.12)" />
      <path d={f.light} fill="oklch(1 0.03 90 / 0.5)" filter="url(#of-fsoft6)" />
      <path d={f.ao} fill="oklch(0.2 0.016 262 / 0.12)" filter="url(#of-fsoft6)" />
      <path d={f.rug} fill={ok(M.rugW)} />
      <path d={f.rug} fill="none" stroke="oklch(0.86 0.04 60)" strokeWidth="5" />
      <path d={f.rug} fill="none" stroke="var(--of-card)" strokeWidth="1.5" />
      <path d={f.shadows} fill="oklch(0.2 0.02 262 / 0.2)" filter="url(#of-fsoft3)" />
      {SCENE.faces.map((it, i) => (
        <path key={i} d={it.d} fill={it.f} />
      ))}
    </g>
  );
});
