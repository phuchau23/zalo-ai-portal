import { describe, expect, it } from "vitest";
import {
  aiCalls,
  aiCostView,
  formatSeriesValue,
  monthlyCostSeries,
  noRateNote,
  revenuePerCostDong,
  sumVnd,
  costChartTop,
  costColumns,
  costFootnote,
  costOf,
  costPeriodRange,
  costRowChannel,
  costRowName,
  costShareRows,
  dailyCostSeries,
  formatRate,
  formatUsdCost,
  formatVndCost,
  personalCostTotal,
  unitCost,
  unitCosts,
  type NickCost,
  type NickCostReport,
} from "./ai-cost";

function nick(patch: Partial<NickCost> = {}): NickCost {
  return {
    connectionId: "n-1",
    name: "Remi Hau",
    channel: "zalopersonal",
    costUsd: 0.0111306,
    costVnd: 288.14,
    chatCalls: 8,
    embedCalls: 3,
    inputTokens: 12000,
    outputTokens: 900,
    contactsReached: 2,
    contactsReplied: 2,
    appointments: 0,
    days: [],
    ...patch,
  };
}

function report(patch: Partial<NickCostReport> = {}): NickCostReport {
  return {
    from: "2026-11-01",
    to: "2026-11-15",
    rateSource: "vietcombank",
    cardFeePercent: 0,
    averageRate: 25887.4,
    approximatedDays: [],
    nicks: [nick()],
    other: nick({ connectionId: null, name: null, channel: null, costUsd: 0, costVnd: 0, chatCalls: 0, embedCalls: 0 }),
    totalUsd: 0.0111306,
    totalVnd: 288.14,
    ...patch,
  };
}

describe("periods (Vietnam time)", () => {
  // 2026-11-15 23:30 giờ VN = 16:30 UTC.
  const now = new Date("2026-11-15T16:30:00Z").getTime();
  it("this month, last month, last 30 days", () => {
    expect(costPeriodRange("month", now)).toEqual({ from: "2026-11-01", to: "2026-11-15" });
    expect(costPeriodRange("lastMonth", now)).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(costPeriodRange("30d", now)).toEqual({ from: "2026-10-17", to: "2026-11-15" });
  });

  it("uses the Vietnam date, not UTC, right after midnight", () => {
    // 00:30 ngày 1/12 giờ VN = 17:30 UTC ngày 30/11.
    expect(costPeriodRange("month", new Date("2026-11-30T17:30:00Z").getTime())).toEqual({ from: "2026-12-01", to: "2026-12-01" });
  });
});

describe("money formatting", () => {
  it("VND rounds only for display, never shows 0 đ for money actually spent", () => {
    expect(formatVndCost(288.14)).toBe("288 đ");
    expect(formatVndCost(1891.6)).toBe("1.892 đ");
    expect(formatVndCost(1234567.4)).toBe("1.234.567 đ");
    expect(formatVndCost(0.3, 0.00001)).toBe("< 1 đ");
    expect(formatVndCost(0.3)).toBe("< 1 đ");
    expect(formatVndCost(0, 0)).toBe("0 đ");
    expect(formatVndCost(Number.NaN)).toBe("0 đ");
  });

  it("USD with enough decimals to be exact", () => {
    expect(formatUsdCost(0.0111306)).toBe("0,0111 USD");
    expect(formatUsdCost(0.00004321)).toBe("0,000043 USD");
    expect(formatUsdCost(1.256)).toBe("1,26 USD");
    expect(formatUsdCost(0)).toBe("0 USD");
    expect(formatUsdCost(0.0000001)).toBe("< 0,000001 USD");
  });

  it("rate", () => {
    expect(formatRate(25887.4)).toBe("25.887 đ/USD");
  });
});

describe("unit costs", () => {
  it("divides unrounded VND; zero count → dash", () => {
    expect(unitCost(288.14, 2)).toBeCloseTo(144.07);
    expect(unitCost(288.14, 0)).toBeNull();
    expect(unitCosts(nick()).map((r) => [r.label, r.value, r.countLabel])).toEqual([
      ["đ / người đã nhắn", "144 đ", "2 người"],
      ["đ / khách trả lời", "144 đ", "2 khách"],
      ["đ / lịch hẹn", "—", "0 lịch hẹn"],
    ]);
  });

  it("a tiny cost split over many people is still never 0 đ", () => {
    expect(unitCosts(nick({ costVnd: 3, costUsd: 0.0001, contactsReached: 10 }))[0].value).toBe("< 1 đ");
  });
});

describe("daily series", () => {
  it("fills every day of the period and keeps that day's rate", () => {
    const series = dailyCostSeries({ from: "2026-11-01", to: "2026-11-04" }, [
      { date: "2026-11-02", costUsd: 0.002, usdVnd: 25880, costVnd: 51.76, rateApproximated: false },
      { date: "2026-11-04", costUsd: 0.001, usdVnd: 25890, costVnd: 25.89, rateApproximated: true },
    ]);
    expect(series.map((p) => [p.date, p.costVnd, p.usdVnd])).toEqual([
      ["2026-11-01", 0, null],
      ["2026-11-02", 51.76, 25880],
      ["2026-11-03", 0, null],
      ["2026-11-04", 25.89, 25890],
    ]);
    const cols = costColumns(series);
    expect(cols[1]).toEqual({ key: "2026-11-02", label: "02/11", longLabel: "Thứ hai, 02/11", value: 51.76, note: "0,002 USD · 25.880 đ/USD" });
    expect(cols[3].note).toContain("tỷ giá ngày gần nhất");
    expect(cols[0].note).toBe("Không có chi phí");
  });

  it("chart top is a round number; empty period → 1", () => {
    expect(costChartTop([0, 51.76, 25.89])).toBe(60);
    expect(costChartTop([0, 0])).toBe(1);
    expect(costChartTop([])).toBe(1);
  });
});

