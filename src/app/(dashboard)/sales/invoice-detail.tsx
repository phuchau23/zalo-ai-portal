"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  BadgePercent,
  Ban,
  Banknote,
  CircleAlert,
  CircleCheck,
  CircleDollarSign,
  CreditCard,
  ExternalLink,
  HandCoins,
  Landmark,
  LoaderCircle,
  Pencil,
  QrCode,
  Receipt,
  RotateCcw,
  Send,
  TicketPercent,
  UserRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { CopyButton } from "@/components/common/copy-button";
import { Field } from "@/components/common/field";
import { IconTile } from "@/components/common/icon-tile";
import { MoneyInput } from "@/components/common/money-input";
import { InvoiceStatusBadge } from "@/components/common/status-pill";
import { PersonAvatar } from "@/components/common/person-avatar";
import { ErrorState } from "@/components/common/states";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogFooter, WideDialogHeader } from "@/components/common/wide-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/session/session-provider";
import { call, type ApiResult } from "@/lib/api/call";
import { api, type Invoice, type StaffMember, type TransferQr, type Wallet as WalletInfo } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { hasPermission } from "@/lib/crm";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  invoiceStatusOf,
  lineKindLabel,
  lockedInvoiceActions,
  lockedInvoiceActionsHint,
  nextInvoiceActions,
  paymentMethodLabel,
  paymentMethods,
  refundMethods,
  type InvoiceAction,
  type PaymentMethod,
} from "@/lib/sales";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { InvoiceEditorDialog } from "./invoice-editor";

/** Biểu tượng theo hình thức thu/hoàn tiền (chỉ trang trí, tên hình thức luôn hiện bên cạnh). */
const methodIcons: Record<string, LucideIcon> = { cash: Banknote, transfer: Landmark, card: CreditCard, wallet: Wallet, refund: RotateCcw };

/**
 * Chi tiết hóa đơn: dòng, giảm giá, tổng, thanh toán, thu tiền, mã QR chuyển khoản, phiếu thu, hủy, hoàn tiền.
 * Tự tải theo `invoiceId`; sửa dòng (khi chưa thu) mở lại hộp thoại soạn hóa đơn.
 */
