/**
 * Báo cáo đợt dán SĐT (Zalo cá nhân → tab Báo cáo, chủ dự án chốt 2026-12-12): logic thuần, tách khỏi giao diện để test.
 * Nguồn: GET /zalo-outreach/reports — mỗi đợt dán một phễu, số liệu luôn mới. "Khách tiềm năng" = đã trả lời (người đã đặt lịch /
 * mua sau khi dán số cũng tính). Các ô cộng lại đúng bằng số đã dán.
 */
import type { Schemas } from "@/lib/api/client";
import { formatVnDayTime } from "@/lib/format";
import { originShort } from "@/lib/zalo-outreach";

export type BatchReport = Schemas["OutreachBatchReportResponse"];
export type BatchReports = Schemas["OutreachReportsResponse"];

export type ReportPartKey = "replied" | "waiting" | "toCall" | "notYet" | "declined" | "other";

export type ReportPart = { key: ReportPartKey; label: string; value: number; hint: string };

/** Hạn báo đã qua quá chừng này mà chưa gửi → BE thôi không gửi (OutreachBatchReport.Grace = 26 giờ). */
const graceMs = 26 * 60 * 60 * 1000;

const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

/**
 * Các ô của một đợt theo thứ tự trên thanh: Đã trả lời → Đang chờ → Cần gọi điện → Chưa tới lượt → Từ chối → Dừng / lỗi.
 * 3 ô đầu luôn có (để chú thích đủ ý), 3 ô sau chỉ khi > 0.
 */
export function reportParts(r: BatchReport): ReportPart[] {
  const parts: ReportPart[] = [
    {
      key: "replied",
      label: "Đã trả lời",
      value: n(r.replied),
      hint: n(r.converted) > 0 ? `Khách tiềm năng, ${n(r.converted)} đã đặt lịch / mua` : "Khách tiềm năng, bot đang tư vấn",
    },
    { key: "waiting", label: "Đang chờ trả lời", value: n(r.waiting), hint: "Đã nhắn / mời kết bạn, chưa quá 24 giờ" },
    {
      key: "toCall",
      label: "Cần gọi điện",
      value: n(r.noZalo) + n(r.silent),
      hint: `${n(r.noZalo)} không có Zalo, ${n(r.silent)} nhắn mà im lặng`,
    },
    { key: "notYet", label: "Chưa tới lượt", value: n(r.notYet), hint: "Nick hết lượt nhắn trong ngày hoặc ngoài giờ nhắn" },
    { key: "declined", label: "Từ chối", value: n(r.declined), hint: "Từ chối, chặn hoặc nhắn “hủy”" },
    { key: "other", label: "Dừng / lỗi", value: n(r.other), hint: "Đã dừng, lỗi gửi hoặc lời mời hết hạn" },
  ];
  return parts.filter((p, i) => i < 3 || p.value > 0);
}

/** Tỷ lệ trả lời (%) trên số liên lạc được, làm tròn; chưa liên lạc được ai → null (không có tỷ lệ, khác 0%). */
export function replyRate(r: { reached?: number | null; replied?: number | null }): number | null {
  const reached = n(r.reached);
  return reached === 0 ? null : Math.round((n(r.replied) * 100) / reached);
}

/** "Liên lạc được 15/20 số · tỷ lệ trả lời 40%". Chưa liên lạc được ai → không có tỷ lệ. */
export function reachLine(r: Pick<BatchReport, "total" | "reached" | "replied">): string {
  const total = n(r.total);
  const rate = replyRate(r);
  if (rate === null) return total > 0 ? `Chưa liên lạc được số nào trong ${total} số` : "Đợt không còn số nào";
  return `Liên lạc được ${n(r.reached)}/${total} số · tỷ lệ trả lời ${rate}%`;
}

/** Tiêu đề một đợt: "12/12 08:15 · Khách cũ (chị Lan) · 20 số". */
export function batchTitle(r: Pick<BatchReport, "createdAt" | "origin" | "referrerName" | "total">): string {
  const origin = originShort(r.origin);
  const referrer = r.referrerName?.trim();
  const source = origin ? `${origin}${referrer ? ` (${referrer})` : ""}` : referrer ? `Giới thiệu bởi ${referrer}` : null;
  return [formatVnDayTime(r.createdAt), source, `${n(r.total)} số`].filter(Boolean).join(" · ");
}

/** Tình trạng tin báo cáo Telegram của một đợt. */
export function telegramStatus(r: Pick<BatchReport, "reportDueAt" | "reportSentAt">, telegramConnected: boolean, now: number): string {
  if (r.reportSentAt) return `Đã báo Telegram ${formatVnDayTime(r.reportSentAt)}`;
  if (!telegramConnected) return "Chưa nối Telegram, chỉ xem ở đây";
  const due = Date.parse(r.reportDueAt);
  if (Number.isNaN(due) || due > now) return `Báo Telegram lúc ${formatVnDayTime(r.reportDueAt)}`;
  return now - due > graceMs ? "Quá hạn, không gửi Telegram" : "Sắp gửi Telegram (trong giờ được nhắn)";
}

/** Cộng các đợt (dải số đầu tab). */
export function reportTotals(batches: BatchReport[]): { batches: number; total: number; reached: number; replied: number; toCall: number } {
  return batches.reduce(
    (a, r) => ({
      batches: a.batches + 1,
      total: a.total + n(r.total),
      reached: a.reached + n(r.reached),
      replied: a.replied + n(r.replied),
      toCall: a.toCall + n(r.noZalo) + n(r.silent),
    }),
    { batches: 0, total: 0, reached: 0, replied: 0, toCall: 0 },
  );
}
