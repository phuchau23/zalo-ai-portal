// Hallmark · component: art-icons · genre: playful · theme: Remi (design.md) — bộ minh hoạ khối "3D nhẹ", cùng ngôn ngữ với icon
// lưới dịch vụ Trang chủ + Tiện ích của app Revoland (chủ dự án chọn 2026-12-12): gradient dọc sáng trên → đậm dưới, vệt sáng mép
// trên, viền trắng tách lớp, bóng elip dưới chân; mỗi khái niệm một hue, nhấn vàng + chi tiết trắng. Khung 48×48.
// File chỉ chứa dữ liệu (không import) để vẽ được cả ngoài React (trang duyệt bộ icon).

/** Bảng màu minh hoạ — riêng cho hình vẽ, KHÔNG dùng cho chữ/nền giao diện (những thứ đó theo token trong globals.css). */
const C = {
  blueL: "#79BAFF",
  blueD: "#2B74C9",
  greenL: "#5EDDAA",
  greenD: "#1A8F64",
  amberL: "#FFD66E",
  amberD: "#EE8A00",
  orangeL: "#FFB070",
  orange: "#FF8B42",
  orangeD: "#E2631A",
  pinkL: "#FF93BE",
  pinkD: "#CF3D7B",
  violetL: "#A994FA",
  violetD: "#6248D0",
  tealL: "#3FD3CC",
  tealD: "#118A85",
  coralL: "#FF9A9A",
  coralD: "#DE4B4B",
  slateL: "#C3CCDA",
  slateD: "#6B778A",
  zaloL: "#4C9BFF",
  zaloD: "#0057D9",
  ink: "#1E2229",
} as const;

/** Gradient dọc theo khung của hình: [top] → [bottom]. */
const lg = (id: string, top: string, bottom: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;

/** Gradient dọc theo toạ độ hình vẽ — các mảnh tô cùng id liền màu nhau. */
const lgUser = (id: string, top: string, bottom: string, y1: number, y2: number) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y2}"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;

const defs = (...parts: string[]) => `<defs>${parts.join("")}</defs>`;

/** Bóng elip mờ dưới chân (radial, không blur). */
export const ART_SHADOW =
  '<defs><radialGradient id="sh"><stop offset="0" stop-color="#1E2229" stop-opacity=".22"/><stop offset="1" stop-color="#1E2229" stop-opacity="0"/></radialGradient></defs>' +
  '<ellipse cx="24" cy="44.4" rx="15" ry="2.4" fill="url(#sh)"/>';

/** Vệt sáng cung trên-trái của khối tròn tâm (24,24) bán kính 18. */
const ringShine = '<path d="M9.5 17.6A16 16 0 0 1 17.2 9.9" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>';

// ---------------------------------------------------------------------------
// Huy hiệu tròn góc dưới phải (✓ + ✕) — gắn thêm cho hình gốc.

const badgeGlyphs = {
  check: '<path d="M31.8 34.7l2.6 2.6 5-5.3" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  plus: '<path d="M35.5 30.8v7.4M31.8 34.5h7.4" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>',
  x: '<path d="M32.8 31.8l5.4 5.4M38.2 31.8l-5.4 5.4" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>',
} as const;

const badge = (kind: keyof typeof badgeGlyphs, light: string, dark: string) =>
  defs(lg("bdg", light, dark)) +
  '<circle cx="35.5" cy="34.5" r="9.6" fill="#FFFFFF"/><circle cx="35.5" cy="34.5" r="8" fill="url(#bdg)"/>' +
  badgeGlyphs[kind];

const okBadge = badge("check", C.greenL, C.greenD);
const plusBadge = badge("plus", C.amberL, C.amberD);
const xBadge = badge("x", C.coralL, C.coralD);

// ---------------------------------------------------------------------------
// Khối tròn (trạng thái): khối dày + ký hiệu trắng.

const orb = (light: string, dark: string, depth: string, glyph: string) =>
  defs(lg("ob", light, dark)) + `<circle cx="24" cy="25.4" r="18" fill="${depth}"/><circle cx="24" cy="24" r="18" fill="url(#ob)"/>` + glyph + ringShine;

// ---------------------------------------------------------------------------
// Hình gốc

const calendarBody = (dayFill: string) =>
  defs(
    lg("cp", "#FFFFFF", "#E3EEFC"),
    lg("ch", C.blueL, C.blueD),
    lg("ct", C.amberL, C.amberD),
    '<linearGradient id="cr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7E8A9E"/><stop offset=".5" stop-color="#E9EDF3"/><stop offset="1" stop-color="#7E8A9E"/></linearGradient>',
  ) +
  `<rect x="6" y="9" width="36" height="33" rx="7" fill="url(#cp)" stroke="#C3D8F3"/>
<path d="M13 9h22a7 7 0 0 1 7 7v4.5H6V16a7 7 0 0 1 7-7z" fill="url(#ch)"/>
<path d="M13 10.3h22a5.7 5.7 0 0 1 5.3 3.7H7.7A5.7 5.7 0 0 1 13 10.3z" fill="#FFFFFF" fill-opacity=".22"/>
<rect x="14" y="4.5" width="4" height="10" rx="2" fill="url(#cr)"/>
<rect x="30" y="4.5" width="4" height="10" rx="2" fill="url(#cr)"/>
<rect x="12" y="24" width="6" height="5.5" rx="1.6" fill="#C9DEF8"/>
<rect x="21" y="24" width="6" height="5.5" rx="1.6" fill="#C9DEF8"/>
<rect x="30" y="24" width="6" height="5.5" rx="1.6" fill="#C9DEF8"/>
<rect x="12" y="32" width="6" height="5.5" rx="1.6" fill="#C9DEF8"/>
<rect x="21" y="32" width="6" height="5.5" rx="1.6" fill="#C9DEF8"/>
<rect x="30" y="32" width="6" height="5.5" rx="1.6" fill="${dayFill}"/>`;

const chat =
  defs(lg("c1", C.tealL, C.tealD), lg("c2", C.blueL, C.blueD)) +
  `<path d="M18 6h20a6 6 0 0 1 6 6v11a6 6 0 0 1-6 6h-1v5l-6-5H18a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" fill="url(#c1)"/>
<path d="M10 14h20a6 6 0 0 1 6 6v11a6 6 0 0 1-6 6H18l-6 5v-5h-2a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z" fill="url(#c2)" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M10 15.4h20a4.6 4.6 0 0 1 4.4 3.2H5.6A4.6 4.6 0 0 1 10 15.4z" fill="#FFFFFF" fill-opacity=".22"/>
<circle cx="13" cy="25.8" r="2.2" fill="#FFFFFF"/><circle cx="20" cy="25.8" r="2.2" fill="#FFFFFF"/><circle cx="27" cy="25.8" r="2.2" fill="#FFFFFF"/>`;

