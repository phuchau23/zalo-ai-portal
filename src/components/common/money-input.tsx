"use client";

import type { ChangeEvent, ComponentProps, KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { caretAfterDigits, digitsBefore, formatMoneyDigits, moneyDigits } from "@/lib/money-input";
import { cn } from "@/lib/utils";

type MoneyInputProps = Omit<ComponentProps<typeof Input>, "type" | "value" | "defaultValue" | "onChange" | "inputMode" | "min" | "max" | "step"> & {
  /** Chuỗi số thô, ví dụ "1500000" (trống = chưa nhập; "-50000" khi `allowNegative`). */
  value: string;
  /** Nhận chuỗi số thô mới (không có dấu chấm). */
  onValueChange: (raw: string) => void;
  /** Cho gõ dấu trừ ở đầu (ô "Thay đổi (+/−)"). */
  allowNegative?: boolean;
  /** Hiện chữ "đ" bên phải trong ô. Mặc định có. */
  showUnit?: boolean;
  /** Class cho khung bọc (vị trí, độ rộng); `className` vẫn áp vào ô nhập như Input thường. */
  wrapperClassName?: string;
};

/**
 * Ô nhập tiền VND: gõ tới đâu chia nghìn bằng dấu chấm tới đó ("1.000.000"), chỉ nhận chữ số, dán "1,000,000 đ" cũng được.
 * Con trỏ giữ đúng chỗ khi dấu chấm dịch chuyển; Backspace ngay sau dấu chấm xóa chữ số đứng trước nó.
 * Chủ dự án 2026-12-11: "các ô input nào để điền tiền đều realtime luôn".
 */
export function MoneyInput({ value, onValueChange, allowNegative = false, showUnit = true, wrapperClassName, className, onKeyDown, ...props }: MoneyInputProps) {
  const display = formatMoneyDigits(value);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    const typed = el.value;
    const caret = el.selectionStart ?? typed.length;
    const raw = moneyDigits(typed, allowNegative);
    const next = formatMoneyDigits(raw);
    // Ghi thẳng chữ đã định dạng vào ô rồi đặt con trỏ: React thấy ô đã đúng giá trị nên không đẩy con trỏ về cuối.
    el.value = next;
    const pos = caretAfterDigits(next, digitsBefore(typed, caret));
    el.setSelectionRange(pos, pos);
    if (raw !== value) onValueChange(raw);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    const el = e.currentTarget;
    const start = el.selectionStart;
    if (start === null || start !== el.selectionEnd) return;
    // Xóa trúng dấu chấm thì không có gì thay đổi → nhảy qua dấu chấm để xóa chữ số cạnh nó.
    if (e.key === "Backspace" && el.value[start - 1] === ".") el.setSelectionRange(start - 1, start - 1);
    if (e.key === "Delete" && el.value[start] === ".") el.setSelectionRange(start + 1, start + 1);
  }

  return (
    <div className={cn("relative", wrapperClassName)}>
      <Input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={display}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={cn("tabular", showUnit && "pr-8", className)}
      />
      {showUnit && (
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden>
          đ
        </span>
      )}
    </div>
  );
}
