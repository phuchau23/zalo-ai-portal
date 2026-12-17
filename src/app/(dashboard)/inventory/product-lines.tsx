"use client";

import { CircleAlert, Package, Plus, Trash2 } from "lucide-react";
import { Field, FieldAction } from "@/components/common/field";
import { MoneyInput } from "@/components/common/money-input";
import { formatMoneyDigits } from "@/lib/money-input";
import { IconTile } from "@/components/common/icon-tile";
import { SearchSelect } from "@/components/common/search-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CatalogItem } from "@/lib/api/client";
import { formatMoney } from "@/lib/format";
import { formatQty } from "@/lib/sales";

export type ProductLine = { key: number; catalogItemId: string; quantity: string; unitCost: string };

let nextKey = 1;

export function newProductLine(catalogItemId: string, quantity = "1", unitCost = ""): ProductLine {
  return { key: nextKey++, catalogItemId, quantity, unitCost };
}

/**
 * Bảng dòng sản phẩm dùng chung cho phiếu nhập (có giá vốn), chuyển kho và kiểm kê (chỉ số lượng).
 * `hint(catalogItemId)` hiện tồn hiện tại hoặc gợi ý dưới tên sản phẩm.
 */
export function ProductLinesEditor({
  idPrefix,
  products,
  lines,
  onChange,
  withCost = false,
  quantityLabel = "Số lượng",
  disabled = false,
  errors = {},
  hint,
}: {
  idPrefix: string;
  products: CatalogItem[];
  lines: ProductLine[];
  onChange: (lines: ProductLine[]) => void;
  withCost?: boolean;
  quantityLabel?: string;
  disabled?: boolean;
  errors?: Record<string, string>;
  hint?: (catalogItemId: string) => string | null;
}) {
  const remaining = products.filter((p) => !lines.some((l) => l.catalogItemId === p.id));
  const update = (key: number, patch: Partial<ProductLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const lineError = (i: number, field: string) => errors[`lines[${i}].${field}`] ?? errors[`lines[${i}].${field[0].toUpperCase()}${field.slice(1)}`];

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Sản phẩm</legend>
      {errors.lines && (
        <p className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {errors.lines}
        </p>
      )}
      {lines.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">Chưa có sản phẩm nào. Chọn bên dưới để thêm.</p>
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {lines.map((l, i) => {
            const product = products.find((p) => p.id === l.catalogItemId);
            const extra = hint?.(l.catalogItemId);
            return (
              <li key={l.key} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start">
                <IconTile icon={Package} size="sm" className="hidden sm:flex" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{product?.name ?? "(sản phẩm)"}</span>
                  <span className="text-xs text-muted-foreground">
                    {[product?.sku, product?.unit].filter(Boolean).join(" · ")}
                    {extra && ` · ${extra}`}
                  </span>
                </div>
                <Field id={`${idPrefix}-qty-${l.key}`} label={quantityLabel} error={lineError(i, "quantity") ?? lineError(i, "countedQuantity")} className="sm:w-32">
                  <Input
                    id={`${idPrefix}-qty-${l.key}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={l.quantity}
                    disabled={disabled}
                    onChange={(e) => update(l.key, { quantity: e.target.value })}
                    aria-invalid={Boolean(lineError(i, "quantity"))}
                    className="h-11 sm:h-9"
                  />
                </Field>
                {withCost && (
                  <Field id={`${idPrefix}-cost-${l.key}`} label="Giá vốn/đv" error={lineError(i, "unitCost")} className="sm:w-40">
                    <MoneyInput
                      id={`${idPrefix}-cost-${l.key}`}
                      value={l.unitCost}
                      disabled={disabled}
                      onValueChange={(v) => update(l.key, { unitCost: v })}
                      placeholder={product?.costPrice ? formatMoneyDigits(String(product.costPrice)) : "0"}
                      aria-invalid={Boolean(lineError(i, "unitCost"))}
                      className="h-11 sm:h-9"
                    />
                  </Field>
                )}
                {withCost && (
                  <FieldAction className="sm:w-28">
                    <span className="tabular flex items-center text-sm font-medium sm:h-9 sm:justify-end">
                      {formatMoney(Math.max(0, Number(l.quantity) || 0) * Math.max(0, Number(l.unitCost) || 0))}
                    </span>
                  </FieldAction>
                )}
                <FieldAction className="shrink-0 self-end sm:self-auto">
                  <Button type="button" variant="ghost" size="icon-sm" className="size-9" aria-label="Bỏ dòng" disabled={disabled} onClick={() => onChange(lines.filter((x) => x.key !== l.key))}>
                    <Trash2 aria-hidden />
                  </Button>
                </FieldAction>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Label htmlFor={`${idPrefix}-add`} className="shrink-0 text-sm font-normal text-muted-foreground">
          Thêm sản phẩm
        </Label>
        <SearchSelect
          id={`${idPrefix}-add`}
          value={null}
          onChange={(id) => {
            const product = products.find((p) => p.id === id);
            if (product) onChange([...lines, newProductLine(id, "1", withCost && product.costPrice ? String(product.costPrice) : "")]);
          }}
          options={remaining.map((p) => ({ value: p.id, label: p.sku ? `${p.name} · ${p.sku}` : p.name, meta: hint?.(p.id) ?? undefined, muted: true }))}
          placeholder="Chọn sản phẩm"
          searchPlaceholder="Tìm sản phẩm hoặc mã…"
          listLabel="Sản phẩm"
          disabled={disabled || remaining.length === 0}
          triggerClassName="border-dashed text-muted-foreground sm:max-w-md"
          triggerContent={
            <>
              <Plus className="size-4 shrink-0" aria-hidden />
              <span className="line-clamp-1 flex-1">{products.length === 0 ? "Chưa có sản phẩm theo dõi kho" : remaining.length === 0 ? "Đã thêm hết" : "Chọn sản phẩm"}</span>
            </>
          }
        />
      </div>
    </fieldset>
  );
}

/** "Tồn 12 hộp" cho gợi ý dưới tên sản phẩm. */
export function stockHint(levels: { catalogItemId: string; quantity: number; unit: string | null }[] | undefined, catalogItemId: string): string | null {
  const level = levels?.find((l) => l.catalogItemId === catalogItemId);
  if (!level) return null;
  return `Tồn ${formatQty(level.quantity)}${level.unit ? ` ${level.unit}` : ""}`;
}