const bot =
  defs(lg("b1", C.violetL, C.violetD), lg("b2", "#FFFFFF", "#E9E4FE"), lg("b3", C.amberL, C.amberD)) +
  `<rect x="22.8" y="6" width="2.4" height="7" rx="1.2" fill="${C.violetD}"/>
<circle cx="24" cy="6.2" r="3.2" fill="url(#b3)" stroke="#FFFFFF" stroke-width="1.2"/>
<rect x="3.5" y="21" width="5" height="10" rx="2.5" fill="${C.violetD}"/><rect x="39.5" y="21" width="5" height="10" rx="2.5" fill="${C.violetD}"/>
<rect x="7" y="11.5" width="34" height="30" rx="10" fill="url(#b1)"/>
<path d="M17 13h14a9 9 0 0 1 8.2 5.2H8.8A9 9 0 0 1 17 13z" fill="#FFFFFF" fill-opacity=".22"/>
<rect x="11.5" y="18" width="25" height="17" rx="7" fill="url(#b2)"/>
<circle cx="19" cy="25.8" r="3" fill="#3A2F8F"/><circle cx="29" cy="25.8" r="3" fill="#3A2F8F"/>
<circle cx="20" cy="24.8" r="1" fill="#FFFFFF"/><circle cx="30" cy="24.8" r="1" fill="#FFFFFF"/>
<path d="M21.5 31h5" stroke="#3A2F8F" stroke-width="1.8" stroke-linecap="round"/>`;

/** Một người (bán thân): [light]/[dark] là màu áo; đầu sáng hơn cùng tông. */
const personBody = (light: string, dark: string, head: string, shift = 0) =>
  defs(lg("ph", head, light), lg("pb", light, dark)) +
  `<g transform="translate(${shift} 0)">
<path d="M8 42v-2C8 31.7 15.2 27 24 27s16 4.7 16 13v2z" fill="url(#pb)"/>
<path d="M19.6 27.6 24 33l4.4-5.4c-1.4-.4-2.9-.6-4.4-.6s-3 .2-4.4.6z" fill="#FFFFFF" fill-opacity=".85"/>
<circle cx="24" cy="15.5" r="8.6" fill="url(#ph)"/>
<path d="M17.6 12.2a7.2 7.2 0 0 1 4.6-4.1" fill="none" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>
</g>`;

const person = personBody(C.pinkL, C.pinkD, "#FFD3E4");
const personShifted = personBody(C.pinkL, C.pinkD, "#FFD3E4", -4);
const staff = personBody(C.violetL, C.violetD, "#E3DCFE");

const people =
  defs(lg("q1", C.pinkL, C.pinkD), lg("q2", C.amberL, C.amberD), lg("q3", "#FFD3E4", C.pinkL), lg("q4", "#FFE9A8", C.amberL)) +
  `<path d="M20 40.5v-3c0-6 5-10.5 11-10.5S42 31.5 42 37.5v3z" fill="url(#q2)"/>
<circle cx="31" cy="15.5" r="6.6" fill="url(#q4)"/>
<path d="M5.5 42v-2.5C5.5 32.6 11.5 28 19 28s13.5 4.6 13.5 11.5V42z" fill="url(#q1)" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>
<circle cx="19" cy="18" r="7.4" fill="url(#q3)" stroke="#FFFFFF" stroke-width="1.6"/>
<path d="M13.6 15.6a6 6 0 0 1 3.6-3.4" fill="none" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round"/>`;

const wallet =
  defs(lg("wc", C.amberL, C.amberD), lg("wb", "#C9F5DE", "#6FD3A6"), lg("wy", C.greenL, C.greenD), lg("wt", "#F2FCF7", "#C4EDDA")) +
  `<g transform="rotate(-12 20 12)"><rect x="9" y="5" width="23" height="15" rx="3" fill="url(#wc)"/><rect x="9" y="9" width="23" height="2.6" fill="#B86A00" fill-opacity=".35"/></g>
<g transform="rotate(7 28 13)"><rect x="16" y="6.5" width="24" height="14" rx="2.5" fill="url(#wb)"/><circle cx="28" cy="12.5" r="2.6" fill="${C.greenD}" fill-opacity=".35"/></g>
<rect x="5" y="15" width="38" height="27" rx="7" fill="url(#wy)"/>
<path d="M12 16.3h24a5.7 5.7 0 0 1 5.4 3.9H6.6A5.7 5.7 0 0 1 12 16.3z" fill="#FFFFFF" fill-opacity=".22"/>
<path d="M30.5 24H43v10.5H30.5a5.25 5.25 0 0 1 0-10.5z" fill="url(#wt)"/>
<circle cx="31.5" cy="29.25" r="2.2" fill="${C.greenD}"/>
<circle cx="30.9" cy="28.6" r=".7" fill="#FFFFFF" fill-opacity=".8"/>`;

/** Chữ "đ" dập nổi trên đồng xu, tâm khoảng (31,25). */
const dongGlyph = (color: string) =>
  `<path d="M33.6 18.6v12.6" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/><circle cx="29.8" cy="27.4" r="3.6" fill="none" stroke="${color}" stroke-width="2.4"/><path d="M31.4 20.6h4.6" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;

const coins =
  defs(lg("k1", "#F5A623", "#C26A00"), lg("k2", C.amberL, C.amberD), lg("k3", "#FFC83D", "#F5A000")) +
  `<rect x="4" y="35" width="22" height="6.4" rx="3.2" fill="url(#k1)"/>
<rect x="5.5" y="29.4" width="22" height="6.4" rx="3.2" fill="url(#k2)" stroke="#E08A00" stroke-width=".7"/>
<rect x="4" y="23.8" width="22" height="6.4" rx="3.2" fill="url(#k2)" stroke="#E08A00" stroke-width=".7"/>
<path d="M7.5 25.6h10" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.2" stroke-linecap="round"/>
<circle cx="31" cy="26.2" r="12.6" fill="url(#k1)"/>
<circle cx="31" cy="24.8" r="12.6" fill="url(#k2)"/>
<circle cx="31" cy="24.8" r="9.6" fill="url(#k3)" stroke="#E08A00" stroke-width=".8"/>
<g transform="translate(0 .4)">${dongGlyph("#FFE7A3")}</g>${dongGlyph("#C46F00")}
<path d="M20.6 20.2A11 11 0 0 1 25.4 14.2" fill="none" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.8" stroke-linecap="round"/>`;

