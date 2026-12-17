"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, CircleAlert, Coins, Ellipsis, Layers, LoaderCircle, Minus, Plus, Receipt, Wallet, type LucideIcon } from "lucide-react";
import { describedBy, Field } from "@/components/common/field";
import { MoneyInput } from "@/components/common/money-input";
import { InvoiceStatusBadge } from "@/components/common/status-pill";
import { IconTile } from "@/components/common/icon-tile";
import { SessionMeter } from "@/components/common/session-meter";
import { ErrorState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateInput } from "@/components/ui/date-input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/session/session-provider";
import { call, type ApiResult } from "@/lib/api/call";
import { api, type CustomerPackage, type InvoiceSummary, type Wallet as WalletInfo } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { dateToIso, hasPermission, isoToDateInput } from "@/lib/crm";
import { customerDebt, formatDay } from "@/lib/customers";
import { formatDateTime, formatMoney } from "@/lib/format";
import { paymentView, SESSION_ADJUST_MAX, sessionAdjustView, type PackagePayment } from "@/lib/packages";
import { packageStatusActions, packageStatusOf, walletKindLabel } from "@/lib/sales";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { ContactPicker, type ContactChoice } from "../../appointments/contact-picker";
import { InvoiceDetailDialog } from "../../sales/invoice-detail";

/**
 * Dữ liệu của một mục, do trang hồ sơ tải một lần rồi chia cho cả dải tóm tắt đầu trang lẫn mục bên dưới (chủ dự án 2026-12-01: hồ sơ
 * phải nhìn một phát biết lịch tới, gói còn mấy buổi, thẻ còn bao nhiêu, nợ không).
 */
export type SectionData<T> = { data?: T; problem?: ApiProblem; reload: () => void };

/** Ngày mua / hạn gói: chỉ ngày "dd/mm/yyyy". */
const dateOnly = (iso: string) => formatDay(isoToDateInput(iso));

/**
 * Gói liệu trình của khách: số buổi còn (số lớn) + mỗi buổi một ô (đã dùng = mực), hạn, gia hạn, chuyển nhượng, lịch sử dùng buổi.
 * Bảo lưu / Hủy gói (ít dùng, Hủy là thao tác nguy hiểm) nằm trong nút "⋯"; gói đang bảo lưu thì "Kích hoạt lại" hiện ngoài.
 */
