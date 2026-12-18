import { MessageCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { remiZalo } from "@/lib/support";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

/**
 * Nhắn Zalo cho Remi: nút xanh Zalo chữ trắng (design.md: thứ liên quan Zalo) ghi rõ số, mở khung chat ở tab mới.
 * `withCopy`: thêm nút "Chép số" cho máy tính chưa cài Zalo (chép rồi tìm số trên điện thoại).
 * `size="sm"`: cỡ nhỏ cho dải báo đầu trang.
 */
export function RemiZaloContact({ size = "default", withCopy = false }: { size?: "default" | "sm"; withCopy?: boolean }) {
  return (
    <>
      <a
        href={remiZalo.url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants({ variant: "zalo", size }), size === "default" && "h-11 sm:h-9")}
      >
        <MessageCircle aria-hidden />
        Nhắn Zalo <span className="tabular-nums">{remiZalo.display}</span>
        <span className="sr-only"> cho Remi (mở tab mới)</span>
      </a>
      {withCopy && <CopyButton text={remiZalo.phone} label="Chép số" size={size} />}
    </>
  );
}