const receipt =
  defs(lg("r1", "#FFFFFF", "#FDECDF"), lg("r2", C.orangeL, C.orangeD), lg("r3", C.amberL, C.amberD)) +
  `<path d="M10 5h28a2 2 0 0 1 2 2v34l-4-2.6-4 2.6-4-2.6-4 2.6-4-2.6-4 2.6-4-2.6-4 2.6V7a2 2 0 0 1 2-2z" fill="url(#r1)" stroke="#F7D3B9" stroke-linejoin="round"/>
<rect x="12" y="9.5" width="24" height="5.5" rx="2.75" fill="url(#r2)"/>
<path d="M14.5 11.2h12" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>
<path d="M13.5 20.5h13M13.5 26h9" stroke="#F2B48A" stroke-width="2" stroke-linecap="round"/>
<path d="M31 20.5h3.5M31 26h3.5" stroke="#F2B48A" stroke-width="2" stroke-linecap="round"/>
<rect x="21.5" y="30.2" width="14" height="5" rx="2.5" fill="url(#r3)"/>`;

const card =
  defs(lg("cd", C.blueL, C.blueD), lg("cc", C.amberL, C.amberD), lg("cb", "#C9DEF8", "#8FB8EA")) +
  `<g transform="rotate(-8 24 24)"><rect x="8" y="8" width="34" height="22" rx="4" fill="url(#cb)"/></g>
<rect x="4" y="15" width="38" height="25" rx="5" fill="url(#cd)"/>
<path d="M9 16.4h28a4.4 4.4 0 0 1 4.1 2.8H4.9A4.4 4.4 0 0 1 9 16.4z" fill="#FFFFFF" fill-opacity=".22"/>
<rect x="4" y="22" width="38" height="4.6" fill="#1F5FAE" fill-opacity=".55"/>
<rect x="9" y="30" width="8" height="6" rx="1.6" fill="url(#cc)"/>
<path d="M22 33h14" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>`;

/** Thẻ đồ thị cột + mũi tên tăng (doanh thu, xu hướng). */
const trend =
  defs(lg("tp", "#FFFFFF", "#E2F7EE"), lg("tb", C.greenL, C.greenD), lg("ta", C.amberL, C.amberD)) +
  `<rect x="5" y="7" width="38" height="35" rx="7" fill="url(#tp)" stroke="#BFE9D6"/>
<path d="M11 36h26" stroke="#BFE9D6" stroke-width="1.4" stroke-linecap="round"/>
<rect x="12" y="26" width="6.4" height="10" rx="2" fill="url(#tb)"/>
<rect x="20.8" y="20" width="6.4" height="16" rx="2" fill="url(#tb)"/>
<rect x="29.6" y="15" width="6.4" height="21" rx="2" fill="url(#tb)"/>
<path d="M13.6 27.6h3.2M22.4 21.6h3.2M31.2 16.6h3.2" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M9.5 24 17 17.5l5.5 3.5L36 10.5M30.5 10h5.8v5.8" stroke="#FFFFFF" stroke-width="5.2"/>
<path d="M9.5 24 17 17.5l5.5 3.5L36 10.5M30.5 10h5.8v5.8" stroke="url(#ta)" stroke-width="2.6"/>
</g>`;

/** Báo cáo dạng cột (không mũi tên). */
const bars =
  defs(lg("bp", "#FFFFFF", "#E3EEFC"), lg("bb", C.blueL, C.blueD), lg("ba", C.amberL, C.amberD)) +
  `<rect x="5" y="7" width="38" height="35" rx="7" fill="url(#bp)" stroke="#C3D8F3"/>
<path d="M11 36h26" stroke="#C3D8F3" stroke-width="1.4" stroke-linecap="round"/>
<rect x="12" y="22" width="6.4" height="14" rx="2" fill="url(#bb)"/>
<rect x="20.8" y="14" width="6.4" height="22" rx="2" fill="url(#ba)"/>
<rect x="29.6" y="18" width="6.4" height="18" rx="2" fill="url(#bb)"/>
<path d="M13.6 23.6h3.2M22.4 15.6h3.2M31.2 19.6h3.2" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>`;

/** Ba tấm xếp chồng nhìn nghiêng (gói liệu trình = nhiều buổi). */
const slab = (yc: number, top: string, side: string) =>
  `<path d="M6 ${yc}L24 ${yc + 7.5}L42 ${yc}V${yc + 3.5}L24 ${yc + 11}L6 ${yc + 3.5}Z" fill="${side}" stroke="${side}" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M24 ${yc - 7.5}L42 ${yc}L24 ${yc + 7.5}L6 ${yc}Z" fill="url(#${top})" stroke="url(#${top})" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M8.6 ${yc}L24 ${yc - 6.4}" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>`;

const layers =
  defs(lg("y1", C.blueL, C.blueD), lg("y2", C.tealL, C.tealD), lg("y3", C.amberL, C.amberD)) +
  slab(30, "y1", "#1F5FAE") +
  slab(22, "y2", "#0D6E6A") +
  slab(14, "y3", "#C26A00");

/** Thùng carton nhìn nghiêng. */
const box =
  defs(lg("x1", C.orangeL, C.orange), lg("x2", C.orange, C.orangeD), lg("x3", "#FFD9BC", C.orangeL)) +
  `<path d="M6 15 24 23v19L6 34z" fill="url(#x2)" stroke="url(#x2)" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M42 15 24 23v19l18-8z" fill="url(#x1)" stroke="url(#x1)" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M24 7 42 15 24 23 6 15z" fill="url(#x3)" stroke="url(#x3)" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M16.46 10.35 34.46 18.35 31.54 19.65 13.54 11.65z" fill="#FFFFFF" fill-opacity=".8"/>
<path d="M34.46 18.35v19l-2.92 1.3v-19z" fill="#FFFFFF" fill-opacity=".6"/>
<path d="M6.6 15.6 24 23.4 41.4 15.6" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="1" stroke-linejoin="round"/>`;