export function CustomerPackagesSection({ state }: { state: SectionData<CustomerPackage[]> }) {
  const { me } = useSession();
  const canManage = hasPermission(me.currentTenant, "manage_catalog");
  const { data, problem, reload } = state;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const [adjusting, setAdjusting] = useState<CustomerPackage | null>(null);
  const [transferring, setTransferring] = useState<CustomerPackage | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function act(id: string, request: () => Promise<ApiResult<unknown>>) {
    setActionProblem(null);
    setBusyId(id);
    const result = await request();
    setBusyId(null);
    if (!result.ok) setActionProblem(result.problem);
    reload();
  }

  function setStatus(p: CustomerPackage, status: "active" | "paused" | "cancelled") {
    if (status === "cancelled" && !window.confirm(`Hủy gói "${p.name}"? Buổi còn lại sẽ không dùng được nữa.`)) return;
    void act(p.id, () => call(() => api.PATCH("/customer-packages/{packageId}/status", { params: { path: { packageId: p.id } }, body: { status } })));
  }

  const rows = [...(data ?? [])].sort((a, b) => Number(b.status === "active") - Number(a.status === "active") || b.createdAt.localeCompare(a.createdAt));
  const activeCount = rows.filter((p) => p.status === "active").length;

  return (
    <section id="packages" aria-labelledby="packages-title" className="surface flex scroll-mt-6 flex-col gap-4 rounded-2xl p-5">
      <CardTitle id="packages-title" icon={Layers} aside={rows.length > 0 ? `${activeCount} gói còn hiệu lực` : undefined}>
        Gói liệu trình
      </CardTitle>
      {actionProblem && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {problemMessage(actionProblem)}
        </p>
      )}
      {problem && !data ? (
        <ErrorState problem={problem} onRetry={reload} />
      ) : !data ? (
        <div role="status" aria-label="Đang tải gói" className="skeleton h-24 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyLine icon={Layers}>Khách chưa mua gói nào. Bán gói bằng một hóa đơn ở trang Bán hàng (ô Thêm dòng → nhóm Gói liệu trình).</EmptyLine>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {rows.map((p) => {
            const st = packageStatusOf(p.status);
            const busy = busyId === p.id;
            const open = expanded === p.id;
            const live = p.status === "active";
            const actions = packageStatusActions(p.status);
            const inline = actions.filter((a) => a.status === "active");
            const menu = actions.filter((a) => a.status !== "active");
            return (
              <li key={p.id} className={cn("flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4", !live && "bg-muted/30")}>
                <div className="flex items-start gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <p className="font-semibold text-pretty">{p.name}</p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <Badge variant={st.variant}>{st.label}</Badge>
                      <span className="tabular">{p.expiresAt ? `Hạn đến ${dateOnly(p.expiresAt)}` : "Không giới hạn hạn dùng"}</span>
                    </div>
                  </div>
                  <p className="shrink-0 text-right leading-none">
                    <span className={cn("num-display text-[2rem]", !live && "text-muted-foreground")}>{p.remaining}</span>
                    <span className="tabular text-sm text-muted-foreground">/{p.totalSessions}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">buổi còn lại</span>
                  </p>
                </div>
                <SessionMeter used={p.usedSessions} total={p.totalSessions} live={live} />
                <p className="tabular text-xs text-muted-foreground">
                  Đã dùng {p.usedSessions}/{p.totalSessions} buổi · Mua {formatMoney(p.pricePaid)} ngày {dateOnly(p.createdAt)}
                </p>
                <PackagePaymentNote payment={p.payment} onCollect={setPayingInvoiceId} />
                <div className="flex flex-wrap items-center gap-2">
                  {inline.map((a) => (
                    <Button key={a.status} size="sm" className="h-11 rounded-full sm:h-8" disabled={busy} onClick={() => setStatus(p, a.status)}>
                      {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
                      {a.label}
                    </Button>
                  ))}
                  {canManage && (live || p.status === "paused" || p.status === "expired" || p.status === "exhausted") && (
                    <Button size="sm" variant="outline" className="h-11 rounded-full sm:h-8" disabled={busy} onClick={() => setAdjusting(p)}>
                      Gia hạn / sửa
                    </Button>
                  )}
                  {canManage && (live || p.status === "paused") && (
                    <Button size="sm" variant="outline" className="h-11 rounded-full sm:h-8" disabled={busy} onClick={() => setTransferring(p)}>
                      Chuyển nhượng
                    </Button>
                  )}
                  {p.usedSessions > 0 && (
                    <Button size="sm" variant="ghost" className="h-11 rounded-full sm:h-8" onClick={() => setExpanded(open ? null : p.id)} aria-expanded={open}>
                      {open ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                      Lịch sử dùng buổi
                    </Button>
                  )}
                  {menu.length > 0 && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon-sm" variant="ghost" className="ml-auto size-11 rounded-full sm:size-8" disabled={busy} aria-label={`Thao tác khác cho gói ${p.name}`}>
                          <Ellipsis aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-40">
                        {menu.map((a) => (
                          <DropdownMenuItem
                            key={a.status}
                            variant={a.status === "cancelled" ? "destructive" : "default"}
                            className="min-h-10 cursor-pointer"
                            onSelect={() => setStatus(p, a.status)}
                          >
                            {a.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
                {open && <Redemptions packageId={p.id} />}
              </li>
            );
          })}
        </ul>
      )}

      {adjusting && (
        <AdjustPackageDialog
          pkg={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={() => {
            setAdjusting(null);
            reload();
          }}
        />
      )}
      {transferring && (
        <TransferPackageDialog
          pkg={transferring}
          onClose={() => setTransferring(null)}
          onSaved={() => {
            setTransferring(null);
            reload();
          }}
        />
      )}
      {payingInvoiceId && <InvoiceDetailDialog invoiceId={payingInvoiceId} onClose={() => setPayingInvoiceId(null)} onChanged={reload} />}
    </section>
  );
}

/**
 * Tiền của gói (2026-12-02: khách trả góp vẫn có gói): còn nợ → khung cam "Còn nợ 8.000.000 đ · HĐ #11: đã thu 5.000.000 đ / 13.000.000 đ"
 * + nút Thu tiếp (mở hộp hóa đơn ngay tại hồ sơ); đã thu đủ → một dòng xám.
 */
function PackagePaymentNote({ payment, onCollect }: { payment: PackagePayment | null | undefined; onCollect: (invoiceId: string) => void }) {
  const view = paymentView(payment);
  if (!view || !payment) return null;
  if (!view.owing) {
    return <p className="tabular text-xs text-muted-foreground">{view.headline} · {view.detail}</p>;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-warning/25 bg-warning/[0.07] px-3 py-2">
      <p className="flex min-w-0 flex-col text-xs">
        <span className="tabular text-sm font-semibold text-warning">{view.headline}</span>
        <span className="tabular text-muted-foreground">{view.detail}</span>
      </p>
      <Button size="sm" variant="outline" className="h-11 rounded-full sm:h-8" onClick={() => onCollect(payment.invoiceId)}>
        <Coins aria-hidden />
        Thu tiếp
      </Button>
    </div>
  );
}


function Redemptions({ packageId }: { packageId: string }) {
  const { data, problem, reload } = useApiData(() => call(() => api.GET("/customer-packages/{packageId}/redemptions", { params: { path: { packageId } } })));
  const staff = useApiData(() => call(() => api.GET("/staff", { params: { query: { includeInactive: true } } })));
  if (problem && !data) return <ErrorState problem={problem} onRetry={reload} />;
  if (!data) return <div role="status" aria-label="Đang tải" className="skeleton h-10 rounded-lg" />;
  if (data.length === 0) return <p className="text-sm text-muted-foreground">Chưa dùng buổi nào.</p>;
  return (
    <ol className="flex flex-col divide-y divide-border/70 rounded-lg border border-border/70 bg-muted/30 text-sm">
      {[...data]
        .sort((a, b) => b.at.localeCompare(a.at))
        .map((r, i) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5">
            <span className="w-8 text-muted-foreground">#{data.length - i}</span>
            <span className="tabular">{formatDateTime(r.at)}</span>
            {r.staffMemberId && <span className="text-muted-foreground">{staff.data?.find((s) => s.id === r.staffMemberId)?.displayName ?? ""}</span>}
            {r.appointmentId && <span className="text-xs text-muted-foreground">từ lịch hẹn</span>}
          </li>
        ))}
    </ol>
  );
}

/**
 * Gia hạn / sửa gói (chủ dự án 2026-12-11): nhập số buổi THÊM / BỚT (nút − +), không gõ lại tổng — trước đây ô "Tổng số buổi" làm chủ DN gõ
 * 10 → 15 → 20 tưởng là cộng thêm. Hiện tình trạng hiện tại và câu xem trước "Sau khi lưu: còn X / tổng Y buổi". BE vẫn nhận `totalSessions`.
 */
function AdjustPackageDialog({ pkg, onClose, onSaved }: { pkg: CustomerPackage; onClose: () => void; onSaved: () => void }) {
  const [deltaText, setDeltaText] = useState("");
  // Hạn gói chỉ cần ngày (dùng được đến hết ngày đó) — chủ dự án 2026-12-01, bỏ chọn giờ phút.
  const [expiresAt, setExpiresAt] = useState(() => isoToDateInput(pkg.expiresAt));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const errors = problem?.fieldErrors ?? {};
  const view = sessionAdjustView(pkg, deltaText);
  const deltaError = view.error ?? errors.totalSessions;

  function step(by: number) {
    const next = Math.min(SESSION_ADJUST_MAX, Math.max(-view.maxRemove, view.delta + by));
    setDeltaText(next > 0 ? `+${next}` : String(next));
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (view.error) return;
    setSaving(true);
    setProblem(null);
    const result = await call(() =>
      api.PATCH("/customer-packages/{packageId}", { params: { path: { packageId: pkg.id } }, body: { totalSessions: view.total, expiresAt: dateToIso(expiresAt, "end") } }),
    );
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gia hạn / sửa gói</DialogTitle>
          <DialogDescription>{pkg.name}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
          <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
            Hiện tại: đã dùng <strong>{pkg.usedSessions}</strong> · còn <strong>{view.maxRemove}</strong> / tổng {pkg.totalSessions} buổi
          </p>
          <Field
            id="pkg-delta"
            label="Thêm / bớt buổi"
            hint={view.maxRemove ? `Số dương là thêm, số âm là bớt (bớt tối đa ${view.maxRemove} buổi).` : "Số dương là thêm buổi."}
            error={deltaError}
          >
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 shrink-0 sm:size-9"
                aria-label="Bớt 1 buổi"
                disabled={saving || view.delta <= -view.maxRemove}
                onClick={() => step(-1)}
              >
                <Minus aria-hidden />
              </Button>
              <Input
                id="pkg-delta"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={deltaText}
                disabled={saving}
                onChange={(e) => setDeltaText(e.target.value)}
                aria-invalid={Boolean(deltaError)}
                aria-describedby={`${describedBy("pkg-delta", deltaError, true)} pkg-preview`}
                className="h-11 w-24 text-center text-base font-semibold sm:h-9"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 shrink-0 sm:size-9"
                aria-label="Thêm 1 buổi"
                disabled={saving || view.delta >= SESSION_ADJUST_MAX}
                onClick={() => step(1)}
              >
                <Plus aria-hidden />
              </Button>
            </div>
          </Field>
          {/* Luôn gắn trong trang để trình đọc màn hình đọc câu xem trước mỗi lần đổi; lúc đang lỗi thì ẩn (câu lỗi đã nói đủ). */}
          <p
            id="pkg-preview"
            aria-live="polite"
            className={cn(
              "rounded-md border px-3 py-2 text-sm",
              view.error
                ? "sr-only"
                : view.delta > 0
                  ? "border-success/30 bg-success/10 font-medium text-foreground"
                  : view.delta < 0
                    ? "border-warning/40 bg-warning/10 font-medium text-foreground"
                    : "border-transparent text-muted-foreground",
            )}
          >
            {view.error ? "" : view.preview}
          </p>
          <Field id="pkg-expires" label="Dùng đến hết ngày" hint="Trống = không giới hạn." error={errors.expiresAt}>
            <DateInput id="pkg-expires" clearable value={expiresAt} disabled={saving} onChange={(value) => setExpiresAt(value)} aria-invalid={Boolean(errors.expiresAt)} className="h-11 sm:h-9" />
          </Field>
          {problem && !Object.keys(errors).length && (
            <p role="alert" className="text-sm text-destructive">
              {problemMessage(problem)}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11 sm:h-9" disabled={saving} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" className="h-11 sm:h-9" disabled={saving || Boolean(view.error)}>
              {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {saving ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TransferPackageDialog({ pkg, onClose, onSaved }: { pkg: CustomerPackage; onClose: () => void; onSaved: () => void }) {
  const [contact, setContact] = useState<ContactChoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const target = contact?.kind === "existing" ? contact : null;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!target) return;
    setSaving(true);
    setProblem(null);
    const result = await call(() => api.POST("/customer-packages/{packageId}/transfer", { params: { path: { packageId: pkg.id } }, body: { toContactId: target.id } }));
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Chuyển nhượng gói</DialogTitle>
          <DialogDescription>
            {pkg.name} (còn {pkg.remaining} buổi) sẽ chuyển sang khách khác; gói của khách này đánh dấu &quot;Đã chuyển nhượng&quot;.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
          <ContactPicker idPrefix="pkg-transfer" value={contact} onChange={setContact} allowNew={false} errors={problem?.fieldErrors ?? {}} disabled={saving} />
          {target?.id === pkg.contactId && (
            <p className="text-sm text-destructive">Đây là chính khách đang giữ gói.</p>
          )}
          {problem && !Object.keys(problem.fieldErrors).length && (
            <p role="alert" className="text-sm text-destructive">
              {problemMessage(problem)}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11 sm:h-9" disabled={saving} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" className="h-11 sm:h-9" disabled={saving || !target || target.id === pkg.contactId}>
              {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {saving ? "Đang chuyển..." : "Chuyển nhượng"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Thẻ trả trước: số dư (số lớn, không còn thanh đen to bản khi số dư 0 đ), giao dịch gần nhất, nạp tiền (ai cũng được),
 * điều chỉnh (cần quyền hoàn tiền).
 */
export function CustomerWalletSection({ contactId, state }: { contactId: string; state: SectionData<WalletInfo> }) {
  const { me } = useSession();
  const canAdjust = hasPermission(me.currentTenant, "refund");
  const { data, problem, reload } = state;
  const [dialog, setDialog] = useState<"topup" | "adjust" | null>(null);
  const [showAll, setShowAll] = useState(false);

  const tx = data ? [...data.transactions].sort((a, b) => b.at.localeCompare(a.at)) : [];
  const shown = showAll ? tx : tx.slice(0, 5);

  return (
    <section id="wallet" aria-labelledby="wallet-title" className="surface flex scroll-mt-6 flex-col gap-4 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle id="wallet-title" icon={Wallet}>
          Thẻ trả trước
        </CardTitle>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="h-11 rounded-full sm:h-8" onClick={() => setDialog("topup")}>
            Nạp tiền
          </Button>
          {canAdjust && (
            <Button size="sm" variant="ghost" className="h-11 rounded-full sm:h-8" onClick={() => setDialog("adjust")}>
              Điều chỉnh
            </Button>
          )}
        </div>
      </div>
      {problem && !data ? (
        <ErrorState problem={problem} onRetry={reload} />
      ) : !data ? (
        <div role="status" aria-label="Đang tải thẻ" className="skeleton h-16 rounded-xl" />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 rounded-xl bg-muted/50 px-4 py-3">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">Số dư hiện có</p>
              <p className={cn("num-display text-[2rem] leading-none", data.balance === 0 && "text-muted-foreground")}>{formatMoney(data.balance)}</p>
            </div>
            <p className="text-xs text-muted-foreground">{tx.length === 0 ? "Chưa nạp lần nào — khách nạp trước thì lần sau thu bằng thẻ." : `${tx.length} giao dịch`}</p>
          </div>
          {tx.length > 0 && (
            <>
              <ul className="flex flex-col divide-y divide-border/70 text-sm">
                {shown.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
                    <span className="font-medium">{walletKindLabel(t.kind)}</span>
                    {t.note && <span className="truncate text-xs text-muted-foreground">{t.note}</span>}
                    <span className="tabular text-xs text-muted-foreground">{formatDateTime(t.at)}</span>
                    <span className={cn("tabular ml-auto font-medium", t.amount < 0 ? "text-destructive" : "text-success")}>
                      {t.amount > 0 ? "+" : "−"}
                      {formatMoney(Math.abs(t.amount))}
                    </span>
                  </li>
                ))}
              </ul>
              {tx.length > 5 && (
                <Button variant="link" size="sm" className="h-9 w-fit px-0" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? "Thu gọn" : `Xem tất cả (${tx.length})`}
                </Button>
              )}
            </>
          )}
        </div>
      )}
      {dialog && (
        <WalletDialog
          kind={dialog}
          contactId={contactId}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            reload();
          }}
        />
      )}
    </section>
  );
}

function WalletDialog({ kind, contactId, onClose, onSaved }: { kind: "topup" | "adjust"; contactId: string; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [bonus, setBonus] = useState("0");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const errors = problem?.fieldErrors ?? {};

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setProblem(null);
    const result =
      kind === "topup"
        ? await call(() =>
            api.POST("/contacts/{contactId}/wallet/topup", {
              params: { path: { contactId } },
              body: { amount: Math.max(0, Math.trunc(Number(amount) || 0)), bonus: Math.max(0, Math.trunc(Number(bonus) || 0)), note: note.trim() || null },
            }),
          )
        : await call(() => api.POST("/contacts/{contactId}/wallet/adjust", { params: { path: { contactId } }, body: { delta: Math.trunc(Number(amount) || 0), reason: note.trim() } }));
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
  }

  const topup = kind === "topup";
  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{topup ? "Nạp tiền vào thẻ" : "Điều chỉnh số dư"}</DialogTitle>
          <DialogDescription>
            {topup ? "Khách đưa tiền để dùng dần; có thể tặng thêm (khuyến mãi nạp)." : "Cộng (số dương) hoặc trừ (số âm) số dư, ghi rõ lý do. Mọi lần đều được ghi lại."}
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
          <div className={cn("grid gap-3", topup && "sm:grid-cols-2")}>
            <Field id="wl-amount" label={topup ? "Số tiền nạp" : "Thay đổi (+/−)"} error={errors.amount ?? errors.delta}>
              <MoneyInput
                id="wl-amount"
                allowNegative={!topup}
                value={amount}
                disabled={saving}
                onValueChange={setAmount}
                aria-invalid={Boolean(errors.amount ?? errors.delta)}
                className="h-11 sm:h-9"
              />
            </Field>
            {topup && (
              <Field id="wl-bonus" label="Tặng thêm" error={errors.bonus}>
                <MoneyInput id="wl-bonus" value={bonus} disabled={saving} onValueChange={setBonus} aria-invalid={Boolean(errors.bonus)} className="h-11 sm:h-9" />
              </Field>
            )}
          </div>
          <Field id="wl-note" label={topup ? "Ghi chú" : "Lý do"} error={errors.note ?? errors.reason}>
            <Textarea id="wl-note" rows={2} maxLength={500} value={note} disabled={saving} onChange={(e) => setNote(e.target.value)} aria-invalid={Boolean(errors.note ?? errors.reason)} />
          </Field>
          {problem && !Object.keys(errors).length && (
            <p role="alert" className="text-sm text-destructive">
              {problemMessage(problem)}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11 sm:h-9" disabled={saving} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" className="h-11 sm:h-9" disabled={saving || !(Number(amount) !== 0) || (!topup && !note.trim())}>
              {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {saving ? "Đang lưu..." : topup ? "Nạp tiền" : "Điều chỉnh"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Tiêu đề thẻ (gói, thẻ trả trước, hóa đơn) trên trang hồ sơ khách: ô biểu tượng + chữ (+ dòng phụ bên phải). */
function CardTitle({ id, icon, aside, children }: { id: string; icon: LucideIcon; aside?: ReactNode; children: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <IconTile icon={icon} size="sm" />
      <h2 id={id} className="text-base font-semibold tracking-tight">
        {children}
      </h2>
      {aside && <span className="tabular ml-auto text-xs text-muted-foreground">{aside}</span>}
    </div>
  );
}

/** Mục trống: một dòng nền xám nhạt, biểu tượng nhỏ + một câu (vì sao trống, làm gì tiếp). */
function EmptyLine({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-muted/50 px-3 py-3 text-sm text-pretty text-muted-foreground">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/**
 * 10 hóa đơn gần nhất của khách (trong 3 năm; trước đây BE mặc định chỉ trả 30 ngày nên hóa đơn cũ hơn biến mất); bấm mở chi tiết.
 * Đầu mục ghi công nợ nếu còn. Thu tiền / hoàn tiền trong hộp chi tiết → tải lại cả gói và thẻ (`onChanged`).
 */
export function CustomerInvoicesSection({ state, onChanged }: { state: SectionData<InvoiceSummary[]>; onChanged: () => void }) {
  const { data, problem, reload } = state;
  const [detailId, setDetailId] = useState<string | null>(null);
  const rows = [...(data ?? [])].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)).slice(0, 10);
  const debt = customerDebt(data ?? []);

  return (
    <section id="invoices" aria-labelledby="invoices-title" className="surface flex scroll-mt-6 flex-col gap-4 rounded-2xl p-5">
      <CardTitle
        id="invoices-title"
        icon={Receipt}
        aside={data && debt.due > 0 ? <span className="font-medium text-warning">Còn nợ {formatMoney(debt.due)}</span> : data && debt.invoices > 0 ? `${debt.invoices} hóa đơn` : undefined}
      >
        Hóa đơn
      </CardTitle>
      {problem && !data ? (
        <ErrorState problem={problem} onRetry={reload} />
      ) : !data ? (
        <div role="status" aria-label="Đang tải hóa đơn" className="skeleton h-16 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyLine icon={Receipt}>Khách chưa có hóa đơn.</EmptyLine>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setDetailId(r.id)}
                className="group flex min-h-11 w-full cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-xl border border-border/70 px-3 py-2.5 text-left text-sm transition-colors hover:border-primary/30 hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <IconTile icon={Receipt} size="sm" />
                <span className="font-mono font-medium">{r.number}</span>
                <InvoiceStatusBadge status={r.status} />
                <span className="tabular text-xs text-muted-foreground">{formatDateTime(r.issuedAt)}</span>
                <span className="tabular ml-auto font-semibold">{formatMoney(r.total)}</span>
                {r.due > 0 && r.status !== "void" && <span className="tabular text-xs text-warning">nợ {formatMoney(r.due)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {detailId && <InvoiceDetailDialog invoiceId={detailId} onClose={() => setDetailId(null)} onChanged={onChanged} />}
    </section>
  );
}
