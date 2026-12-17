"use client";

import { Check, Palette } from "lucide-react";
import { IconTile } from "@/components/common/icon-tile";
import { useAppearance, type Appearance } from "@/lib/appearance";
import { cn } from "@/lib/utils";

const options: { value: Appearance; label: string; description: string }[] = [
  { value: "glass", label: "Kính trong", description: "Nền màu nhẹ, thẻ và thanh bên trong mờ như kính." },
  { value: "classic", label: "Cổ điển", description: "Thẻ trắng trên nền xám sương — kiểu ban đầu, gọn và rõ." },
];

/**
 * Chọn kiểu giao diện cho riêng mình (lưu trên trình duyệt này, xem `lib/appearance.ts`). Bấm là áp dụng ngay, không cần nút Lưu.
 * Cùng lựa chọn có lối tắt trong menu tài khoản ở thanh bên.
 */
export function AppearancePicker() {
  const [appearance, setAppearance] = useAppearance();

  return (
    <section aria-labelledby="appearance-title" className="surface flex flex-col gap-5 p-5 sm:p-6 lg:max-w-[52rem]">
      <div className="flex items-center gap-3">
        <IconTile icon={Palette} variant="solid" size="md" />
        <div className="flex min-w-0 flex-col">
          <h2 id="appearance-title" className="text-base font-semibold tracking-tight">
            Giao diện
          </h2>
          <p className="text-sm text-muted-foreground">Chỉ áp dụng cho bạn trên trình duyệt này, không đổi màn hình của người khác trong doanh nghiệp.</p>
        </div>
      </div>

      <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
        <legend className="sr-only">Kiểu giao diện</legend>
        {options.map((option) => {
          const checked = appearance === option.value;
          return (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer flex-col gap-3 rounded-2xl border p-2.5 transition-[border-color,box-shadow] duration-150 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                checked ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "hover:border-foreground/25",
              )}
            >
              <input
                type="radio"
                name="appearance"
                value={option.value}
                checked={checked}
                onChange={() => setAppearance(option.value)}
                className="sr-only"
              />
              <Preview kind={option.value} />
              <span className="flex items-start justify-between gap-3 px-1 pb-1">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-xs leading-snug text-muted-foreground">{option.description}</span>
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                    checked ? "border-foreground bg-foreground text-background" : "border-border",
                  )}
                >
                  {checked && <Check className="size-3.5" />}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <p className="text-xs text-muted-foreground">
        Kính trong hiện có ở trang <strong className="font-medium text-foreground">Tổng quan</strong> và{" "}
        <strong className="font-medium text-foreground">Báo cáo</strong>; các trang khác vẫn hiển thị kiểu cổ điển và sẽ được chuyển dần.
      </p>
    </section>
  );
}

/** Ảnh thu nhỏ của một kiểu giao diện (vẽ bằng khối, chỉ để nhìn): thanh bên + hàng 4 ô số + một thẻ lớn. */
function Preview({ kind }: { kind: Appearance }) {
  const glass = kind === "glass";
  const tile = glass ? "ring-1 ring-inset ring-white/70 backdrop-blur-sm" : "";
  return (
    <span aria-hidden className={cn("relative flex h-32 overflow-hidden rounded-xl", glass ? "glass-scene" : "bg-canvas ring-1 ring-border ring-inset")}>
      <span className={cn("flex w-[22%] flex-col gap-1.5 p-2", glass ? "border-r border-white/60 bg-card/50 backdrop-blur-sm" : "border-r bg-card")}>
        <span className="size-3 rounded-[4px] bg-lime" />
        <span className="mt-1 h-2.5 w-full rounded-full bg-foreground" />
        {[70, 85, 60, 75].map((w) => (
          <span key={w} className="h-1.5 rounded-full bg-foreground/15" style={{ width: `${w}%` }} />
        ))}
      </span>
      <span className="flex flex-1 flex-col gap-2 p-2.5">
        <span className="h-2 w-2/5 rounded-full bg-foreground/70" />
        <span className="grid grid-cols-4 gap-1.5">
          {[
            glass ? "bg-lime/90" : "bg-lime",
            glass ? "bg-tint-sky/75" : "bg-tint-sky",
            glass ? "bg-tint-peach/75" : "bg-tint-peach",
            glass ? "bg-tint-butter/75" : "bg-tint-butter",
          ].map((bg) => (
            <span key={bg} className={cn("flex h-9 flex-col justify-end gap-1 rounded-md p-1.5", bg, tile)}>
              <span className="h-1.5 w-1/2 rounded-full bg-foreground/60" />
            </span>
          ))}
        </span>
        <span
          className={cn(
            "flex flex-1 flex-col gap-1.5 rounded-md p-1.5",
            glass ? "bg-card/55 ring-1 ring-inset ring-white/80 backdrop-blur-sm" : "border bg-card",
          )}
        >
          <span className="h-1.5 w-1/3 rounded-full bg-foreground/40" />
          <span className="h-1.5 w-2/3 rounded-full bg-foreground/15" />
        </span>
      </span>
    </span>
  );
}
