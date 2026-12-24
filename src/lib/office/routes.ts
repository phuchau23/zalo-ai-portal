/**
 * Văn phòng Zalo cá nhân — chỗ đứng của robot và đường đi giữa các quầy (bản mẫu giao diện 2, giữ nguyên toạ độ).
 * Robot luôn đi theo lối: ra hành lang chính (y = LANE), đi dọc hành lang rồi rẽ vào chỗ mới; dùng lối dọc x = 0.9 / 5.3 / 8.35
 * để không băng qua bàn.
 */
import { LANE, type Pt } from "./iso";

export type StationId = "gate" | "greet" | "friend" | "consult" | "booking" | "call";
/** Chỗ robot đang đứng: một quầy, cửa ra vào, phòng nghỉ, hoặc chỗ chờ cạnh tủ điện thoại. */
export type Place = StationId | "door" | "rest" | "wait";

/** Chỗ đứng (x, y) ở mỗi quầy; quá số chỗ thì xếp lệch thêm một nấc. */
export const STATION_SPOTS: Record<StationId, readonly Pt[]> = {
  gate: [
    [2.7, 8.7],
    [3.6, 8.4],
    [1.8, 8.5],
    [3.5, 9.25],
  ],
  greet: [
    [2.7, 2.75],
    [3.9, 2.75],
    [2.05, 2.8],
    [4.55, 2.8],
  ],
  friend: [
    [3.1, 5.85],
    [2.3, 5.95],
    [3.9, 5.95],
    [3.1, 6.35],
  ],
  consult: [
    [7.25, 2.45],
    [7.25, 4.45],
    [9.45, 4.45],
    [9.45, 2.45],
  ],
  booking: [
    [11.9, 3.8],
    [12.9, 3.8],
    [13.45, 4.5],
    [11.55, 4.5],
  ],
  // 3 chỗ của bản mẫu + 4 chỗ dưới bàn (bản mẫu xếp lệch tới x = 14.3 — ra ngoài sàn — khi 7–8 người cùng cần gọi).
  call: [
    [11.0, 8.9],
    [13.6, 8.9],
    [13.6, 9.9],
    [11.0, 9.8],
    [12.2, 10.35],
    [12.9, 10.35],
    [11.0, 10.6],
  ],
};

export const DOOR: Pt = [-0.6, 9.9];
export const REST_SPOTS: readonly Pt[] = [
  [6.35, 8.4],
  [6.35, 9.8],
  [8.5, 8.2],
  [7.3, 10.4],
  [9.3, 9.1],
  [9.1, 10.4],
  [7.5, 7.95],
  [8.7, 10.1],
];
export const WAIT_SPOTS: readonly Pt[] = [
  [1.3, 3.5],
  [1.6, 4.3],
  [1.3, 5.1],
  [1.6, 5.9],
  [1.3, 6.6],
  [1.6, 7.4],
  [1.9, 3.9],
  [1.9, 6.2],
];
/** 4 khe điện thoại trên tủ (y dọc tường trái), khe 0 gần cửa nhất. */
export const SLOT_Y = [7.55, 6.25, 4.95, 3.65] as const;

/** Chỗ đứng thứ `i` ở một quầy (vòng thứ hai trở đi lệch thêm 0.35 ô để robot không chồng lên nhau). */
export function stationSpot(station: StationId, i: number): Pt {
  const list = STATION_SPOTS[station];
  const base = list[i % list.length];
  const lap = Math.floor(i / list.length);
  return [base[0] + lap * 0.35, base[1] + lap * 0.35];
}

