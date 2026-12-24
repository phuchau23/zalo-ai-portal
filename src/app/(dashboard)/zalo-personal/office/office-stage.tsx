"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { QrCode, ShieldAlert, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { P, VB_H, VB_W, iso } from "@/lib/office/iso";
import { SLOT_Y } from "@/lib/office/routes";
import { NIGHT_SHAPE, SCENE, footPath } from "@/lib/office/static-scene";
import {
  STATION_IDS,
  ZONE_IDS,
  badgeText,
  nickLight,
  vnHourMinute,
  type OfficeNick,
  type OfficeScene,
  type OfficeSelection,
  type ZoneId,
} from "@/lib/office/scene";
import { cn } from "@/lib/utils";
import { Robot } from "./robot";
import { PhoneSlot, Station, StaticFaces } from "./stage-parts";

function useWidth(ref: RefObject<HTMLElement | null>) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/**
 * Sân khấu văn phòng: SVG cảnh tĩnh (vẽ một lần) + các lớp động trong SVG (bảng lượt tin, đồng hồ, màn hình lịch, phong bì trên
 * băng chuyền, bong bóng Zalo, giấy nhớ, đèn đêm) + lớp HTML phủ lên (bong bóng tên khu, điện thoại, robot) để chữ nét và bấm được.
 * Vị trí HTML = iso(x, y, z) × k, k = bề ngang sân khấu / VB_W. Kích thước thật của sân khấu không đổi khi mở thẻ (chỉ transform).
 */
