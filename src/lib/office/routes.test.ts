import { describe, expect, it } from "vitest";
import { GX, GY, type Pt } from "./iso";
import { MAX_ON_STAGE } from "./scene";
import { DOOR, REST_SPOTS, STATION_SPOTS, WAIT_SPOTS, routeTo, segmentClear, stationSpot, type Place, type StationId } from "./routes";

const stations = Object.keys(STATION_SPOTS) as StationId[];

/** Mọi chỗ robot có thể đứng: tối đa 8 robot cùng một quầy (xếp lệch khi hết chỗ), cửa, phòng nghỉ, chỗ chờ. */
const places: { place: Place; spot: Pt }[] = [
  ...stations.flatMap((s) => Array.from({ length: MAX_ON_STAGE }, (_, i) => ({ place: s as Place, spot: stationSpot(s, i) }))),
  { place: "door", spot: DOOR },
  ...REST_SPOTS.map((spot) => ({ place: "rest" as Place, spot })),
  ...WAIT_SPOTS.map((spot) => ({ place: "wait" as Place, spot })),
];

describe("chỗ đứng", () => {
  it("không nằm trên bàn/quầy/tủ", () => {
    for (const { place, spot } of places) expect(segmentClear(spot, spot), `${place} ${spot.join(",")}`).toBe(true);
  });

  it("nằm trên sàn (trừ cửa ra vào)", () => {
    for (const { place, spot } of places) {
      if (place === "door") continue;
      expect(spot[0], `${place} ${spot.join(",")}`).toBeGreaterThan(0);
      expect(spot[0]).toBeLessThan(GX);
      expect(spot[1]).toBeGreaterThan(0);
      expect(spot[1]).toBeLessThan(GY);
    }
  });
});

describe("routeTo", () => {
  it("robot không đi xuyên bàn, chỉ đi dọc/ngang, và tới đúng chỗ", () => {
    for (const a of places) {
      for (const b of places) {
        if (a.spot[0] === b.spot[0] && a.spot[1] === b.spot[1]) continue;
        const path = routeTo(a.place, a.spot, b.place, b.spot);
        const label = `${a.place}(${a.spot.join(",")}) → ${b.place}(${b.spot.join(",")})`;
        expect(path.at(-1), label).toEqual(b.spot);
        let prev = a.spot;
        for (const p of path) {
          const straight = Math.abs(p[0] - prev[0]) < 0.01 || Math.abs(p[1] - prev[1]) < 0.01;
          expect(straight, `${label}: chặng chéo ${prev.join(",")} → ${p.join(",")}`).toBe(true);
          expect(segmentClear(prev, p), `${label}: vướng vật cản ở ${prev.join(",")} → ${p.join(",")}`).toBe(true);
          prev = p;
        }
      }
    }
  });

  it("cùng quầy, thẳng hàng, không vướng bàn → đi thẳng một chặng", () => {
    expect(routeTo("greet", [2.7, 2.75], "greet", [3.9, 2.75])).toEqual([[3.9, 2.75]]);
  });

  it("đổi chỗ giữa hai dãy bàn tư vấn thì vòng qua lối giữa, không đi thẳng xuyên bàn", () => {
    const path = routeTo("consult", [7.25, 4.45], "consult", [7.25, 2.45]);
    expect(path.length).toBeGreaterThan(1);
    expect(path).toContainEqual([8.35, 4.45]);
  });

  it("từ cửa vào Cổng nhận số theo lối dọc x = 0.9 rồi hành lang", () => {
    expect(routeTo("door", DOOR, "gate", [2.7, 8.7])).toEqual([
      [0.9, 9.9],
      [0.9, 6.9],
      [2.7, 6.9],
      [2.7, 8.7],
    ]);
  });

  it("bỏ đoạn ra hành lang rồi quay lại cùng lối", () => {
    // Bàn tư vấn trước → sau: đi thẳng xuống lối x = 8.35, không ra tới hành lang y = 6.9.
    const path = routeTo("consult", [7.25, 2.45], "consult", [9.45, 4.45]);
    expect(path).not.toContainEqual([8.35, 6.9]);
  });
});
