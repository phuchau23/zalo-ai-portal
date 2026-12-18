"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Nút chép một đoạn chữ (mật khẩu tạm, mã kết nối, số Zalo...) vào bộ nhớ tạm.
 * `size="default"`: cao bằng nút thường, khi đứng cạnh một nút cỡ thường (vd nút nhắn Zalo ở màn doanh nghiệp tạm khóa).
 */
export function CopyButton({ text, label = "Chép", size = "sm" }: { text: string; label?: string; size?: "sm" | "default" }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size={size}
      variant="outline"
      className={size === "sm" ? "h-11 sm:h-8" : "h-11 sm:h-9"}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => setCopied(true));
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? "Đã chép" : label}
    </Button>
  );
}