/** Mặt sàn bị chiếm (x0, y0, x1, y1): bàn, quầy, tủ, vách kính — robot không đi xuyên qua. Ghế, sofa, băng chuyền thì được. */
export const OBSTACLES: readonly (readonly [number, number, number, number])[] = [
  [2.0, 1.2, 4.6, 1.9], // bàn gửi lời chào
  [2.4, 4.7, 3.8, 5.3], // bàn kết bạn
  [6.4, 1.1, 8.1, 1.9], // 4 bàn tư vấn
  [8.6, 1.1, 10.3, 1.9],
  [6.4, 3.1, 8.1, 3.9],
  [8.6, 3.1, 10.3, 3.9],
  [6.1, 5.06, 7.85, 5.14], // vách kính khu tư vấn (chừa lối x = 8.35)
  [8.85, 5.06, 10.6, 5.14],
  [11.3, 2.2, 13.7, 3.0], // quầy đặt lịch
  [11.5, 7.9, 13.3, 8.6], // bàn góc gọi điện
  [0.08, 3.0, 0.72, 8.2], // tủ điện thoại
  [10.05, 5.85, 10.75, 6.55], // lõi AI
  [9.55, 7.7, 10.15, 8.25], // tủ phòng nghỉ
  [7.65, 8.85, 8.35, 9.4], // bàn nước
  [4.85, 0.06, 6.0, 0.52], // tủ sách
];

/** Đoạn thẳng a → b không cắt vật cản nào (lấy mẫu mỗi 0,05 ô, bỏ mép 0,02 ô). */
export function segmentClear(a: Pt, b: Pt): boolean {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(len / 0.05));
  const e = 0.02;
  for (let i = 0; i <= steps; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / steps;
    const y = a[1] + ((b[1] - a[1]) * i) / steps;
    if (OBSTACLES.some(([x0, y0, x1, y1]) => x > x0 + e && x < x1 - e && y > y0 + e && y < y1 - e)) return false;
  }
  return true;
}

/**
 * Đường từ hành lang chính vào một chỗ đứng (điểm cuối là chính chỗ đứng).
 * Khu tư vấn luôn vào bằng lối x = 8.35 (khe giữa hai vách kính và giữa hai dãy bàn) — bản mẫu đi thẳng xuyên vách kính tới hàng bàn sau.
 */
export function approach(place: Place, spot: Pt): Pt[] {
  const [tx, ty] = spot;
  if (place === "door") return [[0.9, LANE], [0.9, ty], [tx, ty]];
  if (place === "greet") return [[5.3, LANE], [5.3, ty], [tx, ty]];
  if (place === "consult") return [[8.35, LANE], [8.35, ty], [tx, ty]];
  // Góc gọi điện: chỗ đứng ngay dưới bàn → đi lối x = 11 bên trái bàn rồi rẽ ngang (không băng qua bàn, ghế nhân viên).
  if (place === "call" && tx > 11.4 && tx < 13.4) return [[11.0, LANE], [11.0, ty], [tx, ty]];
  return [[tx, LANE], [tx, ty]];
}

const same = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) <= 0.01;
const inLine = (a: Pt, b: Pt, c: Pt) => (Math.abs(a[0] - b[0]) < 0.01 && Math.abs(b[0] - c[0]) < 0.01) || (Math.abs(a[1] - b[1]) < 0.01 && Math.abs(b[1] - c[1]) < 0.01);

/**
 * Các chặng robot đi từ chỗ cũ tới chỗ mới: lùi ra hành lang theo đường vào chỗ cũ, rồi đi vào chỗ mới.
 * Cùng khu, thẳng hàng và đường thẳng không vướng bàn → đi thẳng một chặng. Bỏ điểm trùng và điểm nằm giữa hai chặng cùng một đường
 * (đi ra hành lang rồi quay lại cùng lối → đi thẳng).
 */
export function routeTo(fromPlace: Place, from: Pt, toPlace: Place, to: Pt): Pt[] {
  const aligned = Math.abs(from[0] - to[0]) < 0.01 || Math.abs(from[1] - to[1]) < 0.01;
  if (fromPlace === toPlace && aligned && segmentClear(from, to)) return [to];
  const raw = [...approach(fromPlace, from).reverse().slice(1), ...approach(toPlace, to)];
  const pts: Pt[] = [];
  for (const p of raw) {
    const prev = pts.length ? pts[pts.length - 1] : from;
    if (same(p, prev)) continue;
    const before = pts.length >= 2 ? pts[pts.length - 2] : pts.length === 1 ? from : null;
    if (before && pts.length && inLine(before, prev, p)) pts.pop();
    pts.push(p);
  }
  return pts.length ? pts : [to];
}
