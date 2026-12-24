"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { CircleAlert, CircleCheck, Eye, ListChecks, LoaderCircle, Plus, Send, Shuffle, Smartphone, TriangleAlert, UserRound, type LucideIcon } from "lucide-react";
import { Field, describedBy } from "@/components/common/field";
import { useGlass } from "@/components/common/glass";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { call } from "@/lib/api/call";
import { api, type Schemas } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { cn } from "@/lib/utils";
import {
  attestationText,
  countPhoneLines,
  etaText,
  groupSkipped,
  longQueueWarning,
  maxPhonesPerBatch,
  outreachOrigins,
  type OutreachOrigin,
} from "@/lib/zalo-outreach";
import { allocatedTotal, allocationRows, batchAssignment, defaultAssignMode, type AssignMode } from "@/lib/zalo-personal-hub";
import { AllocationBars, NickTile } from "./nick-visuals";

type Result = Schemas["OutreachBatchResponse"];

/** Một nick trong ô chọn: `receiving` = được chia số tự động (đang kết nối, không tạm dừng); `reason` = vì sao không. */
export type NickChoice = { id: string; name: string; receiving: boolean; reason: string | null };

/** Chờ người dùng ngừng gõ rồi mới hỏi BE xem trước. */
const previewDelayMs = 700;

/**
 * Bot làm gì sau khi bấm Bắt đầu — 4 bước ngắn (chi tiết: docs/ZALO-PERSONAL-PLAN.md mục 6 ở repo BE). Luật "mỗi số liên hệ một
 * lần, 90 ngày không dán lại" hiện đúng lúc cần: ô Xem trước liệt kê số bị bỏ qua kèm lý do và ngày dán lại được.
 */
const nextSteps = [
  "Tìm Zalo theo số",
  "Nhắn chào (báo là trợ lý AI), vài phút sau mời kết bạn",
  "Khách trả lời → bot tư vấn, chốt lịch",
  "Im lặng 24 giờ → vào danh sách gọi điện",
];

type Preview = { key: string; data?: Result; problem?: ApiProblem };

type PreviewBody = { phones: string; origin: string; distribute: boolean; connectionIds: string[] | null; connectionId: string | null };

/**
 * Ô dán SĐT hàng loạt (docs/ZALO-PERSONAL-PLAN.md mục 6.9): mỗi dòng một số (", tên" tùy chọn), nguồn của cả đợt, ghi chú cho AI,
 * người giới thiệu, ô xác nhận bắt buộc. Giao cho ai: **chia tự động** cho các nick đang chạy (BE chia theo sức từng nick để cùng xong
 * một lúc; người đã quen nick nào giữ nick đó) hoặc **một nick**. Xem trước trực tiếp (gọi BE với `dryRun`: không lưu gì, không cần
 * xác nhận) mỗi khi danh sách hoặc cách chia đổi. Kết quả: số nhận, số bỏ qua kèm lý do, mỗi nick nhận bao nhiêu.
 * Bố cục "bàn soạn" theo bề rộng khung (container query, vì thẻ bên phải của văn phòng làm thẻ hẹp lại): dải 4 bước bot làm ở
 * trên; dưới là hai cột — dán số + xem trước | giao cho ai, nguồn, ghi chú, người giới thiệu; chân là ô xác nhận + nút Bắt đầu.
 * `embedded`: nằm trong thẻ lớn của văn phòng (máy tính) — form không tự bọc thẻ.
 */
