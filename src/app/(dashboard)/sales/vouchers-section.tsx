"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CircleAlert, Eye, LoaderCircle, Lock, Plus, Ticket, TicketPercent } from "lucide-react";
import { Field } from "@/components/common/field";
import { MoneyInput } from "@/components/common/money-input";
import { IconTile } from "@/components/common/icon-tile";
import { ErrorState, LoadingRows } from "@/components/common/states";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogFooter, WideDialogHeader, WideDialogSection } from "@/components/common/wide-dialog";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { call } from "@/lib/api/call";
import { api, type SaveVoucherRequest, type Voucher } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { dateToIso, emptyToNull, isoToDateInput, normalizeCode, parseOptionalInt } from "@/lib/crm";
import { formatMoney } from "@/lib/format";
import { voucherIsUsable, voucherValueLabel, type VoucherKind } from "@/lib/sales";
import { useApiData, useNow } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";

/** Mã voucher hiện như một tấm vé nhỏ (viền nét đứt): còn dùng được thì màu chính, hết/tắt thì xám. */
const ticketClass = "inline-flex min-h-7 items-center gap-1.5 rounded-lg border border-dashed px-2.5 font-mono text-[13px] font-semibold tracking-wide pointer-coarse:min-h-11";
const ticketLive = "border-primary/40 bg-primary/[0.06] text-primary";
const ticketDead = "border-border bg-muted/60 text-muted-foreground";

/**
 * Mã giảm giá: danh sách + tạo/sửa. Sửa cần quyền "Quản lý danh mục bán".
 * Chủ dự án 2026-12-01: thẻ đầu mục + ô trống mỗi cái một nút "Thêm voucher" → lặp, xấu. Nay đúng MỘT nút tạo trên màn:
 * - chưa có mã nào → một khối trống có vé mẫu (cho thấy voucher trông thế nào) + nút "Tạo voucher đầu tiên", không có thanh đầu mục;
 * - đã có mã → thanh gọn (đếm theo trạng thái + công tắc "Hiện mã đã tắt" khi có mã tắt + nút Thêm voucher) rồi bảng;
 * - có mã nhưng đều đã tắt → một dòng nhắc bật công tắc, không thêm nút tạo thứ hai.
 */
