/**
 * Cỡ chữ cho số lớn (`num-display`) vừa bề ngang khung: tối đa `maxPx`, tự nhỏ lại khi chuỗi dài
 * (vd tiền ghi đầy đủ "170.338.000 đ" — không bao giờ viết gọn "170 tr"). Khung chứa phải có lớp `@container`
 * (đơn vị `cqi` = 1% bề ngang khung). Hệ số 0,56 em/ký tự: chữ số hẹp của `num-display` (wdth 80), dấu chấm, chữ "đ".
 */
export function fitFontSize(text: string, maxPx: number, minPx = 18): string {
  const em = Math.max(1, text.length) * 0.56;
  return `clamp(${minPx}px, calc(100cqi / ${Number(em.toFixed(2))}), ${maxPx}px)`;
}
