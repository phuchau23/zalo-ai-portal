"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent, type KeyboardEvent, type RefObject, type SyntheticEvent } from "react";
import Link from "next/link";
import { MessageSquareQuote } from "lucide-react";
import { findSlashToken, insertQuickReply, matchQuickReplies, type QuickReply } from "@/lib/quick-replies";
import { cn } from "@/lib/utils";

/**
 * Gõ "/" ở đầu một từ trong ô soạn tin → bảng chọn tin nhắn mẫu lọc theo phím tắt và tên mẫu.
 * Mũi tên lên/xuống chọn, Enter (hoặc Tab) chèn, Esc đóng; bấm chuột cũng chèn được. Ô soạn tin giữ focus suốt (kiểu combobox:
 * `aria-activedescendant` trỏ vào mục đang chọn), nên người dùng bàn phím và trình đọc màn hình dùng được.
 * `items` = undefined (đang tải / lỗi) → không mở bảng.
 */
export function useQuickReplyPicker({
  items,
  text,
  setText,
  textareaRef,
  maxLength,
}: {
  items: QuickReply[] | undefined;
  text: string;
  setText: (value: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  maxLength?: number;
}) {
  const listId = useId();
  const [caret, setCaret] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  // Esc đóng bảng cho đúng từ "/..." đang gõ (lưu vị trí đầu từ); gõ "/" ở chỗ khác thì mở lại.
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const pendingCaret = useRef<number | null>(null);

  const token = caret === null ? null : findSlashToken(text, caret);
  const open = token !== null && dismissedAt !== token.start && items !== undefined;
  const matches = open && items ? matchQuickReplies(items, token.query) : [];
  const activeIndex = matches.length > 0 ? Math.min(active, matches.length - 1) : -1;
  const optionId = (i: number) => `${listId}-opt-${i}`;
  const activeId = activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : null;

  // Sau khi chèn: đặt con trỏ ngay sau nội dung vừa chèn.
  useEffect(() => {
    const el = textareaRef.current;
    const pos = pendingCaret.current;
    if (pos === null || !el) return;
    pendingCaret.current = null;
    el.focus();
    el.setSelectionRange(pos, pos);
  }, [text, textareaRef]);

  // Mục đang chọn luôn nằm trong vùng nhìn thấy của bảng.
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function track(el: HTMLTextAreaElement) {
    const pos = el.selectionStart === el.selectionEnd ? el.selectionStart : null;
    setCaret(pos);
    if (pos === null || findSlashToken(el.value, pos) === null) setDismissedAt(null);
  }

  function onChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setText(event.target.value);
    setActive(0);
    track(event.target);
  }

  function pick(item: QuickReply) {
    if (!token) return;
    const result = insertQuickReply(text, token, item.content, maxLength);
    pendingCaret.current = result.caret;
    setText(result.text);
    setCaret(result.caret);
    setActive(0);
  }

  /** Trả về true nếu phím đã được bảng chọn xử lý (ô soạn tin không xử lý tiếp, ví dụ không gửi tin khi Enter). */
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
    if (!open || !token) return false;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setDismissedAt(token.start);
      return true;
    }
    if (matches.length === 0) return false;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + matches.length) % matches.length);
      return true;
    }
    if ((event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) || (event.key === "Tab" && !event.shiftKey)) {
      event.preventDefault();
      pick(matches[activeIndex]);
      return true;
    }
    return false;
  }

  return {
    open,
    matches,
    activeIndex,
    query: token?.query ?? "",
    listId,
    optionId,
    pick,
    setActive,
    onChange,
    onKeyDown,
    /** Gắn vào onSelect/onClick của ô soạn tin: con trỏ đổi chỗ thì xem lại có đang gõ "/..." không. */
    onCaret: (event: SyntheticEvent<HTMLTextAreaElement>) => track(event.currentTarget),
    close: () => setCaret(null),
    inputProps: {
      "aria-autocomplete": "list" as const,
      "aria-controls": open ? listId : undefined,
      "aria-activedescendant": open && activeId ? activeId : undefined,
    },
  };
}

export type QuickReplyPicker = ReturnType<typeof useQuickReplyPicker>;

/** Bảng chọn nổi phía trên ô soạn tin. Đặt trong khung `relative` của ô soạn tin. */
export function QuickReplyMenu({ picker, total, isOwner }: { picker: QuickReplyPicker; total: number; isOwner: boolean }) {
  if (!picker.open) return null;
  const { matches, activeIndex, query } = picker;

  return (
    <div className="absolute inset-x-0 bottom-full z-20 mb-2 overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg">
      <div className="flex items-center justify-between gap-3 border-b px-3 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <MessageSquareQuote className="size-3.5" aria-hidden />
          Tin nhắn mẫu
        </span>
        <span className="hidden sm:inline">↑↓ chọn · Enter chèn · Esc đóng</span>
      </div>
      <span className="sr-only" aria-live="polite">
        {matches.length > 0 ? `${matches.length} mẫu khớp. Dùng phím mũi tên để chọn, Enter để chèn.` : "Không có mẫu khớp."}
      </span>
      {matches.length > 0 ? (
        <ul id={picker.listId} role="listbox" aria-label="Tin nhắn mẫu" className="scrollbar-thin max-h-64 overflow-y-auto p-1">
          {matches.map((item, i) => (
            <li
              key={item.id}
              id={picker.optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              // Giữ focus ở ô soạn tin khi bấm chuột.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => picker.pick(item)}
              onMouseEnter={() => picker.setActive(i)}
              className={cn(
                "flex min-h-11 cursor-pointer flex-col gap-0.5 rounded-xl px-3 py-2 text-sm",
                i === activeIndex ? "bg-muted text-foreground" : "text-foreground/85",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded-md bg-card px-1.5 py-px font-mono text-xs font-semibold ring-1 ring-border">/{item.shortcut}</span>
                <span className="truncate font-medium">{item.title}</span>
              </span>
              <span className="truncate text-xs text-muted-foreground">{item.content}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p id={picker.listId} className="px-3 py-3 text-sm text-pretty text-muted-foreground">
          {total === 0 ? (
            <>
              Chưa có tin nhắn mẫu.{" "}
              {isOwner ? (
                <Link href="/settings/quick-replies" className="font-medium text-foreground underline underline-offset-2" onMouseDown={(e) => e.preventDefault()}>
                  Tạo mẫu ở Cài đặt
                </Link>
              ) : (
                "Chủ doanh nghiệp tạo mẫu ở Cài đặt → Tin nhắn mẫu."
              )}
            </>
          ) : (
            <>Không có mẫu khớp “/{query}”. Esc để đóng.</>
          )}
        </p>
      )}
    </div>
  );
}
