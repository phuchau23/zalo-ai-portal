"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert, CircleCheck, LoaderCircle, Package, Plus, Scissors, Trash2 } from "lucide-react";
import { Field } from "@/components/common/field";
import { IconTile } from "@/components/common/icon-tile";
import { SectionHeader } from "@/components/common/page-header";
import { SearchSelect } from "@/components/common/search-select";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { call } from "@/lib/api/call";
import { api, type Consumable } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { useApiData } from "@/lib/use-api-data";
import type { InventoryContext } from "./inventory-page";

/** Mỗi sản phẩm chỉ một dòng nên `productId` là khóa. */
type Row = { productId: string; quantity: string };

function toRows(items: Consumable[]): Row[] {
  return items.map((c) => ({ productId: c.productId, quantity: String(c.quantityPerSession) }));
}

/** Định mức tiêu hao: mỗi dịch vụ dùng bao nhiêu sản phẩm/vật tư một buổi; hoàn thành lịch hẹn thì tự trừ kho. */
export function ConsumablesSection({ ctx }: { ctx: InventoryContext }) {
  const { products, canEdit } = ctx;
  const services = useApiData(() => call(() => api.GET("/catalog", { params: { query: { kind: "service", includeInactive: false } } })));
  const [serviceId, setServiceId] = useState("");

  return (
    <div className="surface flex max-w-3xl flex-col gap-5 rounded-2xl p-4 sm:p-6">
      <SectionHeader icon={Scissors} title="Định mức vật tư theo dịch vụ" description="Mỗi buổi dịch vụ dùng bao nhiêu sản phẩm; hoàn thành lịch hẹn là kho tự trừ." />
      {services.problem && !services.data ? (
        <ErrorState problem={services.problem} onRetry={services.reload} />
      ) : (
        <Field id="cs-service" label="Dịch vụ" hint="Chọn dịch vụ để xem hoặc đặt định mức vật tư mỗi buổi.">
          <SearchSelect
            id="cs-service"
            value={serviceId || null}
            onChange={setServiceId}
            options={(services.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
            placeholder={services.data ? "Chọn dịch vụ" : "Đang tải..."}
            searchPlaceholder="Tìm dịch vụ…"
            listLabel="Dịch vụ"
            disabled={!services.data}
            triggerClassName="sm:h-10 sm:max-w-md"
          />
        </Field>
      )}

      {services.data && services.data.length === 0 && <EmptyState icon={Scissors} title="Chưa có dịch vụ" description="Thêm dịch vụ trong Danh mục trước." compact />}

      {serviceId && <ConsumablesEditor key={serviceId} serviceId={serviceId} ctx={ctx} canEdit={canEdit} products={products} />}
    </div>
  );
}

function ConsumablesEditor({ serviceId, ctx, canEdit, products }: { serviceId: string; ctx: InventoryContext; canEdit: boolean; products: InventoryContext["products"] }) {
  const { data, problem, reload } = useApiData(() => call(() => api.GET("/inventory/consumables/{serviceId}", { params: { path: { serviceId } } })));
  // Chưa sửa gì → hiện theo dữ liệu BE; sửa rồi → giữ bản nháp cho tới khi lưu (lưu xong đặt lại null để lấy bản mới).
  const [edited, setEdited] = useState<Row[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveProblem, setSaveProblem] = useState<ApiProblem | null>(null);
  const [saved, setSaved] = useState(false);

  const rows = edited ?? (data ? toRows(data) : null);
  const current = rows ?? [];
  const setRows = (next: (rs: Row[]) => Row[]) => {
    setEdited(next(current));
    setSaved(false);
  };
  const remaining = products.filter((p) => !current.some((r) => r.productId === p.id));
  const update = (productId: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.productId === productId ? { ...r, ...patch } : r)));
  const valid = current.every((r) => Number(r.quantity) > 0);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setSaveProblem(null);
    const result = await call(() =>
      api.PUT("/inventory/consumables/{serviceId}", {
        params: { path: { serviceId } },
        body: { items: current.map((r) => ({ productId: r.productId, quantityPerSession: Number(r.quantity) || 0 })) },
      }),
    );
    setSaving(false);
    if (!result.ok) return setSaveProblem(result.problem);
    setSaved(true);
    setEdited(null);
    reload();
  }

  if (problem && !data) return <ErrorState problem={problem} onRetry={reload} />;
  if (!rows) return <div role="status" aria-label="Đang tải định mức" className="skeleton h-24 rounded-xl" />;

  const errors = saveProblem?.fieldErrors ?? {};

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      {saveProblem && !Object.keys(errors).length && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>{problemMessage(saveProblem)}</AlertDescription>
        </Alert>
      )}
      {current.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">Dịch vụ này chưa có định mức. {canEdit ? "Thêm sản phẩm bên dưới." : ""}</p>
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {current.map((r, i) => {
            const product = products.find((p) => p.id === r.productId);
            return (
              <li key={r.productId} className="flex items-end gap-3 p-3">
                <IconTile icon={Package} size="sm" className="mb-1" />
                <div className="flex min-w-0 flex-1 flex-col pb-1.5">
                  <span className="truncate text-sm font-medium">{product?.name ?? "(sản phẩm không còn theo dõi kho)"}</span>
                  {product?.unit && <span className="text-xs text-muted-foreground">Đơn vị: {product.unit}</span>}
                </div>
                <Field id={`cs-qty-${r.productId}`} label="Mỗi buổi" error={errors[`items[${i}].quantityPerSession`]} className="w-32">
                  <Input
                    id={`cs-qty-${r.productId}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={r.quantity}
                    disabled={!canEdit || saving}
                    onChange={(e) => update(r.productId, { quantity: e.target.value })}
                    aria-invalid={Boolean(errors[`items[${i}].quantityPerSession`])}
                    className="h-11 sm:h-9"
                  />
                </Field>
                {canEdit && (
                  <Button type="button" variant="ghost" size="icon-sm" className="mb-0.5 size-9 shrink-0" aria-label="Bỏ" disabled={saving} onClick={() => setRows((rs) => rs.filter((x) => x.productId !== r.productId))}>
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Label htmlFor="cs-add" className="shrink-0 text-sm font-normal text-muted-foreground">
            Thêm sản phẩm
          </Label>
          <SearchSelect
            id="cs-add"
            value={null}
            onChange={(id) => setRows((rs) => [...rs, { productId: id, quantity: "1" }])}
            options={remaining.map((p) => ({ value: p.id, label: p.name, meta: p.unit ?? undefined, muted: true }))}
            placeholder="Chọn sản phẩm / vật tư"
            searchPlaceholder="Tìm sản phẩm / vật tư…"
            listLabel="Sản phẩm / vật tư"
            disabled={saving || remaining.length === 0}
            triggerClassName="border-dashed text-muted-foreground sm:max-w-md"
            triggerContent={
              <>
                <Plus className="size-4 shrink-0" aria-hidden />
                <span className="line-clamp-1 flex-1">
                  {products.length === 0 ? "Chưa có sản phẩm theo dõi kho" : remaining.length === 0 ? "Đã thêm hết" : "Chọn sản phẩm / vật tư"}
                </span>
              </>
            }
          />
        </div>
      )}

      {canEdit && (
        <div className="flex items-center gap-3">
          <Button type="submit" className="h-11 sm:h-9" disabled={saving || !valid}>
            {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {saving ? "Đang lưu..." : "Lưu định mức"}
          </Button>
          {saved && (
            <span role="status" className="inline-flex items-center gap-1.5 text-sm text-success">
              <CircleCheck className="size-4" aria-hidden />
              Đã lưu
            </span>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Khi lịch hẹn chuyển sang &quot;Hoàn thành&quot;, kho của chi nhánh {ctx.branches.find((b) => b.id === ctx.branchId)?.name ?? "đó"} trừ đúng định mức này.</p>
    </form>
  );
}
