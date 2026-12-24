/**
 * Văn phòng Zalo cá nhân (giao diện 2, bản mẫu `docs/office/index.html` ở repo BE) — hệ toạ độ isometric.
 * sx = (x − y)·TW/2, sy = (x + y)·TH/2 − z. `x` chạy dọc tường phải (bảng lượt tin), `y` dọc tường trái (tủ điện thoại), `z` là độ cao (px).
 * Giữ nguyên mọi hằng số của bản mẫu: robot, bong bóng khu, điện thoại đều đặt theo các con số này.
 */

export const TW = 64;
export const TH = 32;
export const OX = 410;
export const OY = 128;
export const VB_W = 900;
export const VB_H = 556;
/** Sàn 14 × 11 ô. */
export const GX = 14;
export const GY = 11;
/** Lối đi chính của robot (hành lang ngang). */
export const LANE = 6.9;

export type Pt = readonly [number, number];

export function iso(x: number, y: number, z = 0): [number, number] {
  return [OX + ((x - y) * TW) / 2, OY + ((x + y) * TH) / 2 - z];
}

/** Đa giác SVG từ các điểm màn hình. */
export function P(pts: readonly Pt[]): string {
  return "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";
}

/** Vật liệu: [độ sáng, độ đậm, sắc] OKLCH. */
export type Mat = readonly [number, number, number];

/** Màu OKLCH của một vật liệu, sáng/tối hơn `dl`. */
export function ok(m: Mat, dl = 0): string {
  return `oklch(${Math.min(0.995, m[0] + dl).toFixed(3)} ${m[1]} ${m[2]})`;
}

/** Bảng vật liệu của cảnh (chỉ dùng cho hình minh hoạ văn phòng, không dùng cho chữ/nền trang). */
export const M = {
  wall: [0.975, 0.006, 80],
  wood: [0.82, 0.04, 70],
  dark: [0.32, 0.02, 262],
  metal: [0.74, 0.012, 250],
  porc: [0.965, 0.006, 80],
  lime: [0.915, 0.195, 122],
  sky: [0.9, 0.06, 232],
  sage: [0.88, 0.06, 162],
  peach: [0.86, 0.07, 45],
  butter: [0.93, 0.1, 98],
  steel: [0.8, 0.008, 250],
  felt: [0.7, 0.012, 250],
  quartz: [0.96, 0.003, 250],
  shade: [0.94, 0.018, 85],
  clay: [0.68, 0.07, 45],
  pot: [0.9, 0.006, 80],
  leaf: [0.5, 0.09, 145],
  sofa: [0.6, 0.02, 250],
  rugW: [0.93, 0.03, 70],
  ai: [0.8, 0.13, 205],
  glassD: [0.34, 0.03, 250],
  zalo: [0.567, 0.239, 260.5],
  red: [0.54, 0.2, 27],
  chair: [0.45, 0.04, 262],
} as const satisfies Record<string, Mat>;