const store =
  defs(lg("s1", "#FFFFFF", "#FDE7EF"), lg("s2", C.pinkL, C.pinkD), lg("s3", C.blueL, C.blueD)) +
  `<rect x="8" y="17" width="32" height="25" rx="3.5" fill="url(#s1)" stroke="#F5C7D8"/>
<path d="M10 7h28a3.5 3.5 0 0 1 3.4 2.7L43 17a4.75 4.75 0 0 1-9.5.2 4.75 4.75 0 0 1-9.5 0 4.75 4.75 0 0 1-9.5 0A4.75 4.75 0 0 1 5 17l1.6-7.3A3.5 3.5 0 0 1 10 7z" fill="url(#s2)"/>
<path d="M14.5 7h5v10.2a2.5 2.5 0 0 1-5 0zM28.5 7h5v10.2a2.5 2.5 0 0 1-5 0z" fill="#FFFFFF" fill-opacity=".85"/>
<path d="M10 8.4h28" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>
<rect x="19.5" y="28" width="9" height="14" rx="2" fill="url(#s3)"/>
<rect x="11" y="27" width="6" height="6" rx="1.4" fill="#C9DEF8"/><rect x="31" y="27" width="6" height="6" rx="1.4" fill="#C9DEF8"/>
<circle cx="26.4" cy="35" r=".9" fill="#FFFFFF"/>`;

const building =
  defs(lg("u1", C.blueL, C.blueD), lg("u2", C.tealL, C.tealD)) +
  `<rect x="26" y="17" width="15" height="25" rx="3" fill="url(#u2)"/>
<rect x="8" y="5" width="21" height="37" rx="3.5" fill="url(#u1)" stroke="#FFFFFF" stroke-width="1.4"/>
<path d="M11 8.5v28" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="1.2" stroke-linecap="round"/>
<g fill="#FFFFFF" fill-opacity=".88"><rect x="13" y="10" width="4" height="4" rx="1"/><rect x="20.5" y="10" width="4" height="4" rx="1"/><rect x="13" y="17" width="4" height="4" rx="1"/><rect x="20.5" y="17" width="4" height="4" rx="1"/><rect x="13" y="24" width="4" height="4" rx="1"/><rect x="20.5" y="24" width="4" height="4" rx="1"/></g>
<rect x="15.5" y="32" width="6.5" height="10" rx="1.6" fill="${C.amberL}"/>
<g fill="#FFFFFF" fill-opacity=".85"><rect x="31.5" y="22" width="4" height="3.4" rx="1"/><rect x="31.5" y="28.5" width="4" height="3.4" rx="1"/><rect x="31.5" y="35" width="4" height="3.4" rx="1"/></g>`;

const bank =
  defs(lg("n1", C.blueL, C.blueD), lg("n2", "#FFFFFF", "#E3EEFC"), lg("n3", C.amberL, C.amberD)) +
  `<path d="M22.4 4.8a3 3 0 0 1 3.2 0L42 14.6a1.8 1.8 0 0 1-.9 3.4H6.9a1.8 1.8 0 0 1-.9-3.4z" fill="url(#n1)"/>
<circle cx="24" cy="12" r="2.6" fill="url(#n3)"/>
<g fill="url(#n2)" stroke="#C3D8F3" stroke-width=".8"><rect x="9" y="20" width="5" height="15" rx="1.6"/><rect x="17.2" y="20" width="5" height="15" rx="1.6"/><rect x="25.8" y="20" width="5" height="15" rx="1.6"/><rect x="34" y="20" width="5" height="15" rx="1.6"/></g>
<rect x="5" y="36" width="38" height="6" rx="2.6" fill="url(#n1)"/>
<path d="M8 37.4h32" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="1.1" stroke-linecap="round"/>`;

const shieldShape = "M24 4 7 10v11c0 10.5 7.2 17.6 17 21 9.8-3.4 17-10.5 17-21V10z";

const shieldBody = (light: string, dark: string, glyph: string) =>
  defs(lg("sd", light, dark)) +
  `<path d="${shieldShape}" fill="url(#sd)"/>
<path d="M24 8.6 11 13.2v8.4c0 8.2 5.5 13.8 13 16.6 7.5-2.8 13-8.4 13-16.6v-8.4z" fill="#FFFFFF" fill-opacity=".16"/>
<path d="M10.6 12.6 21.6 8.5" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>${glyph}`;

const shieldOk = shieldBody(C.tealL, C.tealD, '<path d="M17 22.5l5 5 9.5-10" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>');
const shieldAlert = shieldBody(C.coralL, C.coralD, '<path d="M24 15v9" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/><circle cx="24" cy="30" r="2.2" fill="#FFFFFF"/>');

const lockBody = (open: boolean, light: string, dark: string) =>
  defs(lg("lk", light, dark), lg("ls", "#DCE2EB", C.slateD)) +
  (open
    ? '<path d="M15.5 21v-5.5a8.5 8.5 0 0 1 16.6-2.6" fill="none" stroke="url(#ls)" stroke-width="4.4" stroke-linecap="round"/>'
    : '<path d="M15.5 21v-5.5a8.5 8.5 0 0 1 17 0V21" fill="none" stroke="url(#ls)" stroke-width="4.4" stroke-linecap="round"/>') +
  `<rect x="9" y="19" width="30" height="23" rx="6" fill="url(#lk)"/>
<path d="M14.5 20.4h19a4.6 4.6 0 0 1 4.3 3H10.2a4.6 4.6 0 0 1 4.3-3z" fill="#FFFFFF" fill-opacity=".25"/>
<circle cx="24" cy="29" r="3.2" fill="${C.ink}" fill-opacity=".45"/><path d="M22.7 30.4h2.6l.8 5.2h-4.2z" fill="${C.ink}" fill-opacity=".45"/>`;

const lock = lockBody(false, C.amberL, C.amberD);
const lockOpen = lockBody(true, C.greenL, C.greenD);

/** Chìa khoá: vẽ 2 lần (viền trắng rồi tô vàng) để tách khỏi nền. */
const keyParts =
  '<circle cx="12" cy="24" r="10"/><rect x="19" y="21.1" width="23" height="5.8" rx="2.9"/><rect x="31.6" y="24" width="4.6" height="8.6" rx="1.5"/><rect x="37.8" y="24" width="4.2" height="6.6" rx="1.5"/>';

const key =
  defs(lgUser("ky", C.amberL, C.amberD, 4, 42)) +
  `<g transform="rotate(45 24 24)">
<g fill="#FFFFFF" stroke="#FFFFFF" stroke-width="2.6" stroke-linejoin="round">${keyParts}</g>
<g fill="url(#ky)">${keyParts}</g>
<circle cx="12" cy="24" r="3.8" fill="#FFFFFF"/>
<path d="M5.4 21a7.2 7.2 0 0 1 3.6-4" fill="none" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>
</g>`;