export function OfficeStage({
  scene,
  nicks,
  selected,
  hover,
  setHover,
  onSelect,
  reduce,
  filter,
  owner,
  canAddNick,
  addNickNote,
  slotsMax,
  onAddNick,
  now,
  loading,
}: {
  scene: OfficeScene;
  nicks: OfficeNick[];
  selected: OfficeSelection | null;
  hover: string | null;
  setHover: (h: string | null) => void;
  onSelect: (sel: OfficeSelection | null) => void;
  reduce: boolean;
  filter: string | null;
  owner: boolean;
  canAddNick: boolean;
  addNickNote?: string;
  slotsMax: number;
  onAddNick: () => void;
  now: number;
  loading: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const w = useWidth(ref);
  const k = w ? w / VB_W : 0.8;
  const offHours = scene.offHours;
  const noNick = scene.noNick && !loading;
  const focusZone: ZoneId | null = hover?.startsWith("zone:") ? (hover.slice(5) as ZoneId) : selected?.type === "zone" ? selected.id : null;
  const a = scene.agg;
  const lime = Math.min(6, a.upcoming);
  const notes = Math.min(5, a.toCall);
  const more = a.toCall - notes;
  const motion = !reduce && !offHours;
  const resting = scene.robots.filter((r) => r.state === "sleep").length;
  const zoneText: Record<ZoneId, string> = {
    ...(Object.fromEntries(STATION_IDS.map((id) => [id, badgeText(id, a)])) as Record<(typeof STATION_IDS)[number], string>),
    phones: `${nicks.length}/${slotsMax || nicks.length} nick`,
    rest: `${resting} robot`,
    board: `${a.msgUsed}/${a.msgLimit} tin`,
  };
  const zoneMuted = (id: ZoneId) => (id in scene.zoneMain ? scene.zoneMain[id as keyof typeof scene.zoneMain] === 0 : false);
  const firstEmpty = nicks.length;
  const [hh, mm] = vnHourMinute(now);
  const style = {
    aspectRatio: `${VB_W} / ${VB_H}`,
    "--win-sky": offHours ? "oklch(0.32 0.06 265)" : "oklch(0.9 0.045 225)",
    "--win-bld": offHours ? "oklch(0.22 0.04 265)" : "oklch(0.8 0.035 235)",
    "--win-lit": offHours ? "oklch(0.88 0.12 90)" : "oklch(0.86 0.03 230)",
  } as CSSProperties;

  return (
    <div className="of-root relative">
      {scene.waitNick && (
        <div role="status" className="mb-3 flex w-fit items-center gap-2 rounded-full border border-border bg-card-base px-4 py-2 text-[13px] text-foreground">
          <span className="grid size-4 place-items-center rounded-full border border-muted-foreground text-[10px] font-bold text-muted-foreground" aria-hidden>
            ?
          </span>
          Chưa có nick nào đang chạy — kiểm tra Tủ điện thoại
        </div>
      )}
      <div ref={ref} className="relative w-full" style={style} onClick={() => onSelect(null)}>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="absolute inset-0 size-full transition-opacity duration-500"
          style={{ filter: noNick || loading ? "grayscale(.7)" : "none", opacity: noNick ? 0.42 : loading ? 0.6 : 1 }}
          role="img"
          aria-label="Văn phòng nhìn chéo với Cổng nhận số, Tủ điện thoại Zalo, Bàn gửi lời chào, Bàn kết bạn, Bàn tư vấn, Quầy đặt lịch, Góc gọi điện, Phòng nghỉ và Bảng lượt tin"
        >
          <StaticFaces />
          {offHours &&
            [1.55, 3.55].map((y) => (
              <path
                key={y}
                aria-hidden="true"
                d={P([iso(6.2, y - 0.75, 0), iso(10.5, y - 0.75, 0), iso(10.5, y + 0.95, 0), iso(6.2, y + 0.95, 0)])}
                fill="oklch(0.97 0.09 90 / 0.28)"
                style={{ mixBlendMode: "screen" }}
              />
            ))}
          {/* lõi AI: chấm sáng phía trên trụ */}
          {(() => {
            const c = iso(10.4, 6.2);
            return (
              <g aria-hidden="true" transform={`translate(${c[0]} ${c[1]})`} opacity={noNick ? 0.5 : 1}>
                <circle cx="0" cy="-70" r="2.6" fill="oklch(0.85 0.13 205)" className={motion && !noNick ? "of-corePulse" : undefined} />
              </g>
            );
          })()}
          {/* cổng quét: màn sáng giữa hai trụ khi có số đang chờ */}
          {a.waiting > 0 && (
            <path aria-hidden="true" d={P([iso(1.815, 9.53, 6), iso(1.815, 10.32, 6), iso(1.815, 10.32, 46), iso(1.815, 9.53, 46)])} fill="oklch(0.85 0.02 240 / 0.18)" />
          )}
          <BoardNumbers nicks={nicks} filter={filter} />
          {/* đồng hồ treo tường: giờ Việt Nam thật */}
          {(() => {
            const ma = (mm * 6 * Math.PI) / 180;
            const ha = ((hh % 12) + mm / 60) * 30 * (Math.PI / 180);
            return (
              <g transform={SCENE.clockT} aria-hidden="true" stroke="oklch(0.25 0.02 262)" strokeLinecap="round">
                {[0, 90, 180, 270].map((d) => {
                  const r = (d * Math.PI) / 180;
                  return (
                    <path
                      key={d}
                      d={`M${(Math.sin(r) * 6.4).toFixed(1)} ${(-Math.cos(r) * 6.4).toFixed(1)}L${(Math.sin(r) * 7.6).toFixed(1)} ${(-Math.cos(r) * 7.6).toFixed(1)}`}
                      strokeWidth="0.9"
                    />
                  );
                })}
                <path d={`M0 0L${(Math.sin(ha) * 4).toFixed(1)} ${(-Math.cos(ha) * 4).toFixed(1)}`} strokeWidth="1.4" />
                <path d={`M0 0L${(Math.sin(ma) * 6).toFixed(1)} ${(-Math.cos(ma) * 6).toFixed(1)}`} strokeWidth="0.9" />
                <circle r="0.9" fill="oklch(0.54 0.2 27)" stroke="none" />
              </g>
            );
          })()}
          <g transform={SCENE.logoT} aria-hidden="true">
            <text x="9" y="22" fontSize="22" fontWeight="800" fill="oklch(0.24 0.05 125)" style={{ fontFamily: "var(--font-display)" }}>
              r
            </text>
          </g>
          <g transform={SCENE.wordT} aria-hidden="true">
            <text x="0" y="0" fontSize="24" fontWeight="700" fill="var(--of-ink)" style={{ fontFamily: "var(--font-display)" }}>
              remi
            </text>
          </g>
          {/* màn hình lịch: số ô chanh = số lịch sắp tới (tối đa 6) */}
          <g aria-hidden="true">
            {Array.from({ length: 24 }).map((_, i) => {
              const r = Math.floor(i / 6);
              const c = i % 6;
              const a0 = 11.5 + c * 0.335;
              const z = 90 - r * 9.5;
              const on = i >= 7 && i < 7 + lime;
              return (
                <path
                  key={i}
                  d={P([iso(a0, 0.062, z - 7), iso(a0 + 0.27, 0.062, z - 7), iso(a0 + 0.27, 0.062, z), iso(a0, 0.062, z)])}
                  fill={on ? "var(--lime)" : "oklch(0.42 0.02 262)"}
                />
              );
            })}
          </g>
          {/* phong bì trên băng chuyền: chạy khi có số chờ lượt */}
          <g aria-hidden="true">
            {a.waiting > 0 &&
              Array.from({ length: 4 }).map((_, i) => {
                const p = iso(0.15, 9.92, 9.4);
                return (
                  <g key={i} transform={`translate(${p[0] - 7} ${p[1] - 7})`}>
                    <g
                      style={motion ? { animation: `of-belt 6s linear ${i * 1.5}s infinite`, opacity: 0 } : undefined}
                      transform={motion ? undefined : `translate(${24 + i * 22} ${12 + i * 11})`}
                    >
                      <rect width="14" height="9" rx="1.5" fill="var(--of-card)" stroke="oklch(0.2 0.016 262 / 0.25)" />
                      <path d="M1 1.5l6 4 6-4" fill="none" stroke="oklch(0.2 0.016 262 / 0.35)" />
                    </g>
                  </g>
                );
              })}
          </g>
          {/* bong bóng tin Zalo bay lên khi có người đang chờ trả lời */}
          {a.greeted > 0 && motion && (
            <g aria-hidden="true">
              {(
                [
                  [2.7, 1.45, 50, 0],
                  [3.9, 1.45, 50, 1.1],
                  [3.3, 1.45, 52, 2.2],
                ] as const
              ).map(([x, y, z, d], i) => {
                const p = iso(x, y, z);
                return (
                  <g key={i} transform={`translate(${p[0]} ${p[1]})`}>
                    <g style={{ animation: `of-rise 3.3s var(--of-ease) ${d}s infinite` }}>
                      <rect x="-7" y="-5" width="14" height="10" rx="5" fill="var(--zalo)" />
                      <path d="M-3 4l-2 3 4-2Z" fill="var(--zalo)" />
                    </g>
                  </g>
                );
              })}
            </g>
          )}
          {/* đèn bàn trực đêm ở Bàn tư vấn */}
          {offHours &&
            scene.robots.some((r) => r.state === "night") &&
            (() => {
              const p = iso(6.62, 1.32, 36);
              return <ellipse cx={p[0]} cy={p[1] + 18} rx="26" ry="11" fill="oklch(0.95 0.12 95 / 0.55)" aria-hidden="true" />;
            })()}
          {/* giấy nhớ = số cần gọi, tối đa 5 tờ */}
          <g aria-hidden="true">
            {Array.from({ length: notes }).map((_, i) => {
              const a0 = 11.6 + i * 0.34;
              const z = 17;
              return (
                <path
                  key={i}
                  d={P([iso(a0, 8.641, z - 7), iso(a0 + 0.26, 8.641, z - 7), iso(a0 + 0.26, 8.641, z), iso(a0, 8.641, z)])}
                  fill="var(--of-butter)"
                  stroke="oklch(0.8 0.08 98)"
                  strokeWidth="0.6"
                />
              );
            })}
            {more > 0 &&
              (() => {
                const p = iso(13.35, 8.641, 11);
                return (
                  <text x={p[0]} y={p[1]} fontSize="11" fontWeight="700" fill="var(--of-ink)" style={{ fontFamily: "var(--font-sans)" }}>
                    +{more}
                  </text>
                );
              })()}
          </g>
          {offHours && !noNick && <path aria-hidden="true" d={NIGHT_SHAPE} fill="oklch(0.34 0.07 268)" opacity="0.36" style={{ mixBlendMode: "multiply", pointerEvents: "none" }} />}
          {focusZone && (
            <path d={footPath(focusZone)} fill="oklch(0.47 0.14 262 / 0.07)" stroke="var(--ring)" strokeWidth="2" strokeLinejoin="round" style={{ pointerEvents: "none" }} />
          )}
          {!loading &&
            ZONE_IDS.map((id) => (
              <path
                key={id}
                d={footPath(id)}
                fill="transparent"
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ type: "zone", id });
                }}
                onMouseEnter={() => setHover("zone:" + id)}
                onMouseLeave={() => setHover(null)}
              />
            ))}
        </svg>
        <div className="pointer-events-none absolute inset-0">
          {!noNick &&
            !loading &&
            ZONE_IDS.map((id) => (
              <Station
                key={id}
                id={id}
                text={zoneText[id]}
                k={k}
                active={focusZone === id}
                muted={zoneMuted(id)}
                onSelect={() => onSelect({ type: "zone", id })}
                onHover={(on) => setHover(on ? "zone:" + id : null)}
              />
            ))}
          {!loading &&
            SLOT_Y.map((_, i) => {
              const n = nicks[i];
              if (!n && i >= Math.max(slotsMax, 1)) return null;
              return (
                <PhoneSlot
                  key={i}
                  slot={i}
                  nick={n}
                  light={n ? nickLight(n) : null}
                  k={k}
                  reduce={reduce}
                  highlight={noNick && i === 0}
                  addable={owner && canAddNick && i === firstEmpty}
                  active={!!n && ((selected?.type === "nick" && selected.id === n.id) || filter === n.id)}
                  onSelect={() => n && onSelect({ type: "nick", id: n.id })}
                  onAdd={onAddNick}
                />
              );
            })}
          {scene.robots.map((r) => (
            <Robot
              key={r.id}
              robot={r}
              k={k}
              reduce={reduce}
              selected={selected?.type === "robot" && selected.id === r.id}
              hovered={hover === "robot:" + r.id}
              onSelect={() => onSelect({ type: "robot", id: r.id })}
              onHover={(on) => setHover(on ? "robot:" + r.id : null)}
            />
          ))}
        </div>
        {noNick && <FirstPhoneCard k={k} owner={owner} canAddNick={canAddNick} note={addNickNote} slotsMax={slotsMax} onAddNick={onAddNick} />}
      </div>
    </div>
  );
}

