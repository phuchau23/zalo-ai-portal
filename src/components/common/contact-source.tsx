import { FlaskConical, MessageCircle, Send, Smartphone, UserRoundPlus, FileUp, type LucideIcon } from "lucide-react";
import { contactSourceLabel } from "@/lib/customers";
import { cn } from "@/lib/utils";

/**
 * Nguồn khách hiện trên danh sách / hồ sơ (chủ dự án 2026-12-01: "khá nhiều nguồn có khách, khó dòm").
 * Màu chỉ cho hai kênh Zalo (xanh Zalo — có nghĩa: khách nhắn qua Zalo); nguồn khác dùng nền xám + biểu tượng riêng, không pastel trang trí.
 */
export const contactSourceIcons: Record<string, LucideIcon> = {
  zalo_oa: MessageCircle,
  zalo_personal: Smartphone,
  outreach: Send,
  import: FileUp,
  manual: UserRoundPlus,
  test: FlaskConical,
};

const isZalo = (source: string) => source === "zalo_oa" || source === "zalo_personal";

/** Màu nguồn (token --source-*, đã kiểm bằng bộ kiểm bảng màu) cho thanh tỉ lệ + chấm chú thích. */
export const contactSourceSwatch: Record<string, string> = {
  zalo_oa: "bg-source-zalo-oa",
  zalo_personal: "bg-source-zalo-personal",
  outreach: "bg-source-outreach",
  import: "bg-source-import",
  manual: "bg-source-manual",
  test: "bg-source-test",
};

/**
 * Chấm xanh Zalo nhỏ ở góc ảnh đại diện — CHỈ cho khách tự nhắn qua Zalo (OA / cá nhân), để quét nhanh ai là khách nhắn thật. Nguồn
 * khác không có chấm (chấm cho mọi nguồn che mất chữ cái của ảnh). Chữ đầy đủ ở `ContactSourceText`.
 */
export function ContactSourceMark({ source, className }: { source: string; className?: string }) {
  if (!isZalo(source)) return null;
  const Icon = contactSourceIcons[source] ?? MessageCircle;
  return (
    <span aria-hidden className={cn("absolute -right-0.5 -bottom-0.5 flex size-3.5 items-center justify-center rounded-full bg-zalo text-zalo-foreground ring-2 ring-card", className)}>
      <Icon className="size-2" strokeWidth={3} />
    </span>
  );
}

/** "Zalo OA", "Dán SĐT · Khách giới thiệu"… kèm biểu tượng; Zalo tô xanh Zalo. */
export function ContactSourceText({ source, origin, className }: { source: string; origin?: string | null; className?: string }) {
  const Icon = contactSourceIcons[source] ?? UserRoundPlus;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1 text-xs", isZalo(source) ? "font-medium text-zalo" : "text-muted-foreground", className)}>
      <Icon className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{contactSourceLabel(source, origin)}</span>
    </span>
  );
}
