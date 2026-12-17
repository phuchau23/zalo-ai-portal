/**
 * Chi phí AI theo nick, đổi ra VND (chủ dự án chốt 2026-11-15: chỉ tính tiền AI; USD → VND theo giá BÁN của Vietcombank từng ngày).
 * Logic thuần: khoảng ngày theo giờ VN, định dạng tiền (làm tròn CHỈ khi hiển thị — mọi phép cộng/chia dùng số chưa làm tròn từ BE),
 * chi phí trên mỗi người/khách/lịch hẹn, chuỗi ngày cho biểu đồ, dòng chú thích tỷ giá.
 * Nguồn: GET /channels/costs (chủ doanh nghiệp) và GET /admin/tenants/{id}/costs (super admin), cùng một dạng dữ liệu.
 */
import type { Schemas } from "@/lib/api/client";
import { channelLabel } from "@/lib/channels";
import { niceScale, presetRange, shiftDays, weekdayLong, type DateRange } from "@/lib/reports";

export type NickCostReport = Schemas["NickCostReportResponse"];
export type NickCost = Schemas["NickCostResponse"];
export type NickCostDay = Schemas["NickCostDayResponse"];

// ---------------------------------------------------------------------------------------------------------------------
// Khoảng ngày
// ---------------------------------------------------------------------------------------------------------------------

export type CostPeriod = "month" | "lastMonth" | "30d";

export const costPeriods: { value: CostPeriod; label: string }[] = [
  { value: "month", label: "Tháng này" },
  { value: "lastMonth", label: "Tháng trước" },
  { value: "30d", label: "30 ngày qua" },
];

/** Khoảng ngày (giờ Việt Nam, gồm cả hai đầu) gửi lên BE dạng `from`/`to` yyyy-MM-dd. */
export function costPeriodRange(period: CostPeriod, now: number = Date.now()): DateRange {
  return presetRange(period, now);
}

/** Nhãn ngắn của kỳ cho câu "AI tháng này: 288 đ". */
export function costPeriodShort(period: CostPeriod): string {
  return period === "month" ? "tháng này" : period === "lastMonth" ? "tháng trước" : "30 ngày qua";
}

// ---------------------------------------------------------------------------------------------------------------------
// Định dạng tiền
// ---------------------------------------------------------------------------------------------------------------------

const vndFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const usd4 = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 4 });
const usd6 = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6 });

/**
 * VND làm tròn tới đồng: "1.892 đ", "288 đ". Có tiêu tiền thật (USD > 0) mà làm tròn ra 0 → "< 1 đ" (không bao giờ ghi "0 đ"
 * cho khoản đã tốn). Không tốn gì → "0 đ".
 */
export function formatVndCost(vnd: number, usd?: number): string {
  const v = Number.isFinite(vnd) ? Math.max(0, vnd) : 0;
  const rounded = Math.round(v);
  if (rounded === 0 && (v > 0 || (usd ?? 0) > 0)) return "< 1 đ";
  return `${vndFormat.format(rounded)} đ`;
}

/** USD chính xác cho dòng phụ / chú thích: ≥ 1 → 2 số lẻ, ≥ 0,0001 → 4 số lẻ, nhỏ hơn → 6 số lẻ ("0,0111 USD"). */
export function formatUsdCost(usd: number): string {
  const v = Number.isFinite(usd) ? Math.max(0, usd) : 0;
  if (v === 0) return "0 USD";
  if (v < 0.000001) return "< 0,000001 USD";
  const f = v >= 1 ? usd2 : v >= 0.0001 ? usd4 : usd6;
  return `${f.format(v)} USD`;
}

