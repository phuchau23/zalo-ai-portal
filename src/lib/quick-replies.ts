/**
 * Tin nhắn mẫu (docs/ZALO-PERSONAL-PLAN.md Z4 ở repo BE): luật phím tắt, gợi ý phím tắt từ tên mẫu, và lệnh gõ "/" trong ô soạn
 * tin của Hộp thư (tìm từ đang gõ, lọc mẫu, chèn nội dung). Logic thuần để test được.
 */
import type { Schemas } from "@/lib/api/client";

export type QuickReply = Schemas["QuickReplyResponse"];

/** Trùng luật ở BE (QuickReplyRequestValidator). */
export const shortcutPattern = /^[a-z0-9_-]{1,30}$/;
export const shortcutMaxLength = 30;
export const quickReplyTitleMaxLength = 100;
export const quickReplyContentMaxLength = 1900;

export const shortcutRule = "Chữ thường không dấu, số, dấu gạch ngang (-) hoặc gạch dưới (_), tối đa 30 ký tự. Ví dụ: gia, dia-chi, gio_mo_cua.";

/** Câu lỗi cho ô phím tắt, hoặc null nếu hợp lệ. */
export function shortcutError(value: string): string | null {
  const v = value.trim();
  if (!v) return "Nhập phím tắt.";
  if (v.length > shortcutMaxLength) return "Tối đa 30 ký tự.";
  if (!shortcutPattern.test(v)) return "Chỉ dùng chữ thường không dấu, số, - và _ (không có khoảng trắng).";
  return null;
}

/** Bỏ dấu tiếng Việt, chữ thường: "Địa chỉ" → "dia chi". */
export function plainText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Gợi ý phím tắt từ tên mẫu: "Giờ mở cửa" → "gio-mo-cua". */
export function toShortcut(title: string): string {
  return plainText(title)
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, shortcutMaxLength)
    .replace(/-$/, "");
}

// ---------------------------------------------------------------------------------------------------------------------
// Gõ "/" trong ô soạn tin
// ---------------------------------------------------------------------------------------------------------------------

export type SlashToken = { start: number; end: number; query: string };

/**
 * Từ đang gõ tại con trỏ có bắt đầu bằng "/" ở đầu một từ không (đầu ô hoặc ngay sau khoảng trắng / xuống dòng)?
 * Có → vị trí từ đó (cả phần sau con trỏ của cùng từ) và chữ sau dấu "/". Không → null (ví dụ "http://..." không mở bảng chọn).
 */
export function findSlashToken(text: string, caret: number): SlashToken | null {
  if (caret < 0 || caret > text.length) return null;
  let start = caret;
  while (start > 0 && !/\s/.test(text[start - 1])) start--;
  if (text[start] !== "/") return null;
  let end = caret;
  while (end < text.length && !/\s/.test(text[end])) end++;
  const word = text.slice(start, end);
  // Chỉ một dấu "/" ở đầu; "/a/b" (đường dẫn) không phải lệnh.
  if (word.indexOf("/", 1) !== -1) return null;
  return { start, end, query: text.slice(start + 1, caret) };
}

/**
 * Lọc mẫu theo chữ đang gõ (không dấu, không phân biệt hoa thường): khớp đầu phím tắt trước, rồi phím tắt chứa chữ đó,
 * rồi tên mẫu chứa chữ đó; cùng mức thì theo thứ tự của chủ doanh nghiệp.
 */
export function matchQuickReplies(items: QuickReply[], query: string, limit = 8): QuickReply[] {
  const q = plainText(query.trim());
  const scored: { item: QuickReply; score: number }[] = [];
  for (const item of items) {
    const shortcut = item.shortcut.toLowerCase();
    const title = plainText(item.title);
    const score = !q ? 0 : shortcut.startsWith(q) ? 0 : shortcut.includes(q) ? 1 : title.includes(q) ? 2 : -1;
    if (score >= 0) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.item.sortOrder - b.item.sortOrder || a.item.shortcut.localeCompare(b.item.shortcut))
    .slice(0, limit)
    .map((s) => s.item);
}

/** Thay từ "/..." bằng nội dung mẫu; trả chữ mới và vị trí con trỏ (ngay sau nội dung). Cắt bớt nếu vượt `maxLength`. */
export function insertQuickReply(text: string, token: SlashToken, content: string, maxLength?: number): { text: string; caret: number } {
  const before = text.slice(0, token.start);
  const after = text.slice(token.end);
  let insert = content;
  if (maxLength !== undefined) insert = insert.slice(0, Math.max(0, maxLength - before.length - after.length));
  return { text: before + insert + after, caret: before.length + insert.length };
}