export function InvoiceDetailDialog({ invoiceId, onClose, onChanged }: { invoiceId: string; onClose: () => void; onChanged?: () => void }) {
  const { me } = useSession();
  const permissions = { canVoid: hasPermission(me.currentTenant, "void_invoice"), canRefund: hasPermission(me.currentTenant, "refund") };
  const { data, problem, reload } = useApiData(() => call(() => api.GET("/invoices/{invoiceId}", { params: { path: { invoiceId } } })));
  const staff = useApiData(() => call(() => api.GET("/staff", { params: { query: { includeInactive: true } } })));
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);

  const inv = data ?? null;
  const amounts = inv ? { total: inv.total, due: inv.due, paidAmount: inv.paidAmount } : undefined;
  const actions = inv ? nextInvoiceActions(inv.status, permissions, amounts) : [];
  const can = (a: InvoiceAction) => actions.includes(a);
  // Hủy / hoàn tiền mà trạng thái cho phép nhưng thiếu quyền: nút mờ + câu giải thích ở chân hộp (không ẩn hẳn).
  const locked = inv ? lockedInvoiceActions(inv.status, permissions, amounts) : [];
  const lockedHint = lockedInvoiceActionsHint(locked);
  const status = inv ? invoiceStatusOf(inv.status) : null;

  function changed() {
    reload();
    onChanged?.();
  }

  async function act(request: () => Promise<ApiResult<unknown>>): Promise<boolean> {
    setActionProblem(null);
    setBusy(true);
    const result = await request();
    setBusy(false);
    if (!result.ok) setActionProblem(result.problem);
    changed();
    return result.ok;
  }

  const closeZero = () => act(() => call(() => api.POST("/invoices/{invoiceId}/close-zero", { params: { path: { invoiceId } } })));

  // Liquid Glass (chủ dự án 2026-12-01: "UI xấu, làm đẹp hơn, liquid glass"). Hai tấm kính: trái = tờ hóa đơn (các dòng + cộng tiền + giảm giá
  // thu gọn + ghi chú); phải = Thu tiền (số còn phải thu thật to, hình thức, số tiền, nút thu) hoặc "đã thu đủ", rồi các lần thu. Bỏ dải 3 ô
  // Tổng / Đã thu / Còn phải thu phía trên (lặp lại phần cộng tiền). Thao tác phụ (sửa, phiếu thu, hoàn, hủy) ở chân hộp.
  // Chân hộp luôn có nút Đóng ở cuối (chủ dự án 2026-12-11: hóa đơn đã thu đủ chỉ còn "Phiếu thu", phải tìm dấu X mới thoát).
  const canPay = can("pay");

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <WideDialogContent size="xl" glass>
        {problem && !data ? (
          <>
            <WideDialogHeader>
              <DialogTitle className="text-lg font-semibold">Hóa đơn</DialogTitle>
              <DialogDescription>Không tải được chi tiết.</DialogDescription>
            </WideDialogHeader>
            <WideDialogBody>
              <ErrorState problem={problem} onRetry={reload} />
            </WideDialogBody>
          </>
        ) : !inv || !status ? (
          <>
            <WideDialogHeader>
              <DialogTitle className="text-lg font-semibold">Hóa đơn</DialogTitle>
              <DialogDescription>Đang tải chi tiết...</DialogDescription>
            </WideDialogHeader>
            <WideDialogBody className="glass-backdrop">
              <div role="status" aria-label="Đang tải hóa đơn" className="skeleton h-64 rounded-[1.375rem]" />
            </WideDialogBody>
          </>
        ) : (
          <>
            <WideDialogHeader
              aside={
                inv.contactId ? (
                  <Link
                    href={`/customers/${inv.contactId}`}
                    className="glass-pill flex min-h-11 min-w-0 items-center gap-2.5 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <PersonAvatar name={inv.contactName ?? "Khách"} size="sm" />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-semibold">{inv.contactName ?? "Khách"}</span>
                      {inv.contactPhone && <span className="text-muted-foreground tabular"> · {inv.contactPhone}</span>}
                    </span>
                    <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                ) : (
                  <p className="glass-pill flex min-h-11 items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm text-muted-foreground">
                    <span className="flex size-8 items-center justify-center rounded-full bg-foreground/[0.06]" aria-hidden>
                      <UserRound className="size-4" />
                    </span>
                    Khách lẻ (không lưu hồ sơ)
                  </p>
                )
              }
            >
              <div className="flex items-center gap-3.5">
                <IconTile icon={Receipt} variant="solid" size="lg" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <DialogTitle className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[1.375rem] leading-tight font-semibold tracking-tight tabular">{inv.number}</span>
                    <InvoiceStatusBadge status={inv.status} />
                  </DialogTitle>
                  <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular">
                    <span>{inv.branchName}</span>
                    <span>· Lập lúc {formatDateTime(inv.issuedAt)}</span>
                    {inv.paidAt && <span className="text-success">· Thu đủ lúc {formatDateTime(inv.paidAt)}</span>}
                  </DialogDescription>
                </div>
              </div>
            </WideDialogHeader>

            {/* auto-rows-max: thân hộp có chiều cao cố định, tấm có overflow-hidden thì hàng lưới "auto" bị ép thấp hơn nội dung → tấm
                dưới đè lên tấm trên (thấy trên điện thoại 2026-12-01). Hàng luôn cao đúng nội dung, thân hộp tự cuộn. */}
            <WideDialogBody className="glass-backdrop grid auto-rows-max content-start gap-4 px-4 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-5">
              {(actionProblem || inv.voidReason) && (
                <div className="flex flex-col gap-2 lg:col-span-full">
                  {actionProblem && (
                    <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
                      <CircleAlert className="size-4 shrink-0" aria-hidden />
                      {problemMessage(actionProblem)}
                    </p>
                  )}
                  {inv.voidReason && (
                    <p className="glass-pill rounded-2xl px-4 py-2.5 text-sm">
                      <span className="font-medium text-destructive">Lý do hủy:</span> {inv.voidReason}
                      {inv.voidedAt && <span className="text-muted-foreground"> · {formatDateTime(inv.voidedAt)}</span>}
                    </p>
                  )}
                </div>
              )}

              <ReceiptSheet invoice={inv} staff={staff.data ?? []} canDiscount={can("discount")} busy={busy} onChanged={changed} />

              <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
                {canPay ? (
                  <PaymentForm key={`${inv.due}-${inv.paidAmount}`} invoice={inv} busy={busy} onDone={changed} onQr={() => setQrOpen(true)} />
                ) : (
                  <SettledPanel invoice={inv} />
                )}
                <Payments invoice={inv} />
              </div>
            </WideDialogBody>

            <WideDialogFooter note={lockedHint && <span id="inv-locked-hint">{lockedHint}</span>}>
              <div className="flex flex-wrap gap-2 max-sm:[&>*]:flex-auto" role="group" aria-label="Thao tác">
                {can("edit") && (
                  <Button size="sm" variant="outline" className="glass-pill h-11 border-0 sm:h-9" disabled={busy} onClick={() => setEditing(true)}>
                    <Pencil aria-hidden />
                    Sửa dòng
                  </Button>
                )}
                {can("close_zero") && (
                  <Button size="sm" className="h-11 sm:h-9" disabled={busy} onClick={() => void closeZero()}>
                    <CircleCheck aria-hidden />
                    Chốt (0 đ)
                  </Button>
                )}
                {can("receipt") && (
                  <Button size="sm" variant="outline" className="glass-pill h-11 border-0 sm:h-9" disabled={busy} onClick={() => setReceiptOpen(true)}>
                    <Receipt aria-hidden />
                    Phiếu thu
                  </Button>
                )}
                {(can("refund") || locked.includes("refund")) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="glass-pill h-11 border-0 sm:h-9"
                    disabled={busy || !can("refund")}
                    aria-describedby={can("refund") ? undefined : "inv-locked-hint"}
                    onClick={() => setRefundOpen(true)}
                  >
                    <RotateCcw aria-hidden />
                    Hoàn tiền
                  </Button>
                )}
                {(can("void") || locked.includes("void")) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-11 text-destructive hover:bg-destructive/10 hover:text-destructive sm:h-9"
                    disabled={busy || !can("void")}
                    aria-describedby={can("void") ? undefined : "inv-locked-hint"}
                    onClick={() => setVoidOpen(true)}
                  >
                    <Ban aria-hidden />
                    Hủy hóa đơn
                  </Button>
                )}
                <Button size="sm" variant="outline" className="glass-pill h-11 border-0 sm:h-9" disabled={busy} onClick={onClose}>
                  <X aria-hidden />
                  Đóng
                </Button>
              </div>
            </WideDialogFooter>
          </>
        )}

        {inv && editing && (
          <InvoiceEditorDialog
            mode={{ kind: "edit", invoice: inv }}
            onClose={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              changed();
            }}
          />
        )}
        {inv && qrOpen && <TransferQrDialog invoiceId={inv.id} amount={inv.due} onClose={() => setQrOpen(false)} />}
        {inv && receiptOpen && <ReceiptDialog invoiceId={inv.id} hasContact={Boolean(inv.contactId)} onClose={() => setReceiptOpen(false)} onSent={changed} />}
        {inv && voidOpen && <VoidDialog invoiceId={inv.id} number={inv.number} onClose={() => setVoidOpen(false)} onDone={changed} />}
        {inv && refundOpen && <RefundDialog invoice={inv} onClose={() => setRefundOpen(false)} onDone={changed} />}
      </WideDialogContent>
    </Dialog>
  );
}

