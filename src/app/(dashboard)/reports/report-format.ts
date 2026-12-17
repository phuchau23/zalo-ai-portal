import { formatMoney } from "@/lib/format";

/**
 * Cách hiện số dùng chung trong Báo cáo: tiền, số đếm, %. Tiền LUÔN ghi đủ số ("170.338.000 đ") ở mọi chỗ — thẻ, trục biểu đồ,
 * bảng — không viết gọn "170 tr" (chủ dự án chốt 2026-12-12); số dài thì thẻ tự thu nhỏ chữ (`fitFontSize`).
 */
export const money = (n: number) => formatMoney(n);
export const count = (n: number) => n.toLocaleString("vi-VN");
export const percentText = (n: number) => `${n.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;

/** Phần trăm part/total làm tròn 1 chữ số; total 0 → null. */
export function ratio(part: number, total: number): number | null {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : null;
}
