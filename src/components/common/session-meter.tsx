import { cn } from "@/lib/utils";

/**
 * Tiến độ gói liệu trình: mỗi buổi một ô (≤ 30 buổi) — ô mực = đã dùng, ô xám = còn, nhìn là biết đang ở buổi mấy. Gói nhiều buổi hơn → một
 * thanh liền. `live=false` (bảo lưu, hết hạn, đã hủy) → phần đã dùng màu xám thay vì mực. Dùng ở hồ sơ khách và trang Gói liệu trình.
 */
export function SessionMeter({ used, total, live, className }: { used: number; total: number; live: boolean; className?: string }) {
  const fill = live ? "bg-foreground" : "bg-muted-foreground/45";
  const label = `Đã dùng ${used} trên ${total} buổi`;
  if (total <= 0) return null;
  if (total > 30) {
    const pct = Math.min(100, Math.round((used / total) * 100));
    return (
      <div className={cn("h-2 overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={total} aria-valuetext={label}>
        <div className={cn("h-full rounded-full", fill)} style={{ width: `${pct}%` }} />
      </div>
    );
  }
  return (
    <div className={cn("flex gap-1", className)} role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={total} aria-valuetext={label}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-2 min-w-0 flex-1 rounded-full", i < used ? fill : "bg-muted")} />
      ))}
    </div>
  );
}