/** Bảng lượt tin trên tường: 3 con số tổng hôm nay (chi tiết từng nick ở thẻ khi bấm). Hạn mức lấy theo nhịp gửi từng nick. */
function BoardNumbers({ nicks, filter }: { nicks: OfficeNick[]; filter: string | null }) {
  const list = nicks.filter((n) => !filter || filter === n.id);
  const cnt = list.length;
  const COLS = [
    ["Tin", "msg", 10],
    ["Mời", "inv", 92],
    ["Người mới", "new", 174],
  ] as const;
  return (
    <g transform={SCENE.boardT} aria-hidden="true" style={{ fontFamily: "var(--font-sans)" }}>
      <text x="10" y="15" fontSize="11.5" fontWeight="600" fill="oklch(0.96 0.005 250)">
        Lượt tin hôm nay
      </text>
      <text x="246" y="15" textAnchor="end" fontSize="9.5" fill="oklch(0.68 0.012 250)">
        {cnt ? `${cnt} nick` : "Chưa có nick"}
      </text>
      {COLS.map(([t, key, x]) => {
        const v = list.reduce((s, n) => s + n.used[key], 0);
        const max = list.reduce((s, n) => s + n.limits[key], 0);
        const r = max ? Math.min(1, v / max) : 0;
        return (
          <g key={key}>
            <text x={x} y="29" fontSize="9.5" fill="oklch(0.7 0.012 250)">
              {t}
            </text>
            <text x={x} y="44.5" fontSize="15" fontWeight="700" fill="oklch(0.97 0.005 250)" style={{ fontFamily: "var(--font-display)", fontVariantNumeric: "tabular-nums" }}>
              {cnt ? `${v}/${max}` : "—"}
            </text>
            <rect x={x} y="48.5" width="66" height="2.6" rx="1.3" fill="oklch(0.4 0.02 262)" />
            {cnt > 0 && <rect x={x} y="48.5" width={Math.max(2, 66 * r)} height="2.6" rx="1.3" fill={r >= 0.7 ? "oklch(0.74 0.16 55)" : "oklch(0.82 0.12 160)"} />}
          </g>
        );
      })}
    </g>
  );
}

