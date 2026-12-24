import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Ô nhập có nhãn, gợi ý, và lỗi từng ô (từ BE `fieldErrors`). Dùng kèm `describedBy` cho `aria-describedby`. */
export function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-sm text-pretty text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/**
 * Nút (Thêm, Xóa dòng, Đổi chiều…) hoặc chữ đứng CÙNG HÀNG với các <Field>: chừa một dòng cao bằng nhãn phía trên để thẳng hàng với ô nhập.
 * Hàng chứa nó phải canh MÉP TRÊN (`items-start`), không canh mép dưới: lỗi hiện dưới một ô chỉ làm ô đó dài xuống, không đẩy lệch ô/nút
 * bên cạnh. `spacer`: dòng chừa chỉ hiện khi hàng nằm ngang (mặc định từ `sm`; hàng ngang từ `lg` thì truyền "hidden lg:block").
 */
export function FieldAction({ spacer = "hidden sm:block", className, children }: { spacer?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <span aria-hidden className={cn("text-sm leading-none select-none", spacer)}>
        &nbsp;
      </span>
      {children}
    </div>
  );
}

export function describedBy(id: string, error: string | undefined, hasHint = false) {
  return error ? `${id}-error` : hasHint ? `${id}-hint` : undefined;
}