const phone =
  defs(lg("z1", C.zaloL, C.zaloD), lg("z2", "#FFFFFF", "#E3EEFC")) +
  `<rect x="12" y="3.5" width="24" height="39" rx="6.5" fill="url(#z1)"/>
<path d="M14.5 6.5a5 5 0 0 1 4.5-2" fill="none" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>
<rect x="15" y="9" width="18" height="27.5" rx="2.6" fill="url(#z2)"/>
<rect x="20.5" y="5.6" width="7" height="1.6" rx=".8" fill="#FFFFFF" fill-opacity=".6"/>
<path d="M18.4 13h11.2a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-6l-3 2.4V22h-2.2a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z" fill="url(#z1)"/>
<circle cx="21" cy="17.5" r="1.1" fill="#FFFFFF"/><circle cx="24" cy="17.5" r="1.1" fill="#FFFFFF"/><circle cx="27" cy="17.5" r="1.1" fill="#FFFFFF"/>
<rect x="18" y="27" width="12" height="2.2" rx="1.1" fill="#C9DEF8"/><rect x="18" y="31" width="8" height="2.2" rx="1.1" fill="#C9DEF8"/>
<rect x="21" y="38.8" width="6" height="1.6" rx=".8" fill="#FFFFFF" fill-opacity=".7"/>`;

const care =
  defs(lg("hp", C.pinkL, C.pinkD)) +
  `<path d="M24 41.5S5 30.6 5 18a9.7 9.7 0 0 1 19-3.4A9.7 9.7 0 0 1 43 18c0 12.6-19 23.5-19 23.5z" fill="url(#hp)"/>
<path d="M10 16.2a5.8 5.8 0 0 1 5.8-4.4" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>
<path d="M24 22.5c1.6-2.6 6.6-2.4 6.6 1.6 0 3.6-6.6 7.4-6.6 7.4s-6.6-3.8-6.6-7.4c0-4 5-4.2 6.6-1.6z" fill="#FFFFFF" fill-opacity=".9"/>
<path d="M40.4 3.4l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" fill="${C.amberL}"/>`;

const clock =
  defs(lg("hf", "#FFFFFF", "#DCF4F1"), lg("hr", C.tealL, C.tealD), lg("hd", C.amberL, C.amberD)) +
  `<circle cx="24" cy="23" r="14" fill="url(#hf)" stroke="#BFE7E3"/>
<path d="M6.5 23A17.5 17.5 0 1 1 11.63 35.37" fill="none" stroke="url(#hr)" stroke-width="3.4" stroke-linecap="round"/>
<path d="M2.6 21.6h7.8l-3.9 5.4z" fill="${C.tealD}" stroke="${C.tealD}" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M23.2 11.6h1.6V14h-1.6zM33.9 22.2h2.4v1.6h-2.4zM23.2 32h1.6v2.4h-1.6zM11.7 22.2h2.4v1.6h-2.4z" fill="${C.tealD}" fill-opacity=".5"/>
<path d="M24 23v-7.2M24 23l5 3" fill="none" stroke="#0F6F6B" stroke-width="2.6" stroke-linecap="round"/>
<circle cx="24" cy="23" r="2.3" fill="url(#hd)"/>`;

const hourglass =
  defs(lg("gs", "#DCE2EB", C.slateD), lg("ga", C.amberL, C.amberD)) +
  `<path d="M13 9h22v4.5c0 4.5-6.5 7.5-6.5 10.5s6.5 6 6.5 10.5V38H13v-3.5c0-4.5 6.5-7.5 6.5-10.5S13 18 13 13.5z" fill="#EEF6FF" stroke="#C3D8F3"/>
<path d="M16.6 13.4h14.8c-.7 2.8-5.2 4.9-6.2 7.8h-2.4c-1-2.9-5.5-5-6.2-7.8z" fill="url(#ga)"/>
<path d="M15.4 37c0-3.4 4.4-6.6 8.6-6.6s8.6 3.2 8.6 6.6z" fill="url(#ga)"/>
<path d="M24 21.4v8.6" stroke="${C.amberD}" stroke-width="1.4" stroke-linecap="round"/>
<path d="M15.8 12.2c.4 2 1.6 3.4 3 4.6" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round"/>
<rect x="9.5" y="4" width="29" height="5.4" rx="2.7" fill="url(#gs)"/>
<rect x="9.5" y="37.6" width="29" height="5.4" rx="2.7" fill="url(#gs)"/>`;

const checkOrb = orb(C.greenL, C.greenD, "#137A54", '<path d="M15.5 24.5l6 6 11-12" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>');
const alertOrb = orb(C.coralL, C.coralD, "#B83636", '<path d="M24 14v12" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="32.6" r="2.6" fill="#FFFFFF"/>');
const xOrb = orb(C.coralL, C.coralD, "#B83636", '<path d="M17.5 17.5l13 13M30.5 17.5l-13 13" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>');
const infoOrb = orb(C.blueL, C.blueD, "#1F5FAE", '<circle cx="24" cy="15.6" r="2.6" fill="#FFFFFF"/><path d="M24 22v11" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>');
const pauseOrb = orb(C.amberL, C.amberD, "#C26A00", '<path d="M19.5 16.5v15M28.5 16.5v15" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>');

const warn =
  defs(lg("wa", C.amberL, C.amberD)) +
  `<path d="M21 8.6a3.5 3.5 0 0 1 6 0l16.4 28.4a3.5 3.5 0 0 1-3 5.3H7.6a3.5 3.5 0 0 1-3-5.3z" fill="#C26A00"/>
<path d="M21 7.2a3.5 3.5 0 0 1 6 0l16.4 28.4a3.5 3.5 0 0 1-3 5.3H7.6a3.5 3.5 0 0 1-3-5.3z" fill="url(#wa)"/>
<path d="M24 17v10" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round"/><circle cx="24" cy="33.2" r="2.3" fill="#FFFFFF"/>
<path d="M19.4 11.6 12.4 23.8" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>`;

const searchBody = (inner: string) =>
  defs(lg("mh", "#DCE2EB", C.slateD), lg("ml", "#F4F9FF", "#C9DEF8"), lg("mr", C.blueL, C.blueD)) +
  `<path d="M30 30 40.5 40.5" stroke="url(#mh)" stroke-width="6.5" stroke-linecap="round"/>
<circle cx="20" cy="20" r="13.5" fill="url(#ml)" stroke="url(#mr)" stroke-width="4.5"/>
<path d="M12.6 17a8 8 0 0 1 5-5" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>${inner}`;