/** Chưa có nick: thẻ hướng dẫn 3 bước treo cạnh khe điện thoại đầu tiên (nhân viên thấy lời nhắn nhờ chủ tiệm). */
function FirstPhoneCard({
  k,
  owner,
  canAddNick,
  note,
  slotsMax,
  onAddNick,
}: {
  k: number;
  owner: boolean;
  canAddNick: boolean;
  note?: string;
  slotsMax: number;
  onAddNick: () => void;
}) {
  const [px, py] = iso(0.42, SLOT_Y[0], 31);
  const ax = px * k;
  const ay = py * k - 30 * Math.max(0.85, Math.min(1, k));
  const top = Math.max(8, ay - 110);
  const steps = ["Bấm “Kết nối nick đầu tiên”", "Mở Zalo trên điện thoại, quét mã QR", "Dán danh sách số khách cho bot"];
  return (
    <div className="pointer-events-auto absolute" style={{ left: ax + 34, top, width: "min(380px, 62%)", zIndex: 700 }} onClick={(e) => e.stopPropagation()}>
      <span aria-hidden="true" className="absolute -left-[7px] size-3.5 rotate-45 border-b border-l border-border bg-card-base" style={{ top: Math.min(110, ay - top) - 7 }} />
      <section aria-labelledby="of-first-nick" className="relative rounded-[18px] border border-border bg-card-base p-5 shadow-[0_12px_32px_-8px_oklch(0.2_0.016_262/0.18)]">
        <h2 id="of-first-nick" className="font-display text-[20px] leading-tight font-semibold">
          Cắm chiếc điện thoại đầu tiên
        </h2>
        <p className="mt-1.5 text-[14px] leading-[22px] text-pretty text-muted-foreground">
          Mỗi nick Zalo cá nhân là một điện thoại trên tủ. Có nick là đội robot bắt đầu tìm Zalo, chào hỏi và chốt lịch cho số bạn dán.
        </p>
        {owner ? (
          <>
            <ol className="mt-4 space-y-2.5">
              {steps.map((t, i) => (
                <li key={t} className="flex items-center gap-3 text-[14px]">
                  <span
                    className={cn(
                      "grid size-6 flex-none place-items-center rounded-full text-[12px] font-semibold tabular-nums",
                      i === 0 ? "bg-foreground text-background" : "bg-canvas text-foreground",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="truncate">{t}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 flex items-start gap-2 text-[13px] text-pretty text-muted-foreground">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              Kết nối không chính thức: Zalo có thể hạn chế hoặc khóa nick. Nên dùng nick phụ của tiệm. Không bao giờ hỏi mật khẩu Zalo.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button variant="zalo" className="h-11 px-5" disabled={!canAddNick} onClick={onAddNick}>
                <QrCode aria-hidden />
                Kết nối nick đầu tiên
              </Button>
              {slotsMax > 0 && <span className="text-[13px] text-muted-foreground">Gói hiện tại: tối đa {slotsMax} nick</span>}
            </div>
            {note && !canAddNick && <p className="mt-2 text-[13px] text-muted-foreground">{note}</p>}
          </>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-canvas p-3 text-[14px]">
            <UserCog className="mt-0.5 size-4 flex-none text-muted-foreground" aria-hidden />
            <span>Chỉ chủ tiệm mới kết nối được nick. Nhờ chủ tiệm cắm điện thoại đầu tiên, văn phòng sẽ chạy ngay sau đó.</span>
          </div>
        )}
      </section>
    </div>
  );
}