export function AddPhones({
  nicks,
  noNick,
  presetNickId = null,
  onCreated,
  onShowBatch,
  embedded = false,
}: {
  nicks: NickChoice[];
  noNick: boolean;
  /** Mở từ nút "Thêm số cho nick này": giao cho đúng nick đó. */
  presetNickId?: string | null;
  onCreated: () => void;
  onShowBatch: (batchId: string) => void;
  embedded?: boolean;
}) {
  const id = useId();
  const glass = useGlass();
  const receiving = nicks.filter((n) => n.receiving);
  const receivingIds = receiving.map((n) => n.id);
  const preset = presetNickId && nicks.some((n) => n.id === presetNickId) ? presetNickId : null;

  const [phones, setPhones] = useState("");
  const [origin, setOrigin] = useState<OutreachOrigin>("referral");
  const [note, setNote] = useState("");
  const [referrerName, setReferrerName] = useState("");
  const [referrerPhone, setReferrerPhone] = useState("");
  // Lựa chọn của người dùng; chưa chọn thì theo mặc định tính từ dữ liệu nick hiện tại (nick có thể đổi trạng thái khi đang mở trang).
  const [modeChoice, setModeChoice] = useState<AssignMode | null>(preset ? "single" : null);
  // Nick bỏ tick (mặc định chia cho mọi nick đang chạy; nick mới chạy lại tự được chọn).
  const [unpicked, setUnpicked] = useState<string[]>([]);
  const [singleChoice, setSingleChoice] = useState<string | null>(preset);
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  const count = countPhoneLines(phones);
  const tooMany = count > maxPhonesPerBatch;
  const errors = problem?.fieldErrors ?? {};
  const phonesError = tooMany ? `Mỗi lần dán tối đa ${maxPhonesPerBatch} số. Hãy chia thành nhiều đợt.` : errors.phones;
  const otherError = problem && Object.keys(errors).length === 0 ? problemMessage(problem) : null;
  const originInfo = outreachOrigins.find((o) => o.value === origin);
  const mode: AssignMode = modeChoice ?? defaultAssignMode(receiving.length);
  const chosen = receivingIds.filter((n) => !unpicked.includes(n));
  const singleNick = nicks.find((n) => n.id === singleChoice) ?? nicks.find((n) => n.receiving) ?? nicks[0] ?? null;
  const single = singleNick?.id ?? "";
  const assignment = batchAssignment(mode, chosen, receivingIds, singleNick?.id ?? null);
  const assignError =
    mode === "auto" && chosen.length === 0
      ? receiving.length === 0
        ? "Không có nick nào đang chạy để chia tự động. Chọn “Giao cho một nick”."
        : "Chọn ít nhất một nick để chia."
      : mode === "single" && !singleNick
        ? "Chọn nick phụ trách."
        : null;
  const canPreview = !noNick && count > 0 && !tooMany && !assignError;
  const canSubmit = !busy && canPreview && attested;

  // Khóa xem trước: đổi danh sách, nguồn hoặc cách chia → hỏi lại BE (dryRun, không lưu gì).
  const previewBody: PreviewBody = { phones, origin, ...assignment };
  const previewKey = canPreview ? JSON.stringify(previewBody) : null;
  useEffect(() => {
    if (!previewKey) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const body = JSON.parse(previewKey) as PreviewBody;
      void call(() =>
        api.POST("/zalo-outreach/batches", {
          body: { ...body, note: null, referrerName: null, referrerPhone: null, attested: false, dryRun: true },
        }),
      ).then((response) => {
        if (cancelled) return;
        setPreview(response.ok ? { key: previewKey, data: response.data } : { key: previewKey, problem: response.problem });
      });
    }, previewDelayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [previewKey]);

  const previewPending = previewKey !== null && preview?.key !== previewKey;

  function edit() {
    setProblem(null);
  }

  function togglePicked(nickId: string, on: boolean) {
    setUnpicked((prev) => (on ? prev.filter((x) => x !== nickId) : [...prev, nickId]));
    edit();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setProblem(null);
    setResult(null);
    const trimmed = (v: string) => v.trim() || null;
    const response = await call(() =>
      api.POST("/zalo-outreach/batches", {
        body: {
          phones,
          origin,
          note: trimmed(note),
          referrerName: trimmed(referrerName),
          referrerPhone: trimmed(referrerPhone),
          attested,
          dryRun: false,
          ...assignment,
        },
      }),
    );
    setBusy(false);
    if (!response.ok) return setProblem(response.problem);
    setResult(response.data);
    // Mỗi đợt phải tự xác nhận lại; xóa ô dán để không gửi trùng.
    setPhones("");
    setAttested(false);
    setPreview(null);
    onCreated();
  }

  const nameOf = (connectionId: string) => nicks.find((n) => n.id === connectionId)?.name;

  return (
    <div className="@container flex flex-col gap-5">
      {result && <BatchResult result={result} nameOf={nameOf} onShow={onShowBatch} onAnother={() => setResult(null)} />}

      <form
        noValidate
        onSubmit={(e) => void submit(e)}
        className={cn("flex flex-col gap-6", !embedded && "surface rounded-2xl p-4 md:p-5")}
        aria-label="Thêm số điện thoại"
      >
        {otherError && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertDescription>{otherError}</AlertDescription>
          </Alert>
        )}
        {noNick && (
          <Alert variant="warning">
            <Smartphone aria-hidden />
            <AlertDescription>Kết nối một nick Zalo cá nhân trước khi dán số (tab Văn phòng → Tủ điện thoại).</AlertDescription>
          </Alert>
        )}

        <BotSteps id={`${id}-next`} glass={glass} />

        {/* Bàn soạn: trái = dán số + xem trước ngay dưới (thấy kết quả chỗ vừa dán); phải = giao cho ai, nguồn, ghi chú. */}
        <div className="grid items-start gap-x-8 gap-y-6 @[40rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <Field
              id={`${id}-phones`}
              label="Số điện thoại"
              hint={`Mỗi dòng một số, tên sau dấu phẩy. Tối đa ${maxPhonesPerBatch} số.`}
              error={phonesError}
            >
              <div className="relative">
                <Textarea
                  id={`${id}-phones`}
                  value={phones}
                  rows={10}
                  maxLength={60_000}
                  disabled={busy}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={"0912345678, chị Hoa\n0987654321\n0903 111 222, anh Nam"}
                  onChange={(e) => {
                    setPhones(e.target.value);
                    edit();
                  }}
                  aria-invalid={Boolean(phonesError)}
                  aria-describedby={describedBy(`${id}-phones`, phonesError, true)}
                  className="max-h-96 min-h-60 overflow-y-auto pr-24 font-mono text-sm leading-6 tabular-nums"
                />
                {/* Đếm dòng ở góc ô dán: thấy ngay mình dán được bao nhiêu. */}
                <p
                  aria-live="polite"
                  className={cn(
                    "pointer-events-none absolute top-2.5 right-3 flex items-baseline gap-1 rounded-full px-2.5 py-1 text-xs",
                    tooMany ? "bg-destructive/10 font-medium text-destructive" : "bg-muted text-muted-foreground",
                  )}
                >
                  <span className="sr-only">Đã dán </span>
                  <span className="tabular font-semibold text-foreground">{count}</span> dòng
                </p>
              </div>
            </Field>
            <PreviewPanel
              id={`${id}-preview`}
              show={canPreview}
              pending={previewPending}
              preview={preview}
              distribute={assignment.distribute}
              nameOf={nameOf}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            {nicks.length > 1 ? (
              <fieldset className="flex flex-col gap-3" aria-describedby={assignError ? `${id}-assign-error` : undefined}>
                <legend className="mb-1 text-sm font-medium">Giao cho nick nào</legend>
                <RadioGroup
                  value={mode}
                  onValueChange={(v) => {
                    setModeChoice(v === "auto" ? "auto" : "single");
                    edit();
                  }}
                  className="grid gap-2.5 @lg:grid-cols-2"
                  disabled={busy}
                  aria-label="Cách giao số cho nick"
                >
                  <ModeCard
                    id={`${id}-mode-auto`}
                    value="auto"
                    active={mode === "auto"}
                    disabled={receiving.length === 0}
                    icon={Shuffle}
                    title="Chia tự động"
                    text={receiving.length === 0 ? "Chưa có nick nào đang chạy để chia." : "Nick khỏe nhận nhiều hơn, người quen nick nào giữ nick đó."}
                  />
                  <ModeCard
                    id={`${id}-mode-single`}
                    value="single"
                    active={mode === "single"}
                    icon={UserRound}
                    title="Giao cho một nick"
                    text="Một nick nhắn hết danh sách."
                  />
                </RadioGroup>

                {mode === "auto" ? (
                  <div className="flex flex-col gap-1 rounded-xl bg-muted/50 p-2.5">
                    <p className="px-1 text-xs text-muted-foreground">Bỏ tick nick không muốn chia:</p>
                    <ul className="flex flex-col">
                      {nicks.map((n) => (
                        <li key={n.id}>
                          <label
                            htmlFor={`${id}-pick-${n.id}`}
                            className={cn(
                              "flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm sm:min-h-9",
                              n.receiving ? "cursor-pointer" : "cursor-not-allowed text-muted-foreground",
                            )}
                          >
                            <Checkbox
                              id={`${id}-pick-${n.id}`}
                              checked={n.receiving && !unpicked.includes(n.id)}
                              disabled={busy || !n.receiving}
                              onCheckedChange={(v) => togglePicked(n.id, v === true)}
                            />
                            <span className="min-w-0 flex-1 truncate font-medium">{n.name}</span>
                            {!n.receiving && <span className="shrink-0 text-xs">{n.reason ?? "Không nhận số"}</span>}
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <Field id={`${id}-nick`} label="Nick phụ trách" hint="Nick đang dừng: số chờ tới khi nick chạy lại." error={errors.connectionId}>
                    <Select
                      value={single}
                      onValueChange={(v) => {
                        setSingleChoice(v);
                        edit();
                      }}
                      disabled={busy}
                    >
                      <SelectTrigger id={`${id}-nick`} className="h-11 w-full bg-card sm:h-10">
                        <SelectValue placeholder="Chọn nick" />
                      </SelectTrigger>
                      <SelectContent>
                        {nicks.map((n) => (
                          <SelectItem key={n.id} value={n.id}>
                            {n.receiving ? n.name : `${n.name} (${(n.reason ?? "đang dừng").toLowerCase()})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                {assignError && count > 0 && (
                  <p id={`${id}-assign-error`} className="flex items-center gap-1.5 text-sm text-destructive">
                    <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                    {assignError}
                  </p>
                )}
              </fieldset>
            ) : (
              nicks.length === 1 && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium">Nick phụ trách</p>
                  <p className="flex items-center gap-2.5 text-sm">
                    <NickTile name={nicks[0].name} size="sm" />
                    <span className="min-w-0 truncate font-medium">{nicks[0].name}</span>
                    {!nicks[0].receiving && (
                      <span className="text-xs text-warning">({nicks[0].reason ?? "đang dừng"} — số chờ tới khi nick chạy lại)</span>
                    )}
                  </p>
                </div>
              )
            )}

            <Field id={`${id}-origin`} label="Những người này là" hint={originInfo?.hint} error={errors.origin}>
              <Select value={origin} onValueChange={(v) => setOrigin(v as OutreachOrigin)} disabled={busy}>
                <SelectTrigger id={`${id}-origin`} className="h-11 w-full bg-card sm:h-10" aria-invalid={Boolean(errors.origin)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {outreachOrigins.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field id={`${id}-note`} label="Ghi chú cho AI (không bắt buộc)" hint="Nhu cầu chung của cả đợt, vd “quan tâm liệu trình giảm mỡ bụng”." error={errors.note}>
              <Textarea
                id={`${id}-note`}
                value={note}
                rows={2}
                maxLength={500}
                disabled={busy}
                onChange={(e) => {
                  setNote(e.target.value);
                  edit();
                }}
                aria-invalid={Boolean(errors.note)}
                aria-describedby={describedBy(`${id}-note`, errors.note, true)}
              />
            </Field>

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium">Người giới thiệu (không bắt buộc)</legend>
              <p className="-mt-1 text-xs text-muted-foreground">Tin chào sẽ nhắc “chị Lan giới thiệu…”.</p>
              <div className="grid gap-3 @lg:grid-cols-2">
                <Field id={`${id}-ref-name`} label="Tên" error={errors.referrerName}>
                  <Input
                    id={`${id}-ref-name`}
                    value={referrerName}
                    maxLength={100}
                    disabled={busy}
                    autoComplete="off"
                    placeholder="Chị Lan"
                    onChange={(e) => {
                      setReferrerName(e.target.value);
                      edit();
                    }}
                    aria-invalid={Boolean(errors.referrerName)}
                    aria-describedby={describedBy(`${id}-ref-name`, errors.referrerName)}
                    className="h-11 bg-card sm:h-10"
                  />
                </Field>
                <Field id={`${id}-ref-phone`} label="Số điện thoại" error={errors.referrerPhone}>
                  <Input
                    id={`${id}-ref-phone`}
                    value={referrerPhone}
                    maxLength={20}
                    inputMode="tel"
                    disabled={busy}
                    autoComplete="off"
                    onChange={(e) => {
                      setReferrerPhone(e.target.value);
                      edit();
                    }}
                    aria-invalid={Boolean(errors.referrerPhone)}
                    aria-describedby={describedBy(`${id}-ref-phone`, errors.referrerPhone, true)}
                    className="h-11 bg-card tabular-nums sm:h-10"
                  />
                </Field>
              </div>
            </fieldset>
          </div>
        </div>

        {/* Chân bàn soạn: xác nhận nguồn số (bắt buộc, pháp lý) + nút chính cùng một hàng. */}
        <div className="flex flex-col gap-3 border-t pt-5 @2xl:flex-row @2xl:items-start @2xl:gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label
              htmlFor={`${id}-attest`}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                attested ? "border-primary/30 bg-muted/60" : "border-warning/40 bg-warning/[0.06]",
              )}
            >
              <Checkbox
                id={`${id}-attest`}
                checked={attested}
                disabled={busy}
                onCheckedChange={(v) => {
                  setAttested(v === true);
                  edit();
                }}
                aria-invalid={Boolean(errors.attested)}
                className="mt-0.5"
              />
              <span className="text-sm font-medium text-pretty">{attestationText}</span>
            </label>
            {errors.attested ? (
              <p className="flex items-center gap-1.5 text-sm text-destructive">
                <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                {errors.attested}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Bắt buộc, Remi ghi lại người xác nhận.</p>
            )}
          </div>
          <Button
            type="submit"
            disabled={!canSubmit}
            title={!attested && canPreview ? "Tích ô xác nhận để bắt đầu." : undefined}
            className="h-11 shrink-0 px-5 @2xl:mt-1.5"
          >
            {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Send aria-hidden />}
            {busy ? "Đang gửi..." : "Bắt đầu chăm sóc"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/**
 * Dải "Bot sẽ làm gì": kính xanh trời, 4 bước. Thẻ đủ rộng → các bước chạy ngang nối bằng một đường (như hành trình của robot
 * trong văn phòng); hẹp → xếp dọc, đường nối dọc.
 */
function BotSteps({ id, glass }: { id: string; glass: boolean }) {
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col gap-3 rounded-[18px] p-4 text-foreground @3xl:px-5", glass ? "glass-tint [--glass-tint:var(--tint-sky)]" : "bg-tint-sky")}
    >
      <h3 id={id} className="text-sm font-semibold">
        Bot sẽ làm gì
      </h3>
      <ol className="relative grid gap-2.5 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-px before:bg-foreground/15 @3xl:grid-cols-4 @3xl:gap-4 @3xl:before:hidden">
        {nextSteps.map((step, i) => (
          <li
            key={step}
            className="relative flex items-start gap-2.5 text-[13px] leading-snug @3xl:flex-col @3xl:gap-2 @3xl:after:absolute @3xl:after:top-3 @3xl:after:right-[-0.5rem] @3xl:after:left-8 @3xl:after:h-px @3xl:after:bg-foreground/15 @3xl:last:after:hidden"
          >
            <span className="tabular relative flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-bold text-background" aria-hidden>
              {i + 1}
            </span>
            <span className="pt-[3px] text-pretty @3xl:pt-0">{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Thẻ chọn cách giao (radio dạng thẻ: cả thẻ bấm được). */
function ModeCard({
  id,
  value,
  active,
  disabled = false,
  icon: Icon,
  title,
  text,
}: {
  id: string;
  value: AssignMode;
  active: boolean;
  disabled?: boolean;
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
        active ? "border-foreground/50 bg-muted/60" : "bg-card hover:bg-muted/40",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
      )}
    >
      <RadioGroupItem id={id} value={value} disabled={disabled} className="mt-0.5" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <Icon className="size-4 text-muted-foreground" aria-hidden />
          {title}
        </span>
        <span className="text-xs text-pretty text-muted-foreground">{text}</span>
      </span>
    </label>
  );
}

/**
 * Khung "Xem trước" ngay dưới ô dán: bao nhiêu số hợp lệ, bỏ qua bao nhiêu (vì sao), mỗi nick nhận bao nhiêu và bao lâu xong.
 * Số từ BE (dryRun); đang tính lại thì giữ số cũ mờ đi để khung không nhảy. Ô màu nhạt (không phải thẻ lồng thẻ).
 */
function PreviewPanel({
  id,
  show,
  pending,
  preview,
  distribute,
  nameOf,
}: {
  id: string;
  show: boolean;
  pending: boolean;
  preview: Preview | null;
  distribute: boolean;
  nameOf: (connectionId: string) => string | undefined;
}) {
  if (!show) {
    return (
      <p className="flex items-center gap-2 rounded-2xl border border-dashed px-4 py-3.5 text-sm text-pretty text-muted-foreground">
        <Eye className="size-4 shrink-0" aria-hidden />
        Dán số để xem trước mỗi nick nhận bao nhiêu người.
      </p>
    );
  }
  const data = preview?.data;
  const groups = data ? groupSkipped(data.skipped) : [];
  // Chia tự động: hiện cả nick nhận 0 (để thấy nick đó có trong phép chia); giao một nick: chỉ nick nhận.
  const rows = data ? allocationRows(distribute ? data.allocations : data.allocations.filter((a) => a.assigned > 0), nameOf) : [];
  const receivers = rows.filter((r) => r.assigned > 0).length;
  return (
    <section
      aria-labelledby={`${id}-title`}
      aria-busy={pending}
      className="flex flex-col gap-3 rounded-2xl bg-muted/50 p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={`${id}-title`} className="flex items-center gap-2 text-sm font-semibold">
          <Eye className="size-4 text-muted-foreground" aria-hidden />
          Xem trước
        </h3>
        {pending && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
            <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
            Đang tính...
          </span>
        )}
      </div>

      {preview?.problem && !pending && (
        <p className="flex items-start gap-1.5 text-sm text-pretty text-destructive">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {problemMessage(preview.problem)}
        </p>
      )}

      {!data && !preview?.problem && <div className="skeleton h-10 rounded-lg" aria-hidden />}

      {data && (
        <div className={cn("flex flex-col gap-3 transition-opacity", pending && "opacity-50")} aria-live="polite">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className="num-display text-[28px] leading-none">{data.accepted}</span>
            <span className="text-muted-foreground">số sẽ được chăm sóc</span>
            {data.skipped.length > 0 && (
              <span className="text-muted-foreground">
                · bỏ qua <span className="font-semibold text-foreground tabular-nums">{data.skipped.length}</span>
              </span>
            )}
          </p>
          {groups.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Số bị bỏ qua">
              {groups.map((g) => (
                <li key={g.reason} className="rounded-full bg-card px-2.5 py-1 text-xs text-muted-foreground ring-1 ring-border">
                  {g.label} <span className="font-semibold text-foreground tabular-nums">{g.phones.length}</span>
                  {g.retryNote && <span> · {g.retryNote}</span>}
                </li>
              ))}
            </ul>
          )}
          {data.accepted > 0 && rows.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <p className="text-xs font-medium text-muted-foreground">{distribute ? `Chia cho ${receivers} nick` : "Nick nhận"}</p>
              <AllocationBars rows={rows} />
            </div>
          )}
          {data.accepted > 0 && longQueueWarning(data.etaDays) && (
            <p className="flex items-start gap-1.5 text-sm text-pretty text-foreground" role="note">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
              {longQueueWarning(data.etaDays)}
            </p>
          )}
          {data.accepted === 0 && <p className="text-sm text-muted-foreground">Không có số nào mới để chăm sóc trong danh sách này.</p>}
        </div>
      )}
    </section>
  );
}

function BatchResult({
  result,
  nameOf,
  onShow,
  onAnother,
}: {
  result: Result;
  nameOf: (connectionId: string) => string | undefined;
  onShow: (batchId: string) => void;
  onAnother: () => void;
}) {
  const groups = groupSkipped(result.skipped);
  const rows = allocationRows(
    result.allocations.filter((a) => a.assigned > 0),
    nameOf,
  );
  const batchId = result.batchId;
  return (
    <Alert variant={result.accepted > 0 ? "success" : "warning"} role="status">
      {result.accepted > 0 ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
      <AlertTitle>
        {result.accepted > 0 ? `Đã nhận ${result.accepted} số để chăm sóc` : "Không nhận số nào"}
        {result.skipped.length > 0 && `, bỏ qua ${result.skipped.length} số`}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        {result.accepted > 0 && rows.length > 1 && (
          <p>
            Đã chia cho {rows.length} nick ({allocatedTotal(result.allocations)} người):
          </p>
        )}
        {result.accepted > 0 && rows.length > 0 && <AllocationBars rows={rows} className="w-full max-w-xl" />}
        {result.accepted > 0 && rows.length === 0 && result.etaDays > 0 && <p>{etaText(result.etaDays)}.</p>}
        {/* Khớp ZaloPersonal:GreetingGap*Seconds ở BE (mặc định 3–8 phút, chủ dự án chốt 2026-12-12). */}
        {result.accepted > 0 && (
          <p className="text-muted-foreground">
            Mỗi nick chào cách nhau 3–8 phút cho giống người thật, đợt nhiều số cần vài giờ.
          </p>
        )}
        {groups.length > 0 && (
          <ul className="flex flex-col gap-2">
            {groups.map((g) => (
              <li key={g.reason} className="flex flex-col gap-1">
                <span className="font-medium text-foreground">
                  {g.label} <span className="tabular text-muted-foreground">({g.phones.length})</span>
                  {g.retryNote && <span className="font-normal text-muted-foreground"> · {g.retryNote}</span>}
                </span>
                <span className="font-mono text-xs break-all text-muted-foreground tabular-nums">
                  {g.phones.slice(0, 20).join(", ")}
                  {g.phones.length > 20 ? ` và ${g.phones.length - 20} số khác` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          {result.accepted > 0 && batchId && (
            <Button size="sm" onClick={() => onShow(batchId)}>
              <ListChecks aria-hidden />
              Xem danh sách đợt này
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={onAnother}>
            <Plus aria-hidden />
            Dán đợt khác
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