const search = searchBody("");
const searchX = searchBody(`<path d="M16.6 16.6l6.8 6.8M23.4 16.6l-6.8 6.8" stroke="${C.coralD}" stroke-width="2.6" stroke-linecap="round"/>`);

const send =
  defs(lg("p1", "#D6EBFF", C.blueL), lg("p2", C.blueL, C.blueD)) +
  `<path d="M4.5 22.5 42 6 20.5 27.5z" fill="url(#p1)" stroke="url(#p1)" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M20.5 27.5 42 6 30.5 41.5z" fill="url(#p2)" stroke="url(#p2)" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M20.5 27.5 23.5 38.5l4.6-6.8z" fill="#1F5FAE"/>
<path d="M20.5 27.5 42 6" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round"/>
<path d="M5.5 33.5h7M8.5 38.5h6" stroke="${C.amberL}" stroke-width="2.4" stroke-linecap="round"/>`;

const mail =
  defs(lg("e1", "#FFFFFF", "#E3EEFC"), lg("e2", C.blueL, C.blueD), lg("e3", C.amberL, C.amberD)) +
  `<rect x="5" y="12" width="38" height="28" rx="5" fill="url(#e1)" stroke="#C3D8F3"/>
<path d="M8 37.5 18.6 27.5M40 37.5 29.4 27.5" stroke="#C3D8F3" stroke-width="1.6" stroke-linecap="round"/>
<path d="M7.4 12.5h33.2a2 2 0 0 1 1.2 3.6L26.4 28.2a4 4 0 0 1-4.8 0L6.2 16.1a2 2 0 0 1 1.2-3.6z" fill="url(#e2)"/>
<path d="M10 14h28" stroke="#FFFFFF" stroke-opacity=".4" stroke-width="1.2" stroke-linecap="round"/>
<circle cx="39" cy="11" r="5" fill="url(#e3)" stroke="#FFFFFF" stroke-width="1.6"/>`;

const pageShape = "M12 4h15l11 11v23a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z";

const doc =
  defs(lg("d1", "#FFFFFF", "#E3EEFC"), lg("d2", C.blueL, C.blueD)) +
  `<path d="${pageShape}" fill="url(#d1)" stroke="#C3D8F3"/>
<path d="M27 4v8a3 3 0 0 0 3 3h8z" fill="url(#d2)"/>
<path d="M14 21h12M14 27h19M14 33h13" stroke="#9EC3EE" stroke-width="2.2" stroke-linecap="round"/>`;

const sheet =
  defs(lg("f1", "#FFFFFF", "#E2F7EE"), lg("f2", C.greenL, C.greenD)) +
  `<path d="${pageShape}" fill="url(#f1)" stroke="#BFE9D6"/>
<path d="M27 4v8a3 3 0 0 0 3 3h8z" fill="url(#f2)"/>
<rect x="13" y="19" width="20" height="17" rx="2.4" fill="url(#f2)"/>
<path d="M13 24.6h20M13 30.2h20M20 19v17" stroke="#FFFFFF" stroke-opacity=".85" stroke-width="1.4"/>`;

const book =
  defs(lg("o1", "#FFFFFF", "#DCF4F1"), lg("o2", C.tealL, C.tealD), lg("o3", C.amberL, C.amberD)) +
  `<path d="M3 12v27.5c8.5-.6 15.2.6 21 4.2 5.8-3.6 12.5-4.8 21-4.2V12" fill="none" stroke="url(#o2)" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>
<path d="M24 13C19.5 9.5 13 8.5 5.5 9v27.5c7.5-.5 14 .5 18.5 4z" fill="url(#o1)"/>
<path d="M24 13c4.5-3.5 11-4.5 18.5-4v27.5c-7.5-.5-14 .5-18.5 4z" fill="url(#o1)"/>
<path d="M24 13v27.5" stroke="#9ADBD4" stroke-width="1.4"/>
<path d="M9.5 16.5c4.2-.2 8 .4 10.6 1.8M9.5 22c4.2-.2 8 .4 10.6 1.8M9.5 27.5c4.2-.2 8 .4 10.6 1.8M38.5 22c-4.2-.2-8 .4-10.6 1.8M38.5 27.5c-4.2-.2-8 .4-10.6 1.8" fill="none" stroke="#A8E3DD" stroke-width="1.8" stroke-linecap="round"/>
<path d="M29.5 8.6V20l2.8-2.2 2.8 2.2V8.2" fill="url(#o3)"/>`;

const sliders =
  defs(lg("v1", "#FFFFFF", "#EEF1F6"), lg("v2", C.blueL, C.blueD), lg("v3", C.amberL, C.amberD), lg("v4", C.greenL, C.greenD)) +
  `<rect x="5" y="6" width="38" height="36" rx="9" fill="url(#v1)" stroke="#DCE2EB"/>
<path d="M12 16h24M12 24h24M12 32h24" stroke="#D7DEE8" stroke-width="3" stroke-linecap="round"/>
<path d="M12 16h16M12 24h6M12 32h19" stroke="#9EB5D3" stroke-width="3" stroke-linecap="round"/>
<circle cx="28" cy="16" r="4.6" fill="url(#v2)" stroke="#FFFFFF" stroke-width="1.6"/>
<circle cx="18" cy="24" r="4.6" fill="url(#v3)" stroke="#FFFFFF" stroke-width="1.6"/>
<circle cx="31" cy="32" r="4.6" fill="url(#v4)" stroke="#FFFFFF" stroke-width="1.6"/>`;

/** Đường bánh răng [teeth] răng quanh (cx, cy). */
function gearPath(cx: number, cy: number, rOut: number, rIn: number, teeth: number): string {
  const step = (Math.PI * 2) / teeth;
  const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    for (const [da, r] of [
      [-0.36, rIn],
      [-0.2, rOut],
      [0.2, rOut],
      [0.36, rIn],
    ] as const) {
      const ang = a + da * step;
      pts.push(`${(cx + r * Math.cos(ang)).toFixed(2)} ${(cy + r * Math.sin(ang)).toFixed(2)}`);
    }
  }
  return `M${pts.join("L")}Z`;
}

