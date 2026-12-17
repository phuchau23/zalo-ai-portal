"use client";

import type { Variants } from "motion/react";
import { useAppearance } from "@/lib/appearance";
import { fadeUp, riseIn } from "@/lib/motion";

/**
 * Giao diện kính (Liquid Glass — design.md § Kính).
 *
 * 2026-12-02 (chủ dự án: "làm full tất cả các trang ... nếu người dùng chọn kính trong"): kính áp cho MỌI trang trong khung app khi người
 * dùng chọn "Kính trong"; chọn "Cổ điển" thì mọi trang về thẻ trắng đặc. Hai lớp:
 * - Lớp chung (CSS): AppShell gắn `data-glass` lên vùng nội dung → token nền (thẻ, ô xám, đường kẻ, bóng) đổi thành trong mờ
 *   (`globals.css` § Kính cho MỌI trang) → mọi trang tự thành kính, không sửa từng trang.
 * - Thành phần dùng chung (ChartCard, StatCard, LinkTabs, PeriodPicker, InkCard...) gọi `useGlass()` để dùng kính đầy đủ (glass-card/tint/ink).
 *
 * Vì sao nền cảnh nằm ở khung app chứ không trong trang: hiệu ứng vào trang (template.tsx) dịch chuyển cả trang, và nội dung dài ra khi
 * số liệu tải xong — nền đặt trong trang sẽ co giãn, xê dịch theo ("bể rồi mới đầy"). Nền ở khung app đứng yên, vẽ một lần.
 */
export function useGlass() {
  const [appearance] = useAppearance();
  return appearance === "glass";
}

/**
 * Hiệu ứng hiện lên cho khối nội dung: kính → chỉ trượt (`riseIn`), cổ điển → mờ dần + trượt (`fadeUp`).
 * Khối cha đang mờ dần (opacity < 1) khiến kính bên trong tạm mất hiệu ứng làm mờ (backdrop root) rồi "bật" lại khi hết hiệu ứng.
 */
export function useEntrance(): Variants {
  return useGlass() ? riseIn : fadeUp;
}

/**
 * Nền màu phía sau kính: cố định cả màn hình (nội dung cuộn qua trên nó), nằm sau thanh bên, vùng nội dung và thanh trên/dưới điện thoại.
 * AppShell đặt nó làm con ĐẦU TIÊN của khung: phần tử định vị đứng trước → vẽ dưới thanh bên (fixed z-40) và vùng nội dung (relative).
 */
export function GlassBackdrop() {
  return <div aria-hidden className="glass-scene pointer-events-none fixed inset-0" />;
}

/**
 * Thanh bên bằng kính: đặt lại token màu của khung (`--shell*`) thành trắng trong mờ NGAY trên thanh bên — nền, ô doanh nghiệp,
 * mục khi rê chuột, đường kẻ trong thanh bên đều dùng các token này nên tự đổi theo, không phải sửa từng thành phần.
 */
export const glassShell =
  "[--shell:color-mix(in_oklch,var(--card-base)_50%,transparent)] [--shell-accent:color-mix(in_oklch,var(--card-base)_62%,transparent)] [--shell-border:oklch(1_0_0/0.65)] border-r border-white/60 backdrop-blur-xl backdrop-saturate-150";

/**
 * Nút phụ / ô chọn / thanh tab bằng kính: viên trong mờ, mép trắng. Ghép SAU lớp gốc trong `cn(...)` để tailwind-merge
 * thay nền đặc (`bg-card`, `bg-background`) và bóng (`shadow-card`) của thành phần gốc. Lấy màu đặc `card-base` (trong vùng kính `card` đã trong mờ).
 */
export const glassControl =
  "border-white/70 bg-card-base/55 shadow-[inset_0_1px_0_0_oklch(1_0_0/0.9),0_8px_20px_-14px_oklch(0.2_0.016_262/0.35)] backdrop-blur-md backdrop-saturate-150 hover:bg-card-base/85";

/** Như `glassControl` nhưng không đổi nền khi rê chuột (thanh chứa tab, không bấm được cả thanh). */
export const glassBar =
  "border-white/70 bg-card-base/55 shadow-[inset_0_1px_0_0_oklch(1_0_0/0.9),0_8px_20px_-14px_oklch(0.2_0.016_262/0.3)] backdrop-blur-md backdrop-saturate-150";

/** Mép kính ánh chàm cho khối của trợ lý AI (ô Hỏi số liệu, thẻ kết quả trợ lý). */
export const aiRim =
  "[--glass-rim:linear-gradient(135deg,oklch(1_0_0/0.95),color-mix(in_oklch,var(--ai)_32%,transparent)_45%,color-mix(in_oklch,var(--ai)_22%,transparent))]";
