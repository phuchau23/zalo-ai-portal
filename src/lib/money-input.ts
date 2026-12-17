// Ô nhập tiền kiểu Việt Nam: gõ tới đâu tự chia nghìn bằng dấu chấm tới đó (1000000 → "1.000.000").
// Trạng thái của form vẫn giữ chuỗi số thô ("1000000", "-50000") nên chỗ gửi API dùng Number(...) như cũ.

/** Tối đa 12 chữ số (gần 1.000 tỷ): đủ cho mọi khoản của một tiệm, và còn xa giới hạn số nguyên an toàn của JS. */
export const MONEY_MAX_DIGITS = 12;

/**
 * Chữ người dùng gõ / dán → chuỗi số thô: bỏ mọi ký tự không phải số (dấu chấm, dấu phẩy, "đ", khoảng trắng), bỏ số 0 thừa ở đầu,
 * cắt còn {@link MONEY_MAX_DIGITS} chữ số. `allowNegative`: giữ dấu trừ ở đầu (ô "Thay đổi (+/−)"); chỉ gõ "-" thì giữ "-".
 */
export function moneyDigits(text: string, allowNegative = false): string {
  const negative = allowNegative && /^\s*[-−]/.test(text);
  const digits = text
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, MONEY_MAX_DIGITS);
  return negative ? `-${digits}` : digits;
}

/**
 * Chuỗi số thô → chữ hiện trong ô: "1500000" → "1.500.000", "-50000" → "-50.000", "" → "".
 * Giá trị form lỡ có phần lẻ ("666666.67", từ số API) thì chỉ lấy phần nguyên, không ghép thành một số khác.
 */
export function formatMoneyDigits(raw: string): string {
  const match = /^\s*([-−]?)(\d*)/.exec(raw) ?? ["", "", ""];
  const sign = match[1] ? "-" : "";
  const digits = (match[2] ?? "").replace(/^0+(?=\d)/, "");
  if (digits === "") return sign;
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Số chữ số đứng trước vị trí con trỏ `caret` trong `text` (dùng để giữ con trỏ đúng chỗ sau khi chèn dấu chấm). */
export function digitsBefore(text: string, caret: number): number {
  return text.slice(0, caret).replace(/\D/g, "").length;
}

/** Vị trí con trỏ trong `display` ngay sau chữ số thứ `count` (0 → đầu số, sau dấu trừ nếu có). */
export function caretAfterDigits(display: string, count: number): number {
  if (count <= 0) return display.startsWith("-") ? 1 : 0;
  let seen = 0;
  for (let i = 0; i < display.length; i++) {
    if (/\d/.test(display[i] ?? "")) {
      seen++;
      if (seen === count) return i + 1;
    }
  }
  return display.length;
}