const gear =
  defs(lg("g1", "#D6DDE8", C.slateD), lg("g2", C.blueL, C.blueD)) +
  `<path d="${gearPath(24, 25.4, 18, 13.6, 8)}" fill="#4F5A6B" stroke="#4F5A6B" stroke-width="2.2" stroke-linejoin="round"/>
<path d="${gearPath(24, 24, 18, 13.6, 8)}" fill="url(#g1)" stroke="url(#g1)" stroke-width="2.2" stroke-linejoin="round"/>
<circle cx="24" cy="24" r="7.6" fill="#FFFFFF"/><circle cx="24" cy="24" r="4.4" fill="url(#g2)"/>
<path d="M12.4 17.2A13 13 0 0 1 18 12" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/>`;

const cylinder = (y: number) =>
  `<path d="M8 ${y}v7c0 2.8 7.2 5 16 5s16-2.2 16-5v-7" fill="url(#db)"/><ellipse cx="24" cy="${y}" rx="16" ry="5" fill="url(#dt)"/>`;

const database =
  defs(lg("db", C.tealL, C.tealD), lg("dt", "#C8F2EF", C.tealL)) +
  cylinder(29) +
  cylinder(19) +
  cylinder(9) +
  '<path d="M12 9.6c2.6 1.4 6.8 2.2 12 2.2" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"/>' +
  '<circle cx="33" cy="25.6" r="1.4" fill="#FFFFFF" fill-opacity=".85"/><circle cx="33" cy="35.6" r="1.4" fill="#FFFFFF" fill-opacity=".85"/>';

const ticket =
  defs(lg("tk", C.pinkL, C.pinkD)) +
  `<path d="M7 11h34a3 3 0 0 1 3 3v5.5a4.5 4.5 0 0 0 0 9V34a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5.5a4.5 4.5 0 0 0 0-9V14a3 3 0 0 1 3-3z" fill="url(#tk)"/>
<path d="M8 12.4h32a2.6 2.6 0 0 1 2.4 2.2H5.6A2.6 2.6 0 0 1 8 12.4z" fill="#FFFFFF" fill-opacity=".25"/>
<path d="M32 15v18" stroke="#FFFFFF" stroke-opacity=".65" stroke-width="1.6" stroke-dasharray="2.4 2.6" stroke-linecap="round"/>
<circle cx="13.5" cy="19.5" r="2.6" fill="#FFFFFF"/><circle cx="23.5" cy="28.5" r="2.6" fill="#FFFFFF"/>
<path d="M23.5 18 13.5 30" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="38" cy="24" r="2" fill="${C.amberL}"/>`;

const tag =
  defs(lg("tg", C.coralL, C.coralD)) +
  `<path d="M6 8.5A2.5 2.5 0 0 1 8.5 6h14.6a3 3 0 0 1 2.1.9l16.3 16.3a3 3 0 0 1 0 4.2L27.4 41.5a3 3 0 0 1-4.2 0L6.9 25.2a3 3 0 0 1-.9-2.1z" fill="url(#tg)"/>
<circle cx="15" cy="15" r="3.6" fill="#FFFFFF"/>
<path d="M9 9.4h12.4" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round"/>
<path d="M21 27l7-7M24.5 30.5l5-5" stroke="#FFFFFF" stroke-opacity=".85" stroke-width="2.2" stroke-linecap="round"/>`;

const bed =
  defs(lg("e4", C.blueL, C.blueD), lg("e5", "#FFFFFF", "#E3EEFC"), lg("e6", C.tealL, C.tealD)) +
  `<rect x="5" y="9" width="7.5" height="32" rx="3.2" fill="url(#e4)"/>
<path d="M7.4 12v24" stroke="#FFFFFF" stroke-opacity=".4" stroke-width="1.2" stroke-linecap="round"/>
<rect x="9" y="22" width="34" height="11" rx="4" fill="url(#e5)" stroke="#C3D8F3"/>
<path d="M21 22h18a4 4 0 0 1 4 4v7H21z" fill="url(#e6)"/>
<path d="M23 23.6h15" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>
<rect x="13.5" y="15.5" width="10" height="7" rx="3.4" fill="#FFFFFF" stroke="#C3D8F3"/>
<rect x="5" y="32" width="38" height="4.4" rx="2.2" fill="#1F5FAE"/>
<rect x="38" y="35" width="4" height="6" rx="1.6" fill="#5B6472"/>`;

const trophy =
  defs(lg("tr", C.amberL, C.amberD), lg("tq", C.violetL, C.violetD)) +
  `<path d="M13 12H8.8a3.8 3.8 0 0 0 0 7.6c1.6 0 3.4.4 4.8 1.6M35 12h4.2a3.8 3.8 0 0 1 0 7.6c-1.6 0-3.4.4-4.8 1.6" fill="none" stroke="${C.amberD}" stroke-width="3" stroke-linecap="round"/>
<path d="M12 6h24v10c0 7.2-5.4 13-12 13S12 23.2 12 16z" fill="url(#tr)"/>
<path d="M15.5 8.5v7c0 2.6 1 5 2.6 6.8" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/>
<rect x="21.6" y="28" width="4.8" height="6" fill="#E08A00"/>
<rect x="14" y="33.6" width="20" height="8" rx="2.8" fill="url(#tq)"/>
<path d="M24 11.6l1.5 3.1 3.4.4-2.5 2.3.7 3.4-3.1-1.7-3.1 1.7.7-3.4-2.5-2.3 3.4-.4z" fill="#FFFFFF"/>`;

const flame =
  defs(lg("fl", C.coralL, C.orangeD), lg("fi", "#FFE9A8", C.amberD)) +
  `<path d="M24 42c-8.8 0-15-6-15-14 0-6.2 3.8-10.2 6.8-13.4 1 3.6 3 5.6 5 6.4-1.2-6.6 2-13 7.2-17 0 6 4 9.4 7 12.6 2.8 3 4 6.4 4 10.4C39 36 32.8 42 24 42z" fill="url(#fl)"/>
<path d="M24 42c-4.6 0-7.6-3-7.6-7.2 0-4 2.8-6.6 5-8.4.2 2.4 1.4 3.8 2.8 4.4-.2-3.6 1.6-6.6 4-8.4 0 3.4 1.8 5 3 6.6 1.4 1.8 2 3.6 2 5.6 0 4.4-3.4 7.4-9.2 7.4z" fill="url(#fi)"/>
<path d="M13.6 24.6c.6-2.6 2-4.6 3.4-6.2" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/>`;