/**
 * Tờ hóa đơn (tấm kính trái): các dòng → cộng tiền (tạm tính, giảm, voucher, Tổng, đã thu/hoàn) → giảm giá thu gọn ("＋ Giảm giá / voucher",
 * bấm mới mở — hiếm dùng nên không mở sẵn) → ghi chú.
 */
function ReceiptSheet({
  invoice: inv,
  staff,
  canDiscount,
  busy,
  onChanged,
}: {
  invoice: Invoice;
  staff: StaffMember[];
  canDiscount: boolean;
  busy: boolean;
  onChanged: () => void;
}) {
  const [discountOpen, setDiscountOpen] = useState(false);
  const performer = (id: string | null) => (id ? (staff.find((s) => s.id === id)?.displayName ?? "(đã nghỉ)") : null);
  const row = (label: string, value: number) => (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular">{formatMoney(value)}</dd>
    </div>
  );
  const hasDiscount = inv.discountAmount > 0 || Boolean(inv.voucherCode);

  return (
    <section aria-label="Hóa đơn" className="glass-sheet flex min-w-0 flex-col self-start overflow-hidden">
      <div className="flex items-baseline justify-between gap-3 px-5 pt-4 pb-1">
        <h3 className="text-sm font-semibold">Các dòng</h3>
        <span className="text-xs text-muted-foreground tabular">{inv.lines.length} dòng</span>
      </div>
      {/* Máy tính: hóa đơn nhiều dòng thì danh sách tự cuộn, phần cộng tiền bên dưới luôn thấy. */}
      <ul className="scrollbar-thin flex flex-col px-5 lg:max-h-[max(12rem,calc(100svh-34rem))] lg:overflow-y-auto">
        {inv.lines.map((l, i) => {
          const who = performer(l.performerStaffId);
          return (
            <li key={l.id} className="flex items-start gap-3 border-b border-dashed border-foreground/10 py-3 last:border-b-0">
              <span className="glass-pill mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-muted-foreground tabular" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-pretty">{l.description}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  {lineKindLabel(l.kind)}
                  {who && (
                    <span className="inline-flex items-center gap-1">
                      · <PersonAvatar name={who} size="xs" /> {who}
                    </span>
                  )}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold tabular">{formatMoney(l.lineTotal)}</p>
                <p className="text-xs text-muted-foreground tabular">
                  {l.quantity} × {formatMoney(l.unitPrice)}
                  {l.discount > 0 && <span className="text-destructive"> − {formatMoney(l.discount)}</span>}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mx-5 border-t border-dashed border-foreground/15" aria-hidden />
      <dl className="flex flex-col gap-1.5 px-5 pt-3 pb-4 text-sm">
        {row("Tạm tính", inv.subtotal)}
        {inv.discountAmount > 0 && (
          <div className="flex items-center justify-between gap-3 text-destructive">
            <dt>
              Giảm giá
              {inv.discountReason && <span className="text-xs text-muted-foreground"> · {inv.discountReason}</span>}
            </dt>
            <dd className="tabular">− {formatMoney(inv.discountAmount)}</dd>
          </div>
        )}
        {inv.voucherAmount > 0 && (
          <div className="flex items-center justify-between gap-3 text-destructive">
            <dt>
              Voucher <span className="font-mono text-xs">{inv.voucherCode}</span>
            </dt>
            <dd className="tabular">− {formatMoney(inv.voucherAmount)}</dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <dt className="font-semibold">Tổng</dt>
          <dd className="num-display text-2xl tabular">{formatMoney(inv.total)}</dd>
        </div>
        {inv.paidAmount > 0 && row("Đã thu", inv.paidAmount)}
        {inv.refundedAmount > 0 && row("Đã hoàn", inv.refundedAmount)}
      </dl>

      {canDiscount && (
        <div className="border-t border-foreground/[0.07] px-5 py-3">
          {discountOpen ? (
            <DiscountForm invoice={inv} busy={busy} onDone={onChanged} onClose={() => setDiscountOpen(false)} />
          ) : (
            <button
              type="button"
              onClick={() => setDiscountOpen(true)}
              className="glass-pill inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-10"
            >
              {/* Chủ dự án 2026-12-01 không tìm thấy chỗ nhập mã (dòng chữ mờ trông như ghi chú) → nút viên rõ ràng, chữ "Nhập mã voucher" đứng đầu. */}
              <TicketPercent className="size-4" aria-hidden />
              {hasDiscount ? "Sửa mã voucher / giảm giá" : "Nhập mã voucher / giảm giá"}
            </button>
          )}
        </div>
      )}

      {inv.note && (
        <div className="border-t border-foreground/[0.07] px-5 py-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">Ghi chú</p>
          <p className="mt-0.5 whitespace-pre-wrap">{inv.note}</p>
        </div>
      )}
    </section>
  );
}

/** Tấm phải khi không còn thu tiền: đã thu đủ / đã hủy / đã hoàn — một con số lớn. */
function SettledPanel({ invoice: inv }: { invoice: Invoice }) {
  const voided = inv.status === "void";
  const refunded = inv.status === "refunded";
  const settled = inv.due <= 0;
  const Icon = voided ? Ban : settled ? CircleCheck : CircleDollarSign;
  return (
    <section className="glass-sheet flex flex-col gap-1 p-5">
      <p className={cn("flex items-center gap-1.5 text-xs font-semibold", voided ? "text-muted-foreground" : settled ? "text-success" : "text-warning")}>
        <Icon className="size-3.5" aria-hidden />
        {voided ? "Hóa đơn đã hủy" : refunded ? "Đã hoàn tiền" : settled ? "Đã thu đủ" : "Còn phải thu"}
      </p>
      <p className={cn("num-display text-[2.75rem] leading-none tabular", voided && "text-muted-foreground line-through decoration-2")}>
        {formatMoney(voided ? inv.total : settled ? inv.paidAmount : inv.due)}
      </p>
      <p className="text-xs text-muted-foreground tabular">{inv.paidAt ? `Thu đủ lúc ${formatDateTime(inv.paidAt)}` : `Tổng ${formatMoney(inv.total)}`}</p>
    </section>
  );
}

function Payments({ invoice }: { invoice: Invoice }) {
  if (invoice.payments.length === 0) return null;
  return (
    <section className="glass-sheet flex flex-col overflow-hidden">
      <h3 className="px-5 pt-4 pb-1 text-sm font-semibold">Các lần thu</h3>
      <ul className="flex flex-col px-5 pb-2 text-sm">
        {invoice.payments.map((p) => {
          const Icon = methodIcons[p.method] ?? Banknote;
          const refund = p.method === "refund";
          return (
            <li key={p.id} className="flex items-center gap-3 border-b border-dashed border-foreground/10 py-2.5 last:border-b-0">
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-xl", refund ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success")} aria-hidden>
                <Icon className="size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{paymentMethodLabel(p.method)}</span>
                <span className="truncate text-xs text-muted-foreground tabular">
                  {formatDateTime(p.receivedAt)}
                  {p.reference && ` · ${p.reference}`}
                </span>
              </span>
              <span className={cn("tabular shrink-0 font-semibold", refund ? "text-destructive" : "text-success")}>
                {refund ? "− " : "+ "}
                {formatMoney(Math.abs(p.amount))}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DiscountForm({ invoice, busy, onDone, onClose }: { invoice: Invoice; busy: boolean; onDone: () => void; onClose: () => void }) {
  const [amount, setAmount] = useState(String(invoice.discountAmount || ""));
  const [reason, setReason] = useState(invoice.discountReason ?? "");
  const [voucherCode, setVoucherCode] = useState(invoice.voucherCode ?? "");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [saved, setSaved] = useState(false);
  const errors = problem?.fieldErrors ?? {};

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    setSaved(false);
    const result = await call(() =>
      api.POST("/invoices/{invoiceId}/discount", {
        params: { path: { invoiceId: invoice.id } },
        body: { amount: Math.max(0, Math.trunc(Number(amount) || 0)), reason: reason.trim() || null, voucherCode: voucherCode.trim() || null },
      }),
    );
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    setSaved(true);
    onDone();
  }

  const message = problem ? (problem.status === 403 ? "Giảm vượt mức cho phép, cần chủ duyệt." : problemMessage(problem)) : null;

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 py-1" aria-label="Mã voucher và giảm giá">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          <BadgePercent className="size-4" aria-hidden />
          Mã voucher / giảm giá
        </h3>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Đóng phần giảm giá" onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="inv-voucher" label="Mã voucher" error={errors.voucherCode}>
          <Input
            id="inv-voucher"
            value={voucherCode}
            maxLength={40}
            disabled={saving || busy}
            onChange={(e) => {
              setVoucherCode(e.target.value.toUpperCase());
              setSaved(false);
            }}
            autoComplete="off"
            aria-invalid={Boolean(errors.voucherCode)}
            className="h-11 font-mono uppercase sm:h-9"
          />
        </Field>
        <Field id="inv-discount" label="Giảm (đ)" error={errors.amount}>
          <MoneyInput
            id="inv-discount"
            value={amount}
            disabled={saving || busy}
            onValueChange={(v) => {
              setAmount(v);
              setSaved(false);
            }}
            aria-invalid={Boolean(errors.amount)}
            className="h-11 sm:h-9"
          />
        </Field>
      </div>
      <Field id="inv-discount-reason" label="Lý do giảm" error={errors.reason}>
        <Input
          id="inv-discount-reason"
          value={reason}
          maxLength={200}
          disabled={saving || busy}
          onChange={(e) => {
            setReason(e.target.value);
            setSaved(false);
          }}
          placeholder="Khách quen, khuyến mãi tháng..."
          aria-invalid={Boolean(errors.reason)}
          className="h-11 sm:h-9"
        />
      </Field>
      {message && !Object.keys(errors).length && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" className="h-11 sm:h-9" disabled={saving || busy}>
          {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
          {saving ? "Đang áp dụng..." : "Áp dụng"}
        </Button>
        {saved && (
          <span role="status" className="inline-flex items-center gap-1.5 text-sm text-success">
            <CircleCheck className="size-4" aria-hidden />
            Đã áp dụng
          </span>
        )}
      </div>
    </form>
  );
}

/**
 * Tấm Thu tiền (tấm kính phải, việc chính của hộp): số còn phải thu thật to → hình thức (4 ô, chữ không xuống dòng) → số tiền (nút "Thu đủ")
 * → mã tham chiếu chỉ khi chuyển khoản / thẻ → nút thu ngang tấm.
 */
function PaymentForm({ invoice, busy, onDone, onQr }: { invoice: Invoice; busy: boolean; onDone: () => void; onQr: () => void }) {
  // Component được gắn `key` theo số còn phải thu, nên mặc định tự đặt lại sau giảm giá / mỗi lần thu.
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amount, setAmount] = useState(String(invoice.due));
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const errors = problem?.fieldErrors ?? {};

  const wallet = useApiData<WalletInfo | null>(() =>
    invoice.contactId ? call(() => api.GET("/contacts/{contactId}/wallet", { params: { path: { contactId: invoice.contactId as string } } })) : Promise.resolve({ ok: true, data: null }),
  );

  const methods = paymentMethods.filter((m) => m.value !== "wallet" || invoice.contactId);
  const needsReference = method === "transfer" || method === "card";
  const amountValue = Number(amount) || 0;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    const result = await call(() =>
      api.POST("/invoices/{invoiceId}/payments", {
        params: { path: { invoiceId: invoice.id } },
        body: { method, amount: Math.max(0, Math.trunc(amountValue)), reference: needsReference ? reference.trim() || null : null },
      }),
    );
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    setReference("");
    onDone();
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="glass-sheet flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <HandCoins className="size-3.5" aria-hidden />
          Còn phải thu
        </p>
        <p className="num-display text-[2.75rem] leading-none tracking-tight tabular">{formatMoney(invoice.due)}</p>
        <p className="text-xs text-muted-foreground tabular">
          Tổng {formatMoney(invoice.total)}
          {invoice.paidAmount > 0 && ` · đã thu ${formatMoney(invoice.paidAmount)}`}
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Hình thức</legend>
        <RadioGroup value={method} onValueChange={(v) => setMethod(v as PaymentMethod)} disabled={saving || busy} className="grid grid-cols-2 gap-2">
          {methods.map((m) => {
            const Icon = methodIcons[m.value] ?? Banknote;
            const selected = method === m.value;
            return (
              <Label
                key={m.value}
                htmlFor={`pay-${m.value}`}
                className={cn(
                  "glass-pill flex min-h-14 cursor-pointer items-center gap-2 rounded-2xl px-2.5 py-2 text-sm sm:gap-2.5 sm:px-3 font-normal transition-[background-color,outline-color] duration-150 hover:bg-card has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                  selected ? "bg-card outline-2 -outline-offset-2 outline-foreground" : "outline-transparent",
                )}
              >
                {/* sr-only! (quan trọng): lớp gốc của RadioGroupItem có relative + size-4 + border, đè sr-only thường → còn chừa 1 ô trống. */}
                <RadioGroupItem id={`pay-${m.value}`} value={m.value} className="sr-only!" />
                <span
                  className={cn("flex size-8 shrink-0 sm:size-9 items-center justify-center rounded-xl transition-colors", selected ? "bg-foreground text-background" : "bg-foreground/[0.06] text-foreground/70")}
                  aria-hidden
                >
                  <Icon className="size-4" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium whitespace-nowrap">{m.label}</span>
                  {m.value === "wallet" && (
                    <span className="truncate text-xs text-muted-foreground">
                      {wallet.data ? `Số dư ${formatMoney(wallet.data.balance)}` : wallet.problem ? "Không tải được số dư" : "Đang tải số dư..."}
                    </span>
                  )}
                </span>
              </Label>
            );
          })}
        </RadioGroup>
      </fieldset>

      <Field id="pay-amount" label="Số tiền" error={errors.amount}>
        <MoneyInput
          id="pay-amount"
          value={amount}
          disabled={saving || busy}
          onValueChange={setAmount}
          aria-invalid={Boolean(errors.amount)}
          className="h-12 pr-9 text-lg font-semibold"
        />
      </Field>
      {amountValue !== invoice.due && (
        <button
          type="button"
          onClick={() => setAmount(String(invoice.due))}
          disabled={saving || busy}
          className="glass-pill -mt-2 inline-flex min-h-9 w-fit cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Thu đủ <span className="tabular">{formatMoney(invoice.due)}</span>
        </button>
      )}

      {needsReference && (
        <Field id="pay-ref" label="Mã tham chiếu" hint={method === "card" ? "4 số cuối thẻ (không bắt buộc)." : "Số giao dịch (không bắt buộc)."} error={errors.reference}>
          <Input id="pay-ref" value={reference} maxLength={100} disabled={saving || busy} onChange={(e) => setReference(e.target.value)} className="h-11 sm:h-10" />
        </Field>
      )}

      {problem && !Object.keys(errors).length && (
        <p role="alert" className="text-sm text-destructive">
          {problemMessage(problem)}
        </p>
      )}

      <div className="flex flex-col gap-2 pt-1">
        <Button type="submit" className="h-12 w-full rounded-full text-base font-semibold" disabled={saving || busy || !(amountValue > 0)}>
          {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
          {saving ? "Đang ghi..." : `Thu ${formatMoney(amountValue)}`}
        </Button>
        {method === "transfer" && (
          <Button type="button" variant="outline" className="glass-pill h-11 w-full rounded-full border-0" disabled={saving || busy} onClick={onQr}>
            <QrCode aria-hidden />
            Mã QR chuyển khoản
          </Button>
        )}
      </div>
    </form>
  );
}

/** Mã VietQR cho số còn phải thu; BE sinh ảnh PNG từ tài khoản ngân hàng đã cài. */
function TransferQrDialog({ invoiceId, amount, onClose }: { invoiceId: string; amount: number; onClose: () => void }) {
  const { data, problem, reload } = useApiData<TransferQr>(() =>
    call(() => api.GET("/invoices/{invoiceId}/transfer-qr", { params: { path: { invoiceId }, query: { amount } } })),
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mã QR chuyển khoản</DialogTitle>
          <DialogDescription>Khách quét bằng ứng dụng ngân hàng; số tiền và nội dung đã điền sẵn.</DialogDescription>
        </DialogHeader>
        {problem ? (
          problem.code === "no_bank_account" ? (
            <Alert>
              <Wallet aria-hidden />
              <AlertDescription>
                Chưa cài tài khoản ngân hàng nhận chuyển khoản.{" "}
                <Link href="/settings/payments" className="font-medium text-primary underline-offset-4 hover:underline">
                  Cài ở Cài đặt → Thanh toán
                </Link>
                .
              </AlertDescription>
            </Alert>
          ) : (
            <ErrorState problem={problem} onRetry={reload} />
          )
        ) : !data ? (
          <div role="status" aria-label="Đang tạo mã QR" className="skeleton mx-auto size-64 rounded-3xl" />
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="relative rounded-3xl bg-brand-gradient p-[3px] shadow-glow">
              <div className="flex flex-col items-center gap-2 rounded-[calc(1.5rem-3px)] bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- ảnh base64 do BE sinh, không qua tối ưu ảnh */}
                <img src={`data:image/png;base64,${data.pngBase64}`} alt={`Mã QR chuyển ${formatMoney(data.amount)}`} className="size-60 rounded-xl" />
              </div>
            </div>
            <p className="text-center">
              <span className="block text-xs text-muted-foreground">Số tiền</span>
              <span className="text-2xl font-bold tracking-tight tabular">{formatMoney(data.amount)}</span>
            </p>
            <dl className="grid w-full grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-2xl border bg-muted/30 p-3 text-sm">
              <dt className="text-muted-foreground">Ngân hàng</dt>
              <dd>{data.bankName}</dd>
              <dt className="text-muted-foreground">Số tài khoản</dt>
              <dd className="font-mono">{data.accountNo}</dd>
              <dt className="text-muted-foreground">Chủ tài khoản</dt>
              <dd className="font-medium">{data.accountName}</dd>
              <dt className="text-muted-foreground">Nội dung</dt>
              <dd className="font-mono break-all">{data.purpose}</dd>
            </dl>
            <CopyButton text={data.payload} label="Chép mã QR (chuỗi)" />
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" className="h-11 sm:h-9" onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Xem trước phiếu thu (chữ) và gửi cho khách qua kênh chat đang kết nối. */
function ReceiptDialog({ invoiceId, hasContact, onClose, onSent }: { invoiceId: string; hasContact: boolean; onClose: () => void; onSent: () => void }) {
  const { data, problem, reload } = useApiData(() => call(() => api.GET("/invoices/{invoiceId}/receipt", { params: { path: { invoiceId } } })));
  const [sending, setSending] = useState(false);
  const [sendProblem, setSendProblem] = useState<ApiProblem | null>(null);
  const [outcome, setOutcome] = useState<"sent" | "no_channel" | null>(null);

  async function send() {
    setSending(true);
    setSendProblem(null);
    const result = await call(() => api.POST("/invoices/{invoiceId}/receipt/send", { params: { path: { invoiceId } } }));
    setSending(false);
    if (!result.ok) return setSendProblem(result.problem);
    setOutcome(result.data.sent ? "sent" : "no_channel");
    if (result.data.sent) onSent();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !sending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Phiếu thu</DialogTitle>
          <DialogDescription>Nội dung gửi cho khách qua Zalo (hoặc kênh chat khác đã kết nối).</DialogDescription>
        </DialogHeader>
        {problem ? (
          <ErrorState problem={problem} onRetry={reload} />
        ) : !data ? (
          <div role="status" aria-label="Đang tải phiếu thu" className="skeleton h-40 rounded-2xl" />
        ) : (
          <pre className="scrollbar-thin max-h-72 overflow-auto rounded-2xl border border-dashed bg-muted/30 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap">
            {data.text}
          </pre>
        )}
        {sendProblem && (
          <p role="alert" className="text-sm text-destructive">
            {problemMessage(sendProblem)}
          </p>
        )}
        {outcome === "sent" && (
          <p role="status" className="flex items-center gap-1.5 text-sm text-success">
            <CircleCheck className="size-4" aria-hidden />
            Đã gửi phiếu thu cho khách.
          </p>
        )}
        {outcome === "no_channel" && (
          <p role="status" className="text-sm text-warning">
            Khách chưa có kênh chat, không gửi được. Bạn có thể chép nội dung gửi tay.
          </p>
        )}
        <DialogFooter className="sm:justify-between">
          {data && <CopyButton text={data.text} label="Chép nội dung" />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-11 sm:h-9" disabled={sending} onClick={onClose}>
              Đóng
            </Button>
            <Button type="button" className="h-11 sm:h-9" disabled={sending || !data || !hasContact} title={!hasContact ? "Khách lẻ không có kênh chat" : undefined} onClick={() => void send()}>
              {sending ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Send aria-hidden />}
              {sending ? "Đang gửi..." : "Gửi phiếu thu"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function VoidDialog({ invoiceId, number, onClose, onDone }: { invoiceId: string; number: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  async function submit() {
    setBusy(true);
    setProblem(null);
    const result = await call(() => api.POST("/invoices/{invoiceId}/void", { params: { path: { invoiceId } }, body: { reason: reason.trim() } }));
    setBusy(false);
    if (!result.ok) return setProblem(result.problem);
    onDone();
    onClose();
  }

  return (
    <AlertDialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hủy hóa đơn {number}?</AlertDialogTitle>
          <AlertDialogDescription>
            Tiền đã thu sẽ được ghi hoàn lại, sản phẩm đã bán trả về kho, gói liệu trình chưa dùng bị thu hồi. Hóa đơn có gói đã dùng buổi thì không hủy được —
            hãy hoàn tiền một phần.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field id="void-reason" label="Lý do hủy" error={problem?.fieldErrors.reason}>
          <Textarea id="void-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(problem?.fieldErrors.reason)} />
        </Field>
        {problem && !problem.fieldErrors.reason && (
          <p role="alert" className="text-sm text-destructive">
            {problemMessage(problem)}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Giữ hóa đơn</AlertDialogCancel>
          <Button variant="destructive" disabled={busy || !reason.trim()} onClick={() => void submit()}>
            {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {busy ? "Đang hủy..." : "Hủy hóa đơn"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RefundDialog({ invoice, onClose, onDone }: { invoice: Invoice; onClose: () => void; onDone: () => void }) {
  const max = invoice.paidAmount - invoice.refundedAmount;
  const [amount, setAmount] = useState(String(max));
  const [method, setMethod] = useState<"cash" | "transfer" | "wallet">("cash");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const errors = problem?.fieldErrors ?? {};

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    const result = await call(() =>
      api.POST("/invoices/{invoiceId}/refund", {
        params: { path: { invoiceId: invoice.id } },
        body: { amount: Math.max(0, Math.trunc(Number(amount) || 0)), method, reason: reason.trim() },
      }),
    );
    setBusy(false);
    if (!result.ok) return setProblem(result.problem);
    onDone();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hoàn tiền {invoice.number}</DialogTitle>
          <DialogDescription>Đã thu {formatMoney(invoice.paidAmount)}; tối đa hoàn {formatMoney(max)}.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="refund-amount" label="Số tiền hoàn" error={errors.amount}>
              <MoneyInput
                id="refund-amount"
                value={amount}
                disabled={busy}
                onValueChange={setAmount}
                aria-invalid={Boolean(errors.amount)}
                className="h-11 sm:h-9"
              />
            </Field>
            <Field id="refund-method" label="Hoàn bằng" error={errors.method}>
              <Select value={method} onValueChange={(v) => setMethod(v as typeof method)} disabled={busy}>
                <SelectTrigger id="refund-method" className="h-11 w-full sm:h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {refundMethods
                    .filter((m) => m.value !== "wallet" || invoice.contactId)
                    .map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field id="refund-reason" label="Lý do" error={errors.reason}>
            <Textarea id="refund-reason" rows={2} maxLength={500} value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(errors.reason)} />
          </Field>
          {problem && !Object.keys(errors).length && (
            <p role="alert" className="text-sm text-destructive">
              {problemMessage(problem)}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11 sm:h-9" disabled={busy} onClick={onClose}>
              Đóng
            </Button>
            <Button type="submit" className="h-11 sm:h-9" disabled={busy || !reason.trim() || !(Number(amount) > 0)}>
              {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {busy ? "Đang hoàn..." : "Hoàn tiền"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