/** Tỷ giá "25.887 đ/USD" (làm tròn tới đồng). */
export function formatRate(rate: number): string {
  return `${vndFormat.format(Math.round(rate))} đ/USD`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Chi phí trên mỗi người / khách / lịch hẹn
// ---------------------------------------------------------------------------------------------------------------------

/** VND trên mỗi đơn vị (chưa làm tròn); số đếm 0 → null (hiện "—"). */
export function unitCost(vnd: number, count: number): number | null {
  return count > 0 && Number.isFinite(vnd) ? vnd / count : null;
}

export type UnitCostRow = { key: "reached" | "replied" | "appointments"; label: string; count: number; countLabel: string; value: string };

/** Ba ô "đ / người đã nhắn", "đ / khách trả lời", "đ / lịch hẹn" của một nick. */
export function unitCosts(n: Pick<NickCost, "costVnd" | "costUsd" | "contactsReached" | "contactsReplied" | "appointments">): UnitCostRow[] {
  const row = (key: UnitCostRow["key"], label: string, count: number, unit: string): UnitCostRow => {
    const per = unitCost(n.costVnd, count);
    return { key, label, count, countLabel: `${count} ${unit}`, value: per === null ? "—" : formatVndCost(per, n.costUsd) };
  };
  return [
    row("reached", "đ / người đã nhắn", n.contactsReached, "người"),
    row("replied", "đ / khách trả lời", n.contactsReplied, "khách"),
    row("appointments", "đ / lịch hẹn", n.appointments, "lịch hẹn"),
  ];
}

// ---------------------------------------------------------------------------------------------------------------------
// Biểu đồ theo ngày
// ---------------------------------------------------------------------------------------------------------------------

export type CostDayPoint = { date: string; costVnd: number; costUsd: number; usdVnd: number | null; rateApproximated: boolean };

/** Đủ mọi ngày trong khoảng (BE chỉ trả ngày có chi phí): ngày không tốn → 0, không có tỷ giá. */
export function dailyCostSeries(range: DateRange, days: NickCostDay[]): CostDayPoint[] {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const out: CostDayPoint[] = [];
  // Chặn vòng lặp vô tận nếu khoảng sai (BE giới hạn 93 ngày).
  for (let day = range.from, i = 0; day <= range.to && i < 400; day = shiftDays(day, 1), i++) {
    const d = byDate.get(day);
    out.push(
      d
        ? { date: day, costVnd: d.costVnd, costUsd: d.costUsd, usdVnd: d.usdVnd, rateApproximated: d.rateApproximated }
        : { date: day, costVnd: 0, costUsd: 0, usdVnd: null, rateApproximated: false },
    );
  }
  return out;
}

export type CostColumn = { key: string; label: string; longLabel: string; value: number; note: string };

function dayParts(day: string): { dd: string; mm: string; weekday: string } {
  const [y, m, d] = day.split("-").map(Number);
  return { dd: String(d).padStart(2, "0"), mm: String(m).padStart(2, "0"), weekday: weekdayLong[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
}

/**
 * Dữ liệu cột cho biểu đồ cột theo ngày (`ColumnChart`): nhãn "05/11", nhãn dài "Thứ tư, 05/11", giá trị = VND (chưa làm tròn),
 * ghi chú = VND làm tròn + USD + tỷ giá ngày đó ("tỷ giá ngày gần nhất" khi không lấy được giá đúng ngày).
 */
export function costColumns(series: CostDayPoint[]): CostColumn[] {
  return series.map((p) => {
    const { dd, mm, weekday } = dayParts(p.date);
    const note =
      p.costUsd > 0 && p.usdVnd
        ? `${formatUsdCost(p.costUsd)} · ${formatRate(p.usdVnd)}${p.rateApproximated ? " (tỷ giá ngày gần nhất)" : ""}`
        : "Không có chi phí";
    return { key: p.date, label: `${dd}/${mm}`, longLabel: `${weekday}, ${dd}/${mm}`, value: p.costVnd, note };
  });
}

/** Đỉnh trục dọc "tròn" cho biểu đồ; cả kỳ không tốn gì → 1 (các cột nằm sát đáy). */
export function costChartTop(values: number[]): number {
  const max = Math.max(0, ...values.filter((v) => Number.isFinite(v)));
  return max > 0 ? niceScale(max).top : 1;
}

// ---------------------------------------------------------------------------------------------------------------------
// Chú thích, tổng, nhãn
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Câu chú thích trung thực: "Quy đổi theo giá bán USD của Vietcombank từng ngày (TB 25.887 đ/USD) · cộng phí thẻ 3% · 2 ngày dùng
 * tỷ giá ngày gần nhất". Kỳ không có chi phí (không có tỷ giá trung bình) → bỏ phần "TB".
 */
export function costFootnote(r: Pick<NickCostReport, "averageRate" | "cardFeePercent" | "approximatedDays" | "rateSource">): string {
  const source = r.rateSource === "vietcombank" ? "Vietcombank" : r.rateSource;
  const parts = [`Quy đổi theo giá bán USD của ${source} từng ngày${r.averageRate ? ` (TB ${formatRate(r.averageRate)})` : ""}`];
  if (r.cardFeePercent > 0) parts.push(`cộng phí thẻ ${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(r.cardFeePercent)}%`);
  if (r.approximatedDays.length > 0) parts.push(`${r.approximatedDays.length} ngày dùng tỷ giá ngày gần nhất`);
  return parts.join(" · ");
}

/** Chi phí của một nick trong báo cáo; nick không có trong danh sách → 0 (dựng số 0 thay vì ẩn). */
export function costOf(report: Pick<NickCostReport, "nicks"> | null | undefined, connectionId: string): NickCost | null {
  return report?.nicks.find((n) => n.connectionId === connectionId) ?? null;
}

/** Tổng chi phí các nick Zalo cá nhân (cộng trên số chưa làm tròn). */
export function personalCostTotal(report: Pick<NickCostReport, "nicks">): { vnd: number; usd: number } {
  return report.nicks
    .filter((n) => n.channel === "zalopersonal")
    .reduce((acc, n) => ({ vnd: acc.vnd + n.costVnd, usd: acc.usd + n.costUsd }), { vnd: 0, usd: 0 });
}

/** Nhãn kênh của một dòng: "Zalo cá nhân" / "Zalo OA"; dòng `other` (không gắn nick) → "Không thuộc nick nào". */
export function costRowChannel(n: Pick<NickCost, "channel" | "connectionId">): string {
  return n.connectionId === null || !n.channel ? "Không thuộc nick nào" : channelLabel(n.channel);
}

/** Tên một dòng; dòng `other` → "Không thuộc nick nào". */
export function costRowName(n: Pick<NickCost, "name" | "connectionId" | "channel">): string {
  if (n.connectionId === null) return "Không thuộc nick nào";
  return n.name?.trim() || (n.channel === "zalo" ? "Zalo OA" : "Nick Zalo");
}

export type CostShareRow = { row: NickCost; share: number };

/**
 * Các dòng bảng super admin: nick (đã xếp theo VND giảm dần ở BE) rồi dòng "Không thuộc nick nào" (chỉ khi có tốn); `share` = phần
 * trăm trên tổng (0–100, chưa làm tròn) để vẽ thanh tỷ lệ.
 */
export function costShareRows(report: Pick<NickCostReport, "nicks" | "other" | "totalVnd">): CostShareRow[] {
  const total = report.totalVnd;
  const rows = [...report.nicks, ...(report.other.costUsd > 0 || report.other.costVnd > 0 ? [report.other] : [])];
  return rows.map((row) => ({ row, share: total > 0 ? Math.min(100, Math.max(0, (row.costVnd / total) * 100)) : 0 }));
}

/** Số lần gọi AI của một dòng (trả lời + tìm dữ liệu). */
export function aiCalls(n: Pick<NickCost, "chatCalls" | "embedCalls">): number {
  return n.chatCalls + n.embedCalls;
}

// ---------------------------------------------------------------------------------------------------------------------
// Chi phí AI ở các trang khác (tổng quan, báo cáo, chat thử, super admin) — VND chính xác do BE tính
// ---------------------------------------------------------------------------------------------------------------------

/** Câu chú thích chung khi chỉ có số VND (không có chi tiết tỷ giá từng ngày). */
export const vcbRateNote = "Quy đổi theo giá bán USD của Vietcombank từng ngày, đã cộng phí thẻ nếu có";

/** Câu thay cho số VND khi BE chưa có tỷ giá (không bao giờ tự đổi bằng tỷ giá cố định). */
export const noRateNote = "Chưa có tỷ giá để đổi ra đồng";

export type AiCostView = {
  /** Số chính: VND chính xác, hoặc USD khi chưa có tỷ giá. */
  main: string;
  /** Dòng phụ: USD (khi có VND) hoặc câu "chưa có tỷ giá". */
  secondary: string;
  hasVnd: boolean;
};

/**
 * Hiển thị chi phí AI từ cặp (USD, VND của BE). VND `null` = BE chưa có tỷ giá → chỉ hiện USD, kèm câu nói rõ chưa đổi được;
 * không bao giờ tự nhân tỷ giá ở FE (chủ dự án chốt 2026-11-17).
 */
export function aiCostView(usd: number, vnd: number | null | undefined): AiCostView {
  if (vnd === null || vnd === undefined || !Number.isFinite(vnd)) {
    return { main: formatUsdCost(usd), secondary: usd > 0 ? noRateNote : formatUsdCost(usd), hasVnd: false };
  }
  return { main: formatVndCost(vnd, usd), secondary: formatUsdCost(usd), hasVnd: true };
}

/**
 * Cộng VND của nhiều dòng (tháng, doanh nghiệp) trên số chưa làm tròn. Có dòng đã tốn tiền (USD > 0) mà chưa có VND → tổng VND
 * không biết được → null (hiện USD). Dòng chưa có VND nhưng không tốn gì thì tính là 0.
 */
export function sumVnd(rows: { usd: number; vnd: number | null | undefined }[]): number | null {
  let total = 0;
  for (const r of rows) {
    if (r.vnd === null || r.vnd === undefined || !Number.isFinite(r.vnd)) {
      if (r.usd > 0) return null;
      continue;
    }
    total += r.vnd;
  }
  return total;
}

/** "Mỗi 1 đồng AI mang về N đồng": cả hai cùng là VND; chi phí 0 / chưa có VND / chưa có doanh thu → null. */
export function revenuePerCostDong(revenueVnd: number, costVnd: number | null | undefined): number | null {
  if (costVnd === null || costVnd === undefined || !(costVnd > 0) || !(revenueVnd > 0)) return null;
  return revenueVnd / costVnd;
}

export type MonthlyCostSeries = {
  /** Đơn vị vẽ: VND khi mọi tháng có tốn tiền đều đã đổi được; không thì USD (không trộn đơn vị trên một trục). */
  unit: "vnd" | "usd";
  values: number[];
  total: number;
  totalUsd: number;
  max: number;
};

/** Chuỗi chi phí theo tháng cho biểu đồ 12 tháng của super admin. */
export function monthlyCostSeries(months: { costUsd: number; costVnd?: number | null }[]): MonthlyCostSeries {
  const totalVnd = sumVnd(months.map((m) => ({ usd: m.costUsd, vnd: m.costVnd })));
  const totalUsd = months.reduce((s, m) => s + Math.max(0, m.costUsd), 0);
  if (totalVnd !== null) {
    const values = months.map((m) => Math.max(0, m.costVnd ?? 0));
    return { unit: "vnd", values, total: totalVnd, totalUsd, max: Math.max(0, ...values) };
  }
  const values = months.map((m) => Math.max(0, m.costUsd));
  return { unit: "usd", values, total: totalUsd, totalUsd, max: Math.max(0, ...values) };
}

/** Định dạng một giá trị theo đơn vị của chuỗi. */
export function formatSeriesValue(value: number, unit: "vnd" | "usd", usd?: number): string {
  return unit === "vnd" ? formatVndCost(value, usd) : formatUsdCost(value);
}