const bell =
  defs(lg("bl", C.amberL, C.amberD)) +
  `<path d="M24 6a3 3 0 0 1 3 3v1.2c5.8 1.3 10 6.4 10 12.5v7.3l3.2 4.6a1.8 1.8 0 0 1-1.5 2.8H9.3a1.8 1.8 0 0 1-1.5-2.8L11 30v-7.3c0-6.1 4.2-11.2 10-12.5V9a3 3 0 0 1 3-3z" fill="url(#bl)"/>
<path d="M19.5 39.6a4.5 4.5 0 0 0 9 0z" fill="#C26A00"/>
<path d="M15.6 22a9 9 0 0 1 5-6.6" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="1.8" stroke-linecap="round"/>
<circle cx="37" cy="10" r="4.6" fill="${C.coralD}" stroke="#FFFFFF" stroke-width="1.6"/>`;

const checkRow = (y: number, done: boolean) =>
  (done
    ? `<path d="M15 ${y}l1.8 1.8 3.4-3.6" fill="none" stroke="${C.greenD}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<circle cx="17.4" cy="${y - 0.2}" r="2.4" fill="none" stroke="#C3D8F3" stroke-width="1.6"/>`) +
  `<path d="M23 ${y - 0.2}h9" stroke="#C9DEF8" stroke-width="2.2" stroke-linecap="round"/>`;

const clipboard =
  defs(lg("cl", C.blueL, C.blueD), lg("cs", "#DCE2EB", C.slateD)) +
  `<rect x="8" y="7" width="32" height="35" rx="6" fill="url(#cl)"/>
<path d="M13 8.4h22a4.6 4.6 0 0 1 4.2 2.8H8.8A4.6 4.6 0 0 1 13 8.4z" fill="#FFFFFF" fill-opacity=".22"/>
<rect x="12" y="12.5" width="24" height="26" rx="3" fill="#FFFFFF"/>
<rect x="17" y="4" width="14" height="7.4" rx="3" fill="url(#cs)" stroke="#FFFFFF" stroke-width="1.4"/>
${checkRow(20, true)}${checkRow(26, true)}${checkRow(32, false)}`;

const pin =
  defs(lg("pp", C.coralL, C.coralD)) +
  `<path d="M24 42s-13-11.6-13-22A13 13 0 0 1 37 20c0 10.4-13 22-13 22z" fill="url(#pp)" stroke="#FFFFFF" stroke-width="1.4" stroke-linejoin="round"/>
<circle cx="24" cy="20" r="5" fill="#FFFFFF"/>
<path d="M15.6 16.6a8.6 8.6 0 0 1 5-5.2" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>`;

const megaphone =
  defs(lg("mg", C.coralL, C.coralD), lg("mm", "#FFFFFF", "#FDE2E2")) +
  `<path d="M9 20h6l17-10v28L15 28H9a4 4 0 0 1-4-4z" fill="url(#mm)" stroke="#F5BDBD"/>
<path d="M32 10l4.5-2.6A2 2 0 0 1 39.5 9v30a2 2 0 0 1-3 1.7L32 38z" fill="url(#mg)"/>
<path d="M15 28l2.6 10.4a2.6 2.6 0 0 1-5 1.4L9.4 28z" fill="url(#mg)"/>
<path d="M42.5 18.5v11" stroke="${C.amberD}" stroke-width="2.6" stroke-linecap="round"/>`;

/** Khối vuông dự phòng (icon chưa có hình riêng): khối gradient theo tông + vệt sáng; biểu tượng trắng vẽ đè bên ngoài. */
const gemTones = {
  primary: [C.blueL, C.blueD, "#1F5FAE"],
  ai: [C.violetL, C.violetD, "#4B33B5"],
  success: [C.greenL, C.greenD, "#137A54"],
  warning: [C.amberL, C.amberD, "#C26A00"],
  destructive: [C.coralL, C.coralD, "#B83636"],
  muted: [C.slateL, C.slateD, "#4F5A6B"],
} as const;

export type ArtTone = keyof typeof gemTones;

export function gemBody(tone: ArtTone): string {
  const [light, dark, depth] = gemTones[tone];
  return (
    defs(lg("gm", light, dark)) +
    `<rect x="6" y="6.6" width="36" height="36" rx="11" fill="${depth}"/>
<rect x="6" y="5" width="36" height="36" rx="11" fill="url(#gm)"/>
<path d="M15.5 6.6h17a9.5 9.5 0 0 1 8.4 5H7.1a9.5 9.5 0 0 1 8.4-5z" fill="#FFFFFF" fill-opacity=".22"/>`
  );
}

/** Vị trí biểu tượng trắng trên khối dự phòng (theo % khung): tâm khối (24, 23) / 48. */
export const GEM_GLYPH_BOX = { left: "27%", top: "25%", size: "46%" } as const;

export const arts = {
  calendar: calendarBody("url(#ct)"),
  "calendar-check": calendarBody("url(#ct)") + okBadge,
  "calendar-x": calendarBody("#C9DEF8") + xBadge,
  chat,
  bot,
  person,
  "person-check": personShifted + okBadge,
  "person-plus": personShifted + plusBadge,
  "person-x": personShifted + xBadge,
  staff,
  people,
  wallet,
  coins,
  receipt,
  card,
  trend,
  bars,
  layers,
  box,
  "box-check": box + okBadge,
  "box-plus": box + plusBadge,
  "box-x": box + xBadge,
  store,
  building,
  bank,
  shield: shieldOk,
  "shield-alert": shieldAlert,
  lock,
  "lock-open": lockOpen,
  key,
  phone,
  care,
  clock,
  hourglass,
  check: checkOrb,
  alert: alertOrb,
  x: xOrb,
  info: infoOrb,
  pause: pauseOrb,
  warn,
  search,
  "search-x": searchX,
  send,
  mail,
  doc,
  sheet,
  book,
  "book-check": book + okBadge,
  sliders,
  gear,
  database,
  ticket,
  tag,
  bed,
  trophy,
  flame,
  bell,
  clipboard,
  pin,
  megaphone,
} as const;

export type ArtKey = keyof typeof arts;

/**
 * Gắn tiền tố riêng cho mọi id trong hình (id="x" → id="<p>x", url(#x) → url(#<p>x)): trên trang web mọi SVG nằm chung một
 * không gian id, hai icon cùng dùng id "cp" sẽ lấy nhầm gradient của nhau.
 */
export function scopeIds(svg: string, prefix: string): string {
  return svg.replace(/id="([^"]+)"/g, `id="${prefix}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`);
}