describe("report helpers", () => {
  it("honest footnote", () => {
    expect(costFootnote(report())).toBe("Quy đổi theo giá bán USD của Vietcombank từng ngày (TB 25.887 đ/USD)");
    expect(costFootnote(report({ cardFeePercent: 2.5, approximatedDays: ["2026-11-02", "2026-11-03"] }))).toBe(
      "Quy đổi theo giá bán USD của Vietcombank từng ngày (TB 25.887 đ/USD) · cộng phí thẻ 2,5% · 2 ngày dùng tỷ giá ngày gần nhất",
    );
    expect(costFootnote(report({ averageRate: null }))).toBe("Quy đổi theo giá bán USD của Vietcombank từng ngày");
  });

  it("finds a nick, sums personal nicks only", () => {
    const r = report({ nicks: [nick(), nick({ connectionId: "oa", channel: "zalo", name: "OA", costVnd: 1000, costUsd: 0.04 }), nick({ connectionId: "n-2", costVnd: 11.86, costUsd: 0.00046 })] });
    expect(costOf(r, "n-2")?.costVnd).toBe(11.86);
    expect(costOf(r, "missing")).toBeNull();
    const total = personalCostTotal(r);
    expect(total.vnd).toBeCloseTo(300);
    expect(total.usd).toBeCloseTo(0.0115906);
  });

  it("row labels and shares, 'other' row only when it cost something", () => {
    const other = nick({ connectionId: null, name: null, channel: null, costVnd: 100, costUsd: 0.004 });
    const r = report({ nicks: [nick({ costVnd: 300 })], other, totalVnd: 400 });
    const rows = costShareRows(r);
    expect(rows.map((x) => [costRowName(x.row), costRowChannel(x.row), x.share])).toEqual([
      ["Remi Hau", "Zalo cá nhân", 75],
      ["Không thuộc nick nào", "Không thuộc nick nào", 25],
    ]);
    expect(costShareRows(report())).toHaveLength(1);
    expect(costRowName(nick({ name: " ", channel: "zalo" }))).toBe("Zalo OA");
    expect(costRowChannel(nick({ channel: "zalo" }))).toBe("Zalo OA");
    expect(aiCalls(nick())).toBe(11);
  });
});

describe("exact VND elsewhere (no fixed rate)", () => {
  it("shows exact VND with USD secondary; no rate yet → USD only, never an invented VND", () => {
    expect(aiCostView(0.0111306, 288.14)).toEqual({ main: "288 đ", secondary: "0,0111 USD", hasVnd: true });
    expect(aiCostView(0.0111306, null)).toEqual({ main: "0,0111 USD", secondary: noRateNote, hasVnd: false });
    expect(aiCostView(0, null)).toEqual({ main: "0 USD", secondary: "0 USD", hasVnd: false });
    expect(aiCostView(0.00001, 0.26).main).toBe("< 1 đ");
  });

  it("sums unrounded VND; unknown if any row that cost money has no rate", () => {
    expect(sumVnd([{ usd: 0.01, vnd: 258.8 }, { usd: 0.02, vnd: 517.7 }])).toBeCloseTo(776.5);
    expect(sumVnd([{ usd: 0.01, vnd: 258.8 }, { usd: 0, vnd: null }])).toBeCloseTo(258.8);
    expect(sumVnd([{ usd: 0.01, vnd: 258.8 }, { usd: 0.02, vnd: null }])).toBeNull();
    expect(sumVnd([])).toBe(0);
  });

  it("revenue per đồng of AI uses VND on both sides", () => {
    expect(revenuePerCostDong(3_000_000, 1_500)).toBe(2000);
    expect(revenuePerCostDong(3_000_000, null)).toBeNull();
    expect(revenuePerCostDong(3_000_000, 0)).toBeNull();
    expect(revenuePerCostDong(0, 1_500)).toBeNull();
  });

  it("monthly series in VND when every costly month has a rate, else USD (one unit per axis)", () => {
    const vnd = monthlyCostSeries([
      { costUsd: 0, costVnd: null },
      { costUsd: 0.05, costVnd: 1294.4 },
      { costUsd: 0.08, costVnd: 2071 },
    ]);
    expect(vnd).toMatchObject({ unit: "vnd", values: [0, 1294.4, 2071], max: 2071 });
    expect(vnd.total).toBeCloseTo(3365.4);
    expect(vnd.totalUsd).toBeCloseTo(0.13);
    const usd = monthlyCostSeries([
      { costUsd: 0.05, costVnd: 1294.4 },
      { costUsd: 0.08, costVnd: null },
    ]);
    expect(usd).toMatchObject({ unit: "usd", values: [0.05, 0.08], max: 0.08 });
    expect(usd.total).toBeCloseTo(0.13);
    expect(formatSeriesValue(1294.4, "vnd")).toBe("1.294 đ");
    expect(formatSeriesValue(0.05, "usd")).toBe("0,05 USD");
  });
});
