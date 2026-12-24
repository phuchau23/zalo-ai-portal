/**
 * Văn phòng Zalo cá nhân — cảnh tĩnh (tường, sàn, bàn ghế, cây, bóng đổ), dựng MỘT lần lúc nạp module (hằng `SCENE`).
 * Vẽ theo thuật toán hoạ sĩ: mỗi đồ vật có khoá `x + y`, vẽ từ nhỏ đến lớn; đồ treo tường khoá âm, đèn thả khoá lớn nhất.
 * Hộp 3D `B()` vẽ 3 mặt: mặt trên sáng hơn, mặt trái màu gốc, mặt phải tối hơn. Port nguyên từ bản mẫu giao diện 2.
 */
import { GX, GY, LANE, M, P, TH, TW, iso, ok, type Mat, type Pt } from "./iso";
import { SLOT_Y, type StationId } from "./routes";

export type ZoneId = StationId | "phones" | "rest" | "board";

/** Mặt đa giác của cảnh; `st` = khu chứa đồ vật (để làm mờ khi lọc). */
export type Face = { d: string; f: string; st: string | null };

/** Vùng sàn (x0, y0, x1, y1) của từng khu — viền khi trỏ/bấm. */
export const FOOT: Record<Exclude<ZoneId, "board">, readonly [number, number, number, number]> = {
  gate: [0.7, 7.9, 4.4, 10.85],
  phones: [0.05, 2.95, 0.85, 8.25],
  greet: [1.6, 0.7, 5.0, 3.7],
  friend: [1.6, 4.3, 4.6, 6.6],
  consult: [6.1, 0.7, 10.6, 5.1],
  booking: [11.0, 1.4, 13.85, 5.1],
  call: [10.7, 7.5, 13.85, 10.85],
  rest: [5.5, 7.5, 10.2, 10.85],
};
/** Bảng lượt tin treo tường phải. */
export const BOARD = { x0: 0.4, x1: 8.4, z0: 54, z1: 112 } as const;
/** Chỗ đặt bong bóng tên khu (x, y, z). */
export const ANCHOR: Record<ZoneId, readonly [number, number, number]> = {
  gate: [2.9, 9.92, 30],
  phones: [0.4, 6.6, 150],
  greet: [5.05, 1.5, 34],
  friend: [3.1, 5.0, 46],
  consult: [8.35, 2.95, 58],
  booking: [12.5, 2.6, 60],
  call: [12.4, 8.25, 54],
  rest: [8.0, 9.12, 34],
  board: [8.15, 0.07, 124],
};

/** Đường viền vùng sàn (hoặc mặt bảng) của một khu. */
export function footPath(k: ZoneId): string {
  if (k === "board") {
    return P([iso(BOARD.x0, 0.07, BOARD.z0), iso(BOARD.x1, 0.07, BOARD.z0), iso(BOARD.x1, 0.07, BOARD.z1), iso(BOARD.x0, 0.07, BOARD.z1)]);
  }
  const [a, b, c, d] = FOOT[k];
  return P([iso(a, b), iso(c, b), iso(c, d), iso(a, d)]);
}

type Obj = { key: number; st: string | null; items: { d: string; f: string }[] };
type BoxColors = { left?: string; right?: string; top?: string };