export function VouchersSection({ canEdit }: { canEdit: boolean }) {
  const { data, problem, loading, reload } = useApiData(() => call(() => api.GET("/vouchers", { params: { query: { includeInactive: true } } })));
  const [includeInactive, setIncludeInactive] = useState(false);
  const [dialog, setDialog] = useState<{ voucher: Voucher | null } | null>(null);
  const now = useNow(60_000);

  const rows = useMemo(() => (data ?? []).filter((v) => includeInactive || v.isActive), [data, includeInactive]);
  const counts = useMemo(() => {
    const all = data ?? [];
    const usable = all.filter((v) => v.isActive && voucherIsUsable(v, now)).length;
    const inactive = all.filter((v) => !v.isActive).length;
    return { usable, inactive, ended: all.length - usable - inactive };
  }, [data, now]);
  const openNew = () => setDialog({ voucher: null });

  return (
    <div className="flex flex-col gap-4">
      {problem && !data ? (
        <ErrorState problem={problem} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingRows rows={3} columns={4} label="Đang tải voucher" />
      ) : !data || data.length === 0 ? (
        <VoucherEmpty canEdit={canEdit} onCreate={openNew} />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular" aria-live="polite">
                <span>
                  <span className="font-semibold">{counts.usable}</span> mã đang dùng được
                </span>
                {counts.ended > 0 && <span className="text-muted-foreground">· {counts.ended} hết hạn / hết lượt</span>}
                {counts.inactive > 0 && <span className="text-muted-foreground">· {counts.inactive} đã tắt</span>}
              </p>
              {counts.inactive > 0 && (
                <Label htmlFor="voucher-inactive" className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-normal text-muted-foreground sm:min-h-0">
                  <Switch id="voucher-inactive" checked={includeInactive} onCheckedChange={setIncludeInactive} />
                  Hiện mã đã tắt
                </Label>
              )}
            </div>
            {canEdit && (
              <Button className="h-11 sm:h-9" onClick={openNew}>
                <Plus aria-hidden />
                Thêm voucher
              </Button>
            )}
          </div>

          {!canEdit && (
            <Alert>
              <Lock aria-hidden />
              <AlertDescription>Bạn chỉ xem được voucher. Cần quyền &quot;Quản lý danh mục bán&quot; để thêm hoặc sửa.</AlertDescription>
            </Alert>
          )}

          {rows.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed bg-card/60 px-5 py-5 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-muted-foreground">
                Cả <span className="tabular">{counts.inactive}</span> mã đều đã tắt nên không dùng được khi thu tiền.
              </p>
              <Button variant="outline" size="sm" className="h-11 sm:h-8" onClick={() => setIncludeInactive(true)}>
                <Eye aria-hidden />
                Xem mã đã tắt
              </Button>
            </div>
          ) : (
            <VoucherTable rows={rows} canEdit={canEdit} now={now} onOpen={(v) => setDialog({ voucher: v })} />
          )}
        </>
      )}

      {dialog && (
        <VoucherDialog
          voucher={dialog.voucher}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

/**
 * Chưa có mã nào: khối trống căn trái (design.md § Trạng thái trống) + một vé mẫu ghi rõ "Ví dụ" để chủ DN hình dung voucher là gì —
 * giảm bao nhiêu, mã khách đọc cho thu ngân, điều kiện. Không phải số liệu thật.
 */
function VoucherEmpty({ canEdit, onCreate }: { canEdit: boolean; onCreate: () => void }) {
  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-dashed bg-card/60 p-5 sm:p-7 md:flex-row md:items-center md:gap-10">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
        <IconTile icon={TicketPercent} size="md" />
        <div className="flex flex-col gap-1.5">
          <h2 className="font-display text-xl leading-snug font-semibold text-balance">Chưa có voucher nào</h2>
          <p className="max-w-md text-sm text-pretty text-muted-foreground">
            Tạo mã giảm theo % hoặc số tiền. Khi thu tiền, thu ngân nhập mã vào hóa đơn, hệ thống tự kiểm hạn dùng, đơn tối thiểu và số lượt.
          </p>
        </div>
        {canEdit ? (
          <Button className="mt-1 h-11 sm:h-10" onClick={onCreate}>
            <Plus aria-hidden />
            Tạo voucher đầu tiên
          </Button>
        ) : (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" aria-hidden />
            Cần quyền &quot;Quản lý danh mục bán&quot; để tạo voucher.
          </p>
        )}
      </div>
      <SampleTicket />
    </div>
  );
}

/** Vé mẫu: phần giá trị (nền bơ) | vạch cắt đứt + hai khuyết tròn | mã + điều kiện. Chỉ để minh họa, ẩn với trình đọc màn hình. */
function SampleTicket() {
  return (
    <figure className="flex w-full max-w-sm shrink-0 flex-col gap-2 self-center md:w-80" aria-hidden>
      <div className="ticket-notch flex min-h-28 overflow-hidden rounded-2xl bg-card shadow-card [--notch-x:36%]">
        <div className="flex w-[36%] flex-col items-center justify-center gap-0.5 bg-tint-butter px-2">
          <span className="num-display text-[2rem] leading-none">−10%</span>
          <span className="text-[11px] font-medium text-foreground/70">tối đa 100k</span>
        </div>
        <div className="flex flex-1 flex-col justify-center gap-1.5 border-l-2 border-dashed border-foreground/15 px-4">
          <span className="font-mono text-sm font-semibold tracking-wider">KHACHQUEN</span>
          <span className="text-xs text-muted-foreground">Đơn từ 500.000 đ</span>
          <span className="text-xs text-muted-foreground">Hạn đến 31/12 · còn 20 lượt</span>
        </div>
      </div>
      <figcaption className="text-center text-xs text-muted-foreground">Ví dụ</figcaption>
    </figure>
  );
}

/** "dd/mm/yyyy" theo giờ máy (hạn voucher chỉ có ngày từ 2026-12-01). */
function voucherDate(iso: string): string {
  const [y, m, d] = isoToDateInput(iso).split("-");
  return `${d}/${m}/${y}`;
}

function validityLabel(v: Voucher): string {
  if (v.validFrom && v.validTo) return `${voucherDate(v.validFrom)} → ${voucherDate(v.validTo)}`;
  if (v.validTo) return `Đến ${voucherDate(v.validTo)}`;
  if (v.validFrom) return `Từ ${voucherDate(v.validFrom)}`;
  return "Không giới hạn";
}

function VoucherStatus({ voucher: v, usable }: { voucher: Voucher; usable: boolean }) {
  return !v.isActive ? <Badge variant="secondary">Đã tắt</Badge> : usable ? <Badge variant="success">Dùng được</Badge> : <Badge variant="warning">Hết hạn / hết lượt</Badge>;
}

/** Bảng mã. Điện thoại: chỉ 2 cột Mã + Giảm, trạng thái và số lượt hiện ngay dưới mã (trước đây 2 cột cuối bị cắt khỏi màn). */
function VoucherTable({ rows, canEdit, now, onOpen }: { rows: Voucher[]; canEdit: boolean; now: number; onOpen: (v: Voucher) => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Mã</TableHead>
            <TableHead>Giảm</TableHead>
            <TableHead className="hidden sm:table-cell">Tối thiểu</TableHead>
            <TableHead className="hidden md:table-cell">Hiệu lực</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Đã dùng</TableHead>
            <TableHead className="hidden sm:table-cell">Trạng thái</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((v) => {
            const usable = voucherIsUsable(v, now);
            const used = `${v.usedCount}${v.maxUses !== null ? ` / ${v.maxUses}` : ""}`;
            return (
              <TableRow key={v.id} className={cn(canEdit && "cursor-pointer", !v.isActive && "text-muted-foreground")} onClick={() => canEdit && onOpen(v)}>
                <TableCell>
                  {canEdit ? (
                    <button
                      type="button"
                      className={cn(ticketClass, usable && v.isActive ? ticketLive : ticketDead, "cursor-pointer focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none")}
                      onClick={() => onOpen(v)}
                    >
                      <Ticket className="size-3.5" aria-hidden />
                      {v.code}
                    </button>
                  ) : (
                    <span className={cn(ticketClass, usable && v.isActive ? ticketLive : ticketDead)}>
                      <Ticket className="size-3.5" aria-hidden />
                      {v.code}
                    </span>
                  )}
                  {v.note && <div className="mt-1 max-w-56 truncate text-xs text-muted-foreground">{v.note}</div>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground sm:hidden">
                    <VoucherStatus voucher={v} usable={usable} />
                    <span className="tabular">Đã dùng {used}</span>
                  </div>
                </TableCell>
                <TableCell className="tabular font-semibold">{voucherValueLabel(v)}</TableCell>
                <TableCell className="tabular hidden sm:table-cell">{v.minTotal > 0 ? formatMoney(v.minTotal) : "—"}</TableCell>
                <TableCell className="tabular hidden text-xs md:table-cell">{validityLabel(v)}</TableCell>
                <TableCell className="tabular hidden text-right sm:table-cell">{used}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  <VoucherStatus voucher={v} usable={usable} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

type Form = {
  code: string;
  kind: VoucherKind;
  value: string;
  maxDiscount: string;
  minTotal: string;
  validFrom: string;
  validTo: string;
  maxUses: string;
  isActive: boolean;
  note: string;
};

function VoucherDialog({ voucher, onClose, onSaved }: { voucher: Voucher | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Form>({
    code: voucher?.code ?? "",
    kind: voucher?.kind === "amount" ? "amount" : "percent",
    value: voucher ? String(voucher.value) : "",
    maxDiscount: voucher?.maxDiscount ? String(voucher.maxDiscount) : "",
    minTotal: voucher ? String(voucher.minTotal) : "0",
    validFrom: isoToDateInput(voucher?.validFrom),
    validTo: isoToDateInput(voucher?.validTo),
    maxUses: voucher?.maxUses ? String(voucher.maxUses) : "",
    isActive: voucher?.isActive ?? true,
    note: voucher?.note ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const errors = problem?.fieldErrors ?? {};
  const update = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    const body: SaveVoucherRequest = {
      code: normalizeCode(form.code),
      kind: form.kind,
      value: Math.max(0, Math.trunc(Number(form.value) || 0)),
      maxDiscount: form.kind === "percent" ? parseOptionalInt(form.maxDiscount) : null,
      minTotal: Math.max(0, Math.trunc(Number(form.minTotal) || 0)),
      // Hạn voucher chỉ cần ngày: từ 0h ngày đầu đến hết ngày cuối (chủ dự án 2026-12-01, bỏ chọn giờ phút).
      validFrom: dateToIso(form.validFrom, "start"),
      validTo: dateToIso(form.validTo, "end"),
      maxUses: parseOptionalInt(form.maxUses),
      isActive: form.isActive,
      note: emptyToNull(form.note),
    };
    const result = voucher
      ? await call(() => api.PUT("/vouchers/{voucherId}", { params: { path: { voucherId: voucher.id } }, body }))
      : await call(() => api.POST("/vouchers", { body }));
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
  }

  const p = "vch";
  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      {/* Máy tính: 2 cột Mức giảm (+ công tắc bật) · Điều kiện (+ ghi chú), nút lưu ở chân hộp đứng yên (chủ dự án yêu cầu 2026-11-29:
          hộp dọc phải cuộn → xấu). Điện thoại: sheet trượt từ dưới lên, một cột. */}
      <WideDialogContent size="md">
        <WideDialogHeader>
          <DialogTitle className="text-lg font-semibold">{voucher ? `Sửa voucher ${voucher.code}` : "Thêm voucher"}</DialogTitle>
          <DialogDescription className="text-pretty">Nhân viên nhập mã này vào hóa đơn; hệ thống tự kiểm hạn, lượt dùng và giá trị tối thiểu.</DialogDescription>
        </WideDialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
          <WideDialogBody className="grid content-start gap-x-8 gap-y-6 sm:grid-cols-2">
            {problem && !Object.keys(errors).length && (
              <Alert variant="destructive" className="sm:col-span-full">
                <CircleAlert aria-hidden />
                <AlertDescription>{problemMessage(problem)}</AlertDescription>
              </Alert>
            )}
            <WideDialogSection title="Mức giảm">
              <Field id={`${p}-code`} label="Mã" hint="Chữ in hoa, số, gạch ngang." error={errors.code}>
                <Input
                  id={`${p}-code`}
                  value={form.code}
                  required
                  maxLength={40}
                  disabled={saving}
                  onChange={(e) => update({ code: e.target.value.toUpperCase() })}
                  onBlur={() => update({ code: normalizeCode(form.code) })}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.code)}
                  className="h-11 font-mono uppercase sm:h-9"
                />
              </Field>
              <Field id={`${p}-kind`} label="Kiểu giảm" error={errors.kind}>
                <Select value={form.kind} onValueChange={(v) => update({ kind: v as VoucherKind })} disabled={saving}>
                  <SelectTrigger id={`${p}-kind`} className="h-11 w-full sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Theo phần trăm</SelectItem>
                    <SelectItem value="amount">Số tiền cố định</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field id={`${p}-value`} label={form.kind === "percent" ? "Giảm (%)" : "Giảm (đ)"} error={errors.value}>
                {form.kind === "percent" ? (
                  <Input
                    id={`${p}-value`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    step={1}
                    value={form.value}
                    required
                    disabled={saving}
                    onChange={(e) => update({ value: e.target.value })}
                    aria-invalid={Boolean(errors.value)}
                    className="h-11 sm:h-9"
                  />
                ) : (
                  <MoneyInput
                    id={`${p}-value`}
                    value={form.value}
                    required
                    disabled={saving}
                    onValueChange={(v) => update({ value: v })}
                    aria-invalid={Boolean(errors.value)}
                    className="h-11 sm:h-9"
                  />
                )}
              </Field>
              {form.kind === "percent" && (
                <Field id={`${p}-max`} label="Giảm tối đa (đ)" hint="Trống = không giới hạn." error={errors.maxDiscount}>
                  <MoneyInput
                    id={`${p}-max`}
                    value={form.maxDiscount}
                    disabled={saving}
                    onValueChange={(v) => update({ maxDiscount: v })}
                    aria-invalid={Boolean(errors.maxDiscount)}
                    className="h-11 sm:h-9"
                  />
                </Field>
              )}
              <Label htmlFor={`${p}-active`} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-normal sm:min-h-9">
                <Switch id={`${p}-active`} checked={form.isActive} disabled={saving} onCheckedChange={(v) => update({ isActive: v })} />
                <span className="font-medium">Đang bật</span>
              </Label>
            </WideDialogSection>
            <WideDialogSection title="Điều kiện">
              <Field id={`${p}-min`} label="Hóa đơn tối thiểu (đ)" error={errors.minTotal}>
                <MoneyInput
                  id={`${p}-min`}
                  value={form.minTotal}
                  disabled={saving}
                  onValueChange={(v) => update({ minTotal: v })}
                  aria-invalid={Boolean(errors.minTotal)}
                  className="h-11 sm:h-9"
                />
              </Field>
              <Field id={`${p}-uses`} label="Số lượt tối đa" hint="Trống = không giới hạn." error={errors.maxUses}>
                <Input
                  id={`${p}-uses`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={form.maxUses}
                  disabled={saving}
                  onChange={(e) => update({ maxUses: e.target.value })}
                  aria-invalid={Boolean(errors.maxUses)}
                  className="h-11 sm:h-9"
                />
              </Field>
              <Field id={`${p}-from`} label="Hiệu lực từ ngày" hint="Trống = dùng được ngay." error={errors.validFrom}>
                <DateInput id={`${p}-from`} clearable value={form.validFrom} disabled={saving} onChange={(value) => update({ validFrom: value })} aria-invalid={Boolean(errors.validFrom)} className="h-11 sm:h-9" />
              </Field>
              <Field id={`${p}-to`} label="Đến hết ngày" hint="Trống = không hết hạn." error={errors.validTo}>
                <DateInput
                  id={`${p}-to`}
                  clearable
                  value={form.validTo}
                  min={form.validFrom || undefined}
                  disabled={saving}
                  onChange={(value) => update({ validTo: value })}
                  aria-invalid={Boolean(errors.validTo)}
                  className="h-11 sm:h-9"
                />
              </Field>
              <Field id={`${p}-note`} label="Ghi chú" error={errors.note}>
                <Textarea id={`${p}-note`} rows={2} maxLength={500} value={form.note} disabled={saving} onChange={(e) => update({ note: e.target.value })} />
              </Field>
            </WideDialogSection>
          </WideDialogBody>
          <WideDialogFooter>
            <Button type="button" variant="outline" className="h-11 sm:h-9" disabled={saving} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" className="h-11 sm:h-9" disabled={saving || !form.code.trim() || form.value.trim() === ""}>
              {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {saving ? "Đang lưu..." : voucher ? "Lưu" : "Thêm voucher"}
            </Button>
          </WideDialogFooter>
        </form>
      </WideDialogContent>
    </Dialog>
  );
}