export function buildStaticScene() {
  const objs: Obj[] = [];
  let cur: Obj = { key: 0, st: null, items: [] };
  const shadows: string[] = [];
  const obj = (key: number, fn: () => void, st: string | null = null) => {
    cur = { key, st, items: [] };
    fn();
    objs.push(cur);
  };
  const B = (x0: number, y0: number, x1: number, y1: number, h: number, z0: number, m: Mat, o: BoxColors = {}) => {
    const t = z0 + h;
    const A = iso(x0, y0, t),
      Bp = iso(x1, y0, t),
      C = iso(x1, y1, t),
      D = iso(x0, y1, t),
      B0 = iso(x1, y0, z0),
      C0 = iso(x1, y1, z0),
      D0 = iso(x0, y1, z0);
    cur.items.push({ d: P([Bp, C, C0, B0]), f: o.right || ok(m, -0.07) });
    cur.items.push({ d: P([D, C, C0, D0]), f: o.left || ok(m) });
    cur.items.push({ d: P([A, Bp, C, D]), f: o.top || ok(m, 0.035) });
  };
  const Q = (pts: readonly (readonly [number, number, number?])[], f: string) =>
    cur.items.push({ d: P(pts.map((p) => iso(p[0], p[1], p[2] || 0))), f });
  const onX = (x: number, a: number, b: number, z0: number, z1: number, f: string) =>
    Q(
      [
        [x, a, z0],
        [x, b, z0],
        [x, b, z1],
        [x, a, z1],
      ],
      f,
    );
  const onY = (y: number, a: number, b: number, z0: number, z1: number, f: string) =>
    Q(
      [
        [a, y, z0],
        [b, y, z0],
        [b, y, z1],
        [a, y, z1],
      ],
      f,
    );
  const dot = (x: number, y: number, z: number, r: number, f: string) => {
    const c = iso(x, y, z);
    cur.items.push({ d: `M${(c[0] - r).toFixed(1)} ${c[1].toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`, f });
  };
  const shadow = (x0: number, y0: number, x1: number, y1: number) =>
    shadows.push(
      P(
        (
          [
            [x0 + 0.02, y0 + 0.06],
            [x1 + 0.2, y0 + 0.06],
            [x1 + 0.2, y1 + 0.24],
            [x0 + 0.02, y1 + 0.24],
          ] as const
        ).map((p) => iso(p[0], p[1], 0)),
      ),
    );
  const chair = (cx: number, cy: number) => {
    B(cx - 0.24, cy - 0.03, cx + 0.24, cy + 0.03, 1.2, 0, M.dark);
    B(cx - 0.03, cy - 0.24, cx + 0.03, cy + 0.24, 1.2, 0, M.dark);
    B(cx - 0.03, cy - 0.03, cx + 0.03, cy + 0.03, 9, 1.2, M.metal);
    (
      [
        [-0.24, -0.03],
        [0.24, -0.03],
        [0, -0.24],
        [0, 0.24],
      ] as const
    ).forEach(([dx, dy]) => dot(cx + dx, cy + dy, 0.6, 1.3, "oklch(0.22 0.01 262)"));
    B(cx - 0.27, cy - 0.25, cx + 0.27, cy + 0.22, 2.2, 10, M.dark);
    B(cx - 0.25, cy - 0.23, cx + 0.25, cy + 0.18, 2, 12.2, M.chair);
    [cx - 0.3, cx + 0.24].forEach((ax) => {
      B(ax, cy - 0.05, ax + 0.06, cy + 0.02, 6, 12, M.dark);
      B(ax - 0.01, cy - 0.2, ax + 0.07, cy + 0.05, 1.2, 18, M.dark);
    });
    B(cx - 0.26, cy + 0.15, cx + 0.26, cy + 0.23, 15, 13.5, M.dark);
    onY(cy + 0.15, cx - 0.21, cx + 0.21, 15.5, 27, ok(M.chair, 0.06));
    B(cx - 0.15, cy + 0.16, cx + 0.15, cy + 0.23, 4.5, 29.5, M.dark);
  };
  // màn hình quay về phía +y
  const monitor = (cx: number, y: number, face?: string) => {
    B(cx - 0.17, y + 0.02, cx + 0.17, y + 0.22, 1, 22.5, M.dark);
    B(cx - 0.035, y + 0.1, cx + 0.035, y + 0.16, 7, 23.5, M.metal);
    B(cx - 0.52, y + 0.12, cx + 0.52, y + 0.19, 16, 28, M.dark);
    onY(y + 0.191, cx - 0.46, cx + 0.46, 29.5, 42.5, "oklch(0.27 0.03 255)");
    onY(y + 0.191, cx - 0.46, cx + 0.46, 41.2, 42.5, ok(M.zalo));
    onY(y + 0.191, cx - 0.4, cx - 0.1, 36, 38.5, "oklch(0.55 0.08 230)");
    onY(y + 0.191, cx - 0.05, cx + 0.4, 36, 38.5, ok(M.ai));
    onY(y + 0.191, cx - 0.4, cx + 0.15, 32, 33.6, "oklch(0.48 0.04 250)");
    onY(y + 0.191, cx + 0.2, cx + 0.4, 31.5, 34, face || ok(M.zalo));
    B(cx - 0.36, y + 0.34, cx + 0.2, y + 0.5, 1, 22.5, M.porc);
  };
  const desk = (x0: number, y0: number, x1: number, y1: number, h = 20) => {
    shadow(x0, y0, x1, y1);
    [x0 + 0.06, x1 - 0.12].forEach((a) => B(a, y0 + 0.08, a + 0.06, y1 - 0.08, h, 0, M.metal));
    B(x0 + 0.12, y0 + 0.12, x1 - 0.12, y0 + 0.16, 9, h - 10, M.metal);
    B(x0, y0, x1, y1, 2.5, h, M.wood, { left: "oklch(0.72 0.05 65)", right: "oklch(0.68 0.05 65)" });
    for (let g = y0 + 0.14; g < y1 - 0.05; g += 0.17)
      Q(
        [
          [x0 + 0.05, g, h + 2.5],
          [x1 - 0.05, g, h + 2.5],
          [x1 - 0.05, g + 0.012, h + 2.5],
          [x0 + 0.05, g + 0.012, h + 2.5],
        ],
        "oklch(0.7 0.06 65 / 0.35)",
      );
  };
  const plant = (x: number, y: number, s = 1) => {
    shadow(x - 0.17, y - 0.17, x + 0.17, y + 0.17);
    B(x - 0.17, y - 0.17, x + 0.17, y + 0.17, 11 * s, 0, M.pot);
    B(x - 0.15, y - 0.15, x + 0.15, y + 0.15, 0.6, 11 * s, [0.35, 0.03, 60]);
    (
      [
        [-0.1, 0.08, 18, 7, -0.08],
        [0.1, 0.06, 20, 6.5, -0.05],
        [0.02, -0.1, 24, 7, -0.02],
        [-0.12, -0.05, 28, 6, 0],
        [0.12, -0.1, 31, 5.5, 0.03],
        [0, 0.02, 33, 6, 0.05],
        [-0.04, -0.08, 39, 4.5, 0.08],
      ] as const
    ).forEach(([dx, dy, z, r, l]) => dot(x + dx, y + dy, z * s, r * s, ok(M.leaf, l)));
  };
  const frame = "oklch(0.86 0.01 250)",
    wallFace = ok(M.wall),
    wallSide = ok(M.wall, -0.06),
    wallTop = ok(M.wall, -0.1);
  const WH = 118,
    DOOR_A = 9.3,
    DOOR_B = 10.5;

  // tường trái (x = 0): cửa sổ, cửa ra vào cạnh Cổng nhận số, biển báo đỏ
  obj(-100, () => {
    onX(-0.16, DOOR_A, DOOR_B, 0, 84, "oklch(0.93 0.035 230)");
    B(-0.16, 0, 0, DOOR_A, WH, 0, M.wall, { right: wallFace, left: wallSide, top: wallTop });
    B(-0.16, DOOR_B, 0, GY, WH, 0, M.wall, { right: wallFace, left: wallSide, top: wallTop });
    B(-0.16, DOOR_A, 0, DOOR_B, WH - 84, 84, M.wall, { right: wallFace, left: wallSide, top: wallTop });
    onX(0, 0, DOOR_A, 0, 5, "oklch(0.9 0.01 80)");
    onX(0, DOOR_B, GY, 0, 5, "oklch(0.9 0.01 80)");
    onX(0, 0, DOOR_A, 5, 6, "oklch(0.84 0.012 70)");
    onX(0, DOOR_B, GY, 5, 6, "oklch(0.84 0.012 70)");
    onX(0, 0, GY, WH - 8, WH - 7, "oklch(0.99 0.03 95)");
    onX(0, DOOR_A - 0.06, DOOR_A + 0.02, 0, 86, frame);
    onX(0, DOOR_B - 0.02, DOOR_B + 0.06, 0, 86, frame);
    onX(0, DOOR_A - 0.06, DOOR_B + 0.06, 84, 87, frame);
    ([[0.45, 2.85]] as const).forEach(([a, b]) => {
      onX(0, a, b, 14, 108, frame);
      onX(0, a + 0.06, b - 0.06, 16, 106, "var(--win-sky)");
      (
        [
          [0.55, 0.95, 62],
          [0.98, 1.3, 84],
          [1.33, 1.62, 54],
          [1.66, 2.05, 74],
          [2.08, 2.4, 92],
          [2.43, 2.78, 60],
        ] as const
      ).forEach(([u, v, h]) => {
        onX(0.001, u, v, 16, h, "var(--win-bld)");
        for (let z = 24; z < h - 6; z += 9) onX(0.002, u + 0.06, u + 0.12, z, z + 3, "var(--win-lit)");
      });
      [1.25, 2.05].forEach((m) => onX(0.003, m - 0.025, m + 0.025, 16, 106, frame));
      onX(0.003, a, b, 60, 62, frame);
      onX(0.004, a + 0.06, b - 0.06, 88, 106, "oklch(0.95 0.012 80 / 0.92)");
      for (let z = 90; z < 106; z += 3.2) onX(0.005, a + 0.06, b - 0.06, z, z + 0.5, "oklch(0.86 0.012 80)");
      onX(0.005, a + 0.06, b - 0.06, 87, 88.4, "oklch(0.75 0.01 250)");
      B(0, a - 0.04, 0.12, b + 0.04, 1.5, 13, M.quartz);
    });
    onX(0.002, 8.32, 9.12, 44, 88, "oklch(0.3 0.015 60)");
    onX(0.003, 8.36, 9.08, 46, 86, "oklch(0.97 0.005 80)");
    onX(0.004, 8.46, 8.98, 52, 80, "oklch(0.9 0.02 70)");
    onX(0.005, 8.5, 8.74, 56, 70, "oklch(0.72 0.04 60)");
    onX(0.005, 8.7, 8.94, 62, 76, "oklch(0.55 0.03 160)");
    onX(0.006, 8.56, 8.9, 54, 55, "oklch(0.4 0.02 262)");
    onX(0.003, 9.17, 9.24, 38, 43, "oklch(0.99 0.003 80)");
    onX(-0.155, DOOR_A + 0.08, DOOR_B - 0.08, 2, 82, "oklch(0.88 0.03 230 / 0.6)");
    onX(-0.15, DOOR_A + 0.14, DOOR_A + 0.18, 34, 50, ok(M.metal, -0.1));
    onX(0, 10.6, 10.94, 48, 72, ok(M.red));
    onX(0, 10.73, 10.81, 57, 68, "#fff");
    onX(0, 10.73, 10.81, 51.5, 54.5, "#fff");
  });
  // tường phải (y = 0): bảng lượt tin, ô logo, cửa sổ, màn hình lịch
  obj(-99, () => {
    B(0, -0.16, GX, 0, WH, 0, M.wall, { left: wallFace, right: wallSide, top: wallTop });
    onY(0, 0, GX, 0, 5, "oklch(0.9 0.01 80)");
    onY(0, 0, GX, 5, 6, "oklch(0.84 0.012 70)");
    onY(0, 0, GX, WH - 8, WH - 7, "oklch(0.99 0.03 95)");
    onY(0.002, 9.0, 9.8, 84, 110, ok(M.lime));
  });
  obj(
    -98,
    () => {
      B(BOARD.x0, 0, BOARD.x1, 0.06, BOARD.z1 - BOARD.z0, BOARD.z0, M.dark);
    },
    "board",
  );
  obj(-96.5, () => {
    onY(0.004, 10.32, 10.98, 86, 106, "oklch(0.3 0.02 262)");
    onY(0.006, 10.36, 10.94, 87.5, 104.5, "oklch(0.99 0.003 250)");
  });
  obj(
    -97,
    () => {
      B(11.4, 0, 13.6, 0.06, 56, 46, M.dark);
      onY(0.061, 11.48, 13.52, 95, 100, "oklch(0.75 0.02 250)");
    },
    "booking",
  );

  // tủ điện thoại Zalo (sát tường trái)
  obj(
    0.45 + 5.6,
    () => {
      shadow(0.08, 3.0, 0.72, 8.2);
      B(0.08, 3.0, 0.72, 8.2, 30, 0, M.porc);
      SLOT_Y.slice(0, 3).forEach((y, i) =>
        onX(0.721, (y + SLOT_Y[i + 1]) / 2 - 0.02, (y + SLOT_Y[i + 1]) / 2 + 0.02, 2, 28, "oklch(0.86 0.008 80)"),
      );
      onX(0.721, 3.05, 8.15, 14.5, 15.5, "oklch(0.86 0.008 80)");
      SLOT_Y.forEach((y) => {
        onX(0.721, y - 0.08, y + 0.08, 20, 22, ok(M.metal, -0.08));
        onX(0.721, y - 0.08, y + 0.08, 6, 8, ok(M.metal, -0.08));
        B(0.22, y - 0.3, 0.6, y + 0.3, 1.5, 30, M.dark);
      });
    },
    "phones",
  );
  // băng chuyền chạy từ cửa vào + khung cổng
  obj(
    1.9 + 9.95,
    () => {
      shadow(0.05, 9.65, 3.6, 10.2);
      B(0.05, 9.65, 3.6, 10.2, 9, 0, M.metal);
      Q(
        [
          [0.05, 9.73, 9.2],
          [3.6, 9.73, 9.2],
          [3.6, 10.12, 9.2],
          [0.05, 10.12, 9.2],
        ],
        "oklch(0.42 0.015 260)",
      );
      B(1.75, 9.4, 1.88, 9.53, 48, 0, M.steel);
      B(1.75, 10.32, 1.88, 10.45, 48, 0, M.steel);
      B(1.75, 9.4, 1.88, 10.45, 8, 48, M.steel);
    },
    "gate",
  );
  // bàn gửi lời chào: bàn dài 2 máy tính
  obj(
    3.3 + 1.55,
    () => {
      desk(2.0, 1.2, 4.6, 1.9, 22);
      monitor(2.7, 1.25);
      monitor(3.9, 1.25);
      B(4.25, 1.35, 4.45, 1.55, 5, 24.5, M.porc);
    },
    "greet",
  );
  [2.7, 3.9].forEach((cx) => obj(cx + 2.55, () => chair(cx, 2.5), "greet"));
  // bàn kết bạn: thiệp hai người
  obj(
    3.1 + 5.0,
    () => {
      desk(2.4, 4.7, 3.8, 5.3);
      (
        [
          [2.55, 4.82],
          [2.9, 4.88],
          [3.25, 4.8],
        ] as const
      ).forEach(([x, y]) => {
        B(x, y, x + 0.26, y + 0.34, 0.8, 22.5, M.porc);
        dot(x + 0.1, y + 0.15, 24.2, 2, ok(M.peach, -0.1));
        dot(x + 0.17, y + 0.2, 24.2, 2, ok(M.sky, -0.12));
      });
      B(3.5, 4.95, 3.72, 5.2, 6, 22.5, M.felt);
    },
    "friend",
  );
  obj(3.1 + 5.75, () => chair(3.1, 5.65), "friend");
  // cụm 4 bàn tư vấn (đèn bàn ở bàn đầu)
  (
    [
      [6.4, 1.1],
      [8.6, 1.1],
      [6.4, 3.1],
      [8.6, 3.1],
    ] as const
  ).forEach(([x, y], i) => {
    const cx = x + 0.85;
    obj(
      cx + y + 0.4,
      () => {
        desk(x, y, x + 1.7, y + 0.8);
        B(x, y - 0.06, x + 1.7, y, 14, 22.5, M.felt);
        monitor(cx, y + 0.12);
        if (i === 0) {
          B(x + 0.12, y + 0.12, x + 0.3, y + 0.3, 1, 22.5, M.dark);
          B(x + 0.19, y + 0.19, x + 0.23, y + 0.23, 14, 23.5, M.metal);
          B(x + 0.08, y + 0.1, x + 0.36, y + 0.34, 5, 36, M.shade);
        }
        B(x + 1.2, y + 0.52, x + 1.3, y + 0.6, 0.6, 22.5, M.dark);
        if (i === 1 || i === 2) B(x + 0.22, y + 0.5, x + 0.36, y + 0.64, 4.5, 22.5, i === 1 ? M.peach : M.porc);
        if (i === 3) {
          B(x + 1.4, y + 0.2, x + 1.6, y + 0.4, 4, 22.5, M.pot);
          dot(x + 1.5, y + 0.3, 32, 5, ok(M.leaf));
        }
      },
      "consult",
    );
    obj(cx + y + 1.35, () => chair(cx, y + 1.15), "consult");
  });
  // quầy đặt lịch: khu duy nhất dùng màu chanh (mặt quầy)
  obj(
    12.5 + 2.6,
    () => {
      shadow(11.3, 2.2, 13.7, 3.0);
      B(11.3, 2.2, 13.7, 3.0, 28, 0, M.porc);
      onY(3.0, 11.3, 13.7, 4, 7, "oklch(0.86 0.01 80)");
      B(11.25, 2.15, 13.75, 3.05, 3, 28, M.quartz);
      onY(3.051, 11.25, 13.75, 22, 23.2, ok(M.lime));
      B(12.0, 2.35, 12.34, 2.55, 1, 31, M.dark);
      B(12.14, 2.42, 12.2, 2.48, 6, 32, M.metal);
      B(11.85, 2.45, 12.5, 2.51, 12, 37, M.dark);
      onY(2.511, 11.9, 12.45, 38.5, 47.5, "oklch(0.97 0.01 250)");
      B(12.9, 2.5, 13.05, 2.65, 4, 31, M.red);
      B(12.86, 2.46, 13.09, 2.69, 1.2, 35, M.dark);
      B(13.25, 2.35, 13.5, 2.6, 5, 31, M.pot);
      dot(13.37, 2.47, 42, 6, ok(M.leaf));
      dot(13.41, 2.42, 47, 4.5, ok(M.leaf, 0.08));
    },
    "booking",
  );
  // góc gọi điện: bàn nhân viên, điện thoại bàn, đèn bàn
  obj(
    12.4 + 8.25,
    () => {
      shadow(11.5, 7.9, 13.3, 8.6);
      B(11.5, 7.9, 13.3, 8.6, 22, 0, M.porc);
      B(11.46, 7.86, 13.34, 8.64, 2.5, 22, M.wood);
      B(11.75, 8.02, 12.2, 8.32, 3, 24.5, M.dark);
      B(11.78, 8.05, 11.88, 8.3, 2, 27.5, M.dark);
      B(12.08, 8.05, 12.18, 8.3, 2, 27.5, M.dark);
      B(12.5, 7.98, 13.15, 8.05, 13, 27, M.dark);
      onY(8.051, 12.55, 13.1, 28.5, 38.5, "oklch(0.97 0.01 250)");
      B(12.72, 8.0, 12.92, 8.12, 3, 24.5, M.metal);
      B(13.1, 8.25, 13.26, 8.41, 1, 24.5, M.porc);
      B(13.16, 8.31, 13.2, 8.35, 13, 25.5, M.dark);
      B(13.08, 8.23, 13.28, 8.43, 5, 37, M.shade);
      B(11.58, 8.37, 11.85, 8.55, 3, 24.5, M.porc);
    },
    "call",
  );
  obj(
    12.4 + 9.15,
    () => {
      const cx = 12.4,
        cy = 9.1;
      B(cx - 0.24, cy - 0.03, cx + 0.24, cy + 0.03, 1.2, 0, M.dark);
      B(cx - 0.03, cy - 0.24, cx + 0.03, cy + 0.24, 1.2, 0, M.dark);
      B(cx - 0.03, cy - 0.03, cx + 0.03, cy + 0.03, 9, 1.2, M.metal);
      B(cx - 0.27, cy - 0.24, cx + 0.27, cy + 0.2, 3.5, 10, [0.55, 0.06, 45]);
      const b = iso(cx, cy - 0.02, 13.5);
      cur.items.push({ d: `M${b[0] - 9} ${b[1]}c0-14 2-22 9-22s9 8 9 22Z`, f: "oklch(0.55 0.09 200)" });
      dot(cx, cy - 0.02, 42, 7.2, "oklch(0.78 0.06 55)");
      cur.items.push({ d: `M${b[0] - 7.4} ${b[1] - 28}a7.4 7.4 0 0 1 14.8 0c0 2-1.5 3-1.5 3h-11.8s-1.5-1-1.5-3Z`, f: "oklch(0.3 0.03 50)" });
      B(cx - 0.25, cy + 0.14, cx + 0.25, cy + 0.23, 14, 13.5, [0.55, 0.06, 45]);
    },
    "call",
  );
  // phòng nghỉ: sofa, đèn cây, bàn nước, cây lớn
  obj(
    6.3 + 9.1,
    () => {
      shadow(5.9, 7.9, 6.65, 10.3);
      B(5.9, 7.9, 6.65, 10.3, 7, 1, M.sofa);
      B(5.9, 7.9, 6.13, 10.3, 14, 8, M.sofa);
      B(5.9, 7.9, 6.65, 8.1, 7, 8, M.sofa);
      B(6.13, 8.1, 6.62, 10.1, 3, 8, M.sofa, { top: ok(M.sofa, 0.12) });
      B(6.15, 8.35, 6.27, 8.85, 7, 11, M.felt);
      B(5.9, 10.1, 6.65, 10.3, 7, 8, M.sofa);
    },
    "rest",
  );
  obj(
    6.1 + 7.55,
    () => {
      dot(6.1, 7.55, 0, 6, "oklch(0.2 0.016 262 / 0.1)");
      B(6.03, 7.48, 6.17, 7.62, 1, 0, M.dark);
      B(6.08, 7.53, 6.12, 7.57, 44, 1, M.metal);
      B(5.94, 7.39, 6.26, 7.71, 10, 42, M.shade);
    },
    "rest",
  );
  obj(
    8.0 + 9.12,
    () => {
      shadow(7.65, 8.85, 8.35, 9.4);
      (
        [
          [7.7, 8.9],
          [8.25, 8.9],
          [7.7, 9.3],
          [8.25, 9.3],
        ] as const
      ).forEach(([a, b]) => B(a, b, a + 0.06, b + 0.06, 9, 0, [0.55, 0.04, 60]));
      B(7.65, 8.85, 8.35, 9.4, 2, 9, M.wood);
      B(7.8, 8.98, 7.92, 9.1, 4, 11, M.porc);
      B(8.05, 9.12, 8.3, 9.3, 1.2, 11, M.peach);
    },
    "rest",
  );
  obj(6.0 + 10.65, () => plant(6.0, 10.65, 1.25), "rest");
  obj(
    9.85 + 7.98,
    () => {
      shadow(9.55, 7.7, 10.15, 8.25);
      B(9.55, 7.7, 10.15, 8.25, 22, 0, M.wood);
      onY(8.251, 9.6, 10.1, 3, 19, ok(M.wood, -0.05));
      onX(10.151, 7.75, 8.2, 3, 19, ok(M.wood, -0.1));
      B(9.52, 7.67, 10.18, 8.28, 1.6, 22, M.porc);
      B(9.65, 7.75, 9.92, 8.0, 13, 23.6, M.dark);
      B(9.7, 7.98, 9.87, 8.04, 3, 27, M.metal);
      B(9.97, 7.85, 10.07, 7.95, 3.4, 23.6, M.porc);
      B(9.97, 8.05, 10.07, 8.15, 3.4, 23.6, M.peach);
    },
    "rest",
  );
  obj(0.45 + 10.85, () => {
    dot(0.45, 10.85, 0, 7, "oklch(0.2 0.016 262 / 0.1)");
    B(0.38, 10.78, 0.52, 10.92, 1.5, 0, M.dark);
    B(0.43, 10.83, 0.47, 10.87, 58, 1.5, [0.55, 0.04, 60]);
    dot(0.38, 10.85, 54, 2, ok([0.55, 0.04, 60]));
    dot(0.52, 10.85, 54, 2, ok([0.55, 0.04, 60]));
  });
  (
    [
      [0.5, 0.5],
      [10.85, 0.45],
      [13.5, 0.5],
      [13.55, 10.6],
      [4.9, 10.6],
    ] as const
  ).forEach(([x, y]) => obj(x + y, () => plant(x, y)));

  // đèn thả dạng thanh dài phía trên bàn
  (
    [
      [6.35, 10.35, 1.55],
      [6.35, 10.35, 3.55],
    ] as const
  ).forEach(([a, b, y]) =>
    obj(100 + y * 0.01, () => {
      [a + 0.3, b - 0.3].forEach((x) => B(x, y - 0.01, x + 0.012, y + 0.01, 116 - 82, 82, M.metal));
      B(a, y - 0.07, b, y + 0.07, 3.2, 79, M.dark);
      onY(y + 0.071, a + 0.05, b - 0.05, 79, 79.8, "oklch(0.98 0.03 95)");
    }),
  );
  // tủ thấp có sách giữa bàn chào và khu tư vấn
  obj(5.42 + 0.3, () => {
    shadow(4.85, 0.06, 6.0, 0.52);
    B(4.85, 0.06, 6.0, 0.52, 22, 0, M.wood, { left: "oklch(0.76 0.04 70)", right: "oklch(0.7 0.04 70)" });
    [5.23, 5.62].forEach((x) => onY(0.521, x - 0.01, x + 0.01, 2, 21, "oklch(0.62 0.04 65)"));
    onY(0.521, 4.9, 5.95, 1, 2, "oklch(0.3 0.02 262)");
    B(4.83, 0.04, 6.02, 0.54, 1.2, 22, M.quartz);
    (
      [
        [4.95, 7, [0.45, 0.05, 250]],
        [5.03, 8.5, [0.75, 0.02, 80]],
        [5.12, 6.5, [0.55, 0.06, 30]],
        [5.19, 8, [0.4, 0.02, 262]],
        [5.27, 7.5, [0.8, 0.03, 90]],
      ] as const
    ).forEach(([x, h, c]) => B(x, 0.14, x + 0.07, 0.42, h, 23.2, c));
    B(5.4, 0.2, 5.62, 0.42, 1.2, 23.2, [0.55, 0.06, 30]);
    B(5.42, 0.22, 5.6, 0.4, 1, 24.4, [0.9, 0.01, 80]);
    B(5.72, 0.16, 5.92, 0.36, 7, 23.2, M.pot);
    (
      [
        [5.78, 0.24, 33, 5, -0.04],
        [5.86, 0.22, 35, 4.5, 0.02],
        [5.82, 0.3, 38, 4, 0.07],
      ] as const
    ).forEach(([x, y, z, r, l]) => dot(x, y, z, r, ok(M.leaf, l)));
  });
  // vách kính khu tư vấn, chừa lối đi ở x = 8.35
  (
    [
      [6.1, 7.85],
      [8.85, 10.6],
    ] as const
  ).forEach(([a, b]) =>
    obj(
      (a + b) / 2 + 5.15,
      () => {
        B(a, 5.06, b, 5.14, 1.5, 0, M.metal);
        Q(
          [
            [a, 5.1, 1.5],
            [b, 5.1, 1.5],
            [b, 5.1, 30],
            [a, 5.1, 30],
          ],
          "oklch(0.86 0.06 210 / 0.22)",
        );
        Q(
          [
            [a + 0.1, 5.101, 22],
            [a + 0.5, 5.101, 30],
            [a + 0.75, 5.101, 30],
            [a + 0.1, 5.101, 16],
          ],
          "oklch(1 0 0 / 0.35)",
        );
        B(a, 5.07, b, 5.13, 1.6, 30, M.metal);
        [a, b - 0.06].forEach((x) => B(x, 5.07, x + 0.06, 5.13, 30, 0, M.metal));
      },
      "consult",
    ),
  );
  // lõi AI Remi: đế sứ trắng, trụ kính xanh nhạt, dải sáng cyan
  obj(
    10.4 + 6.2,
    () => {
      shadow(10.05, 5.85, 10.75, 6.55);
      B(10.05, 5.85, 10.75, 6.55, 6, 0, M.porc);
      onX(10.751, 5.9, 6.5, 2.5, 3.6, ok(M.ai));
      onY(6.551, 10.1, 10.7, 2.5, 3.6, ok(M.ai));
      B(10.2, 6.0, 10.6, 6.4, 40, 6, [0.42, 0.02, 240]);
      onX(10.601, 6.14, 6.18, 9, 44, ok(M.ai, -0.12));
      onY(6.401, 10.34, 10.38, 9, 44, ok(M.ai, -0.12));
      B(10.12, 5.92, 10.68, 6.48, 4, 46, M.porc);
      B(10.32, 6.12, 10.48, 6.28, 1.2, 50, M.ai);
    },
    "core",
  );
  objs.sort((a, b) => a.key - b.key);
  const faces: Face[] = [];
  objs.forEach((o) => o.items.forEach((it) => faces.push({ ...it, st: o.st })));
  const rect = (a: number, b: number, c: number, d: number) => P([iso(a, b), iso(c, b), iso(c, d), iso(a, d)]);
  let planks = "";
  for (let j = 0.36, r = 0; j < GY; j += 0.36, r++) {
    const a = iso(0, j),
      b = iso(GX, j);
    planks += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    for (let x = (r % 3) * 0.7 + 0.4; x < GX; x += 2.1) {
      const c = iso(x, j - 0.36),
        d = iso(x, j);
      planks += `M${c[0].toFixed(1)} ${c[1].toFixed(1)}L${d[0].toFixed(1)} ${d[1].toFixed(1)}`;
    }
  }
  const inset = (r: readonly [number, number, number, number], m: number) => rect(r[0] + m, r[1] + m, r[2] - m, r[3] - m);
  let carpet = "";
  for (let v = FOOT.consult[1] + 0.5; v < FOOT.consult[3]; v += 0.5) {
    const a = iso(FOOT.consult[0], v),
      b = iso(FOOT.consult[2], v);
    carpet += `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
  }
  const L0 = iso(0, GY),
    F0 = iso(GX, GY),
    R0 = iso(GX, 0);
  const rug = iso(8.0, 9.1),
    rugRx = (1.3 * TW) / Math.SQRT2,
    rugRy = (1.3 * TH) / Math.SQRT2;
  const walkTex = (() => {
    let d = "";
    for (let x = 0.9; x < 13.8; x += 0.6) {
      const a = iso(x, LANE - 0.4),
        b = iso(x, LANE + 0.4);
      d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    return d;
  })();
  const floor = {
    slabL: P([L0, F0, [F0[0], F0[1] + 14], [L0[0], L0[1] + 14]]),
    slabR: P([R0, F0, [F0[0], F0[1] + 14], [R0[0], R0[1] + 14]]),
    shadows: shadows.join(""),
    base: rect(0, 0, GX, GY),
    planks,
    rugIn: (["gate", "consult", "call"] as const).map((id) => inset(FOOT[id], 0.16)).join(""),
    carpet,
    edge: "M" + [iso(0, GY), iso(GX, GY), iso(GX, 0)].map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L"),
    gate: rect(...FOOT.gate),
    consult: rect(...FOOT.consult),
    call: rect(...FOOT.call),
    rug: `M${rug[0] - rugRx} ${rug[1]}a${rugRx} ${rugRy} 0 1 0 ${2 * rugRx} 0a${rugRx} ${rugRy} 0 1 0 ${-2 * rugRx} 0Z`,
    mat: rect(-0.9, DOOR_A + 0.05, -0.05, DOOR_B - 0.05),
    light: P([iso(0, 0.45), iso(0, 2.85), iso(3.4, 4.2), iso(3.4, 1.8)]),
    ao: P([iso(0, 0), iso(GX, 0), iso(GX, 0.28), iso(0.28, 0.28), iso(0.28, GY), iso(0, GY)]),
    walkTex,
    walk: (
      [
        [0.5, LANE - 0.42, 13.85, LANE + 0.42],
        [0.5, LANE, 1.3, 9.55],
        [4.9, 2.95, 5.7, LANE],
        [7.95, 2.0, 8.75, LANE],
        [12.0, 5.25, 12.8, 7.45],
      ] as const
    )
      .map(([a, b, c, d]) => rect(a, b, c, d))
      .join(""),
  };
  // Chữ trên tường phải: nghiêng theo mặt tường.
  const wallT = (x: number, z: number) => {
    const p = iso(x, 0.065, z);
    return `matrix(1 0.5 0 1 ${p[0].toFixed(1)} ${p[1].toFixed(1)})`;
  };
  return { faces, floor, boardT: wallT(BOARD.x0, BOARD.z1 - 2), logoT: wallT(9.0, 110), clockT: wallT(10.65, 96.4), wordT: wallT(9.0, 76) };
}

export type StaticScene = ReturnType<typeof buildStaticScene>;

/** Cảnh tĩnh dựng một lần cho cả ứng dụng. */
export const SCENE: StaticScene = buildStaticScene();

/** Lớp phủ tối của cả phòng lúc ngoài giờ. */
export const NIGHT_SHAPE = (() => {
  const d = (p: Pt, dz = 0): Pt => [p[0], p[1] + dz];
  return P([d(iso(-0.16, GY), 14), d(iso(GX, GY), 14), d(iso(GX, -0.16), 14), iso(GX, -0.16, 118), iso(-0.16, -0.16, 118), iso(-0.16, GY, 118)]);
})();
