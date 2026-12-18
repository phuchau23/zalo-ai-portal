"use client";

import { useId, useState, type FormEvent } from "react";
import { CircleAlert, Gauge, Lightbulb, LoaderCircle, Lock, ShieldCheck, SlidersHorizontal, TriangleAlert, type LucideIcon } from "lucide-react";
import { describedBy } from "@/components/common/field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogFooter, WideDialogHeader, WideDialogSection } from "@/components/common/wide-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { call } from "@/lib/api/call";
import { api, type ChannelConnection, type Schemas } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { cn } from "@/lib/utils";
import {
  aboveAdvisory,
  advisoryFor,
  advisoryNote,
  alwaysOnRules,
  ceilingFor,
  defaultPacingBounds,
  initialCustomValues,
  needsRiskConfirm,
  pacingFieldInfo,
  pacingFields,
  parseLimit,
  riskSentence,
  safeToday,
  safetyTips,
  toPacingMode,
  type PacingBounds,
  type PacingField,
  type PacingMode,
} from "@/lib/zalo-pacing";

type Body = Schemas["PersonalPacingRequest"];
type RiskAction = "custom" | "brake";

const modes: { value: PacingMode; label: string; icon: LucideIcon; text: string }[] = [
  {
    value: "safe",
    label: "An toàn (khuyến nghị)",
    icon: ShieldCheck,
    text: "Remi tự đặt số mỗi ngày theo tuổi nick: lời mời kết bạn 3 → 5 → 10 mỗi ngày. Phanh tự động luôn bật.",
  },
  {
    value: "custom",
    label: "Tùy chỉnh",
    icon: SlidersHorizontal,
    text: "Bạn tự nhập số mỗi ngày, trong trần hệ thống. Chỉ dùng khi đã quen nick và hiểu rủi ro.",
  },
];

/**
 * Nhịp gửi của một nick (chỉ chủ doanh nghiệp, docs/ZALO-PERSONAL-PLAN.md mục 7.2): An toàn hoặc Tùy chỉnh. Chuyển sang Tùy chỉnh
 * hoặc tắt phanh tự động → hộp xác nhận rủi ro có ô tích bắt buộc; chỉ khi đã tích mới gửi `confirmRisk: true`.
 */
export function PacingDialog({
  connection,
  bounds: boundsProp,
  onClose,
  onSaved,
}: {
  connection: ChannelConnection;
  bounds: PacingBounds | null | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const bounds = boundsProp ?? defaultPacingBounds;
  const personal = connection.personal;
  const saved = { mode: toPacingMode(personal?.pacingMode), autoBrake: personal?.autoBrake ?? true };
  const newNick = personal?.limits?.newNickWeek != null;
  const initial = initialCustomValues(personal ?? {}, bounds);

  const [mode, setMode] = useState<PacingMode>(saved.mode);
  const [autoBrake, setAutoBrake] = useState(saved.autoBrake);
  const [texts, setTexts] = useState<Record<PacingField, string>>({
    invitesPerDay: String(initial.invitesPerDay),
    newContactsPerDay: String(initial.newContactsPerDay),
    messagesPerDay: String(initial.messagesPerDay),
  });
  const [confirmed, setConfirmed] = useState<Record<RiskAction, boolean>>({ custom: false, brake: false });
  const [asking, setAsking] = useState<RiskAction | null>(null);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const name = connection.name ?? "nick này";
  const formId = useId();

  // Số hôm nay của chế độ An toàn: đang ở An toàn thì lấy đúng số BE đang áp (đã tính phanh); không thì tính theo tuổi nick.
  const safeNumbers =
    saved.mode === "safe" && personal?.limits
      ? { invitesPerDay: personal.limits.invitesPerDay, newContactsPerDay: personal.limits.newContactsPerDay, messagesPerDay: personal.limits.messagesPerDay }
      : safeToday(personal?.limits?.newNickWeek, bounds);

  const parsed = Object.fromEntries(pacingFields.map((f) => [f, parseLimit(f, texts[f], ceilingFor(f, bounds))])) as Record<
    PacingField,
    ReturnType<typeof parseLimit>
  >;

  function chooseMode(next: PacingMode) {
    setProblem(null);
    if (next === "custom" && needsRiskConfirm(saved, { mode: "custom", autoBrake }) && !confirmed.custom) {
      setAsking("custom");
      return;
    }
    setMode(next);
  }

  function chooseBrake(next: boolean) {
    setProblem(null);
    if (!next && needsRiskConfirm(saved, { mode: "custom", autoBrake: false }) && !confirmed.brake) {
      setAsking("brake");
      return;
    }
    setAutoBrake(next);
  }

  function acceptRisk(action: RiskAction) {
    setConfirmed((c) => ({ ...c, [action]: true }));
    if (action === "custom") setMode("custom");
    else setAutoBrake(false);
    setAsking(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    const next = { mode, autoBrake: mode === "safe" ? true : autoBrake };
    if (mode === "custom" && pacingFields.some((f) => !parsed[f].ok)) return;
    const risky = needsRiskConfirm(saved, next);
    // Hộp xác nhận đã hiện khi chọn; phòng trường hợp lỡ bỏ qua thì hỏi lại thay vì gửi.
    if (risky && next.mode === "custom" && saved.mode === "safe" && !confirmed.custom) return setAsking("custom");
    if (risky && !next.autoBrake && !confirmed.brake) return setAsking("brake");

    const value = (f: PacingField) => {
      const p = parsed[f];
      return mode === "custom" && p.ok ? p.value : null;
    };
    const body: Body = {
      mode,
      invitesPerDay: value("invitesPerDay"),
      newContactsPerDay: value("newContactsPerDay"),
      messagesPerDay: value("messagesPerDay"),
      autoBrake: next.autoBrake,
      confirmRisk: risky,
    };
    setBusy(true);
    setProblem(null);
    const result = await call(() => api.PUT("/channels/zalo-personal/{connectionId}/pacing", { params: { path: { connectionId: connection.id } }, body }));
    setBusy(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
  }

  const fieldErrors = problem?.fieldErrors ?? {};
  const otherError = problem && Object.keys(fieldErrors).length === 0 ? problemMessage(problem) : null;

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
        {/* Máy tính: 2 cột — chế độ + số mỗi ngày (hoặc các ô Tùy chỉnh) bên trái, luật luôn bật + mẹo bên phải; nút Lưu ở chân
            hộp đứng yên (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu). Điện thoại: sheet trượt từ dưới lên, một cột. */}
        <WideDialogContent size="xl">
          <WideDialogHeader>
            <DialogTitle className="text-lg font-semibold">Nhịp gửi của nick {name}</DialogTitle>
            <DialogDescription className="text-pretty">
              Số lời mời kết bạn và tin nhắn bot được gửi mỗi ngày. Zalo không công bố ngưỡng khóa nick, nên càng chậm càng an toàn. Ở cả
              hai chế độ, tin chào người mới cách nhau 3–8 phút và lời mời kết bạn cách nhau ít nhất 10 phút.
            </DialogDescription>
          </WideDialogHeader>

          <form id={formId} noValidate onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
            <WideDialogBody className="grid content-start gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              {otherError && (
                <Alert variant="destructive" className="lg:col-span-full">
                  <CircleAlert aria-hidden />
                  <AlertDescription>{otherError}</AlertDescription>
                </Alert>
              )}

              <WideDialogSection className="gap-5">
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-semibold">Chế độ</legend>
                  <RadioGroup value={mode} onValueChange={(v) => chooseMode(v === "custom" ? "custom" : "safe")} className="gap-2 sm:grid-cols-2" disabled={busy}>
                    {modes.map((m) => {
                      const active = mode === m.value;
                      const Icon = m.icon;
                      return (
                        <Label
                          key={m.value}
                          htmlFor={`${formId}-${m.value}`}
                          className={cn(
                            "relative flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 font-normal transition-[border-color,background-color] hover:border-primary/30 hover:bg-accent/40",
                            active && "border-primary/50 bg-accent/60 ring-1 ring-primary/20",
                          )}
                        >
                          <span
                            className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", active ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}
                            aria-hidden
                          >
                            <Icon className="size-4" />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="text-sm leading-snug font-medium">{m.label}</span>
                            <span className="text-[13px] leading-snug text-pretty text-muted-foreground">{m.text}</span>
                          </span>
                          <RadioGroupItem id={`${formId}-${m.value}`} value={m.value} className="mt-0.5" />
                        </Label>
                      );
                    })}
                  </RadioGroup>
                </fieldset>

                {mode === "safe" ? (
                  <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-3">
                    <p className="text-sm font-medium">Hôm nay nick này được gửi</p>
                    <dl className="grid grid-cols-3 gap-2">
                      {pacingFields.map((f) => (
                        <div key={f} className="flex flex-col gap-0.5 rounded-lg bg-card p-2.5">
                          <dt className="text-xs text-pretty text-muted-foreground">{pacingFieldInfo[f].label}</dt>
                          <dd className="tabular text-lg font-bold">{safeNumbers[f]}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="text-xs text-pretty text-muted-foreground">
                      Tuần đầu sau khi kết nối: 3 lời mời/ngày, tuần thứ hai: 5, sau đó: {bounds.safeInvitesPerDay}. Khách phản hồi kém thì Remi tự giảm tiếp.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <p className="text-xs text-pretty text-muted-foreground">
                      Câu &quot;Khuyến cáo&quot; cạnh mỗi ô là kinh nghiệm thận trọng của Remi, không phải con số Zalo công bố. Không ô nào vượt được trần hệ
                      thống.
                    </p>
                    {pacingFields.map((f) => (
                      <LimitField
                        key={f}
                        id={`${formId}-${f}`}
                        field={f}
                        text={texts[f]}
                        ceiling={ceilingFor(f, bounds)}
                        newNick={newNick}
                        disabled={busy}
                        error={touched && !parsed[f].ok ? (parsed[f] as { error: string }).error : fieldErrors[f]}
                        onChange={(v) => {
                          setTexts((t) => ({ ...t, [f]: v }));
                          setProblem(null);
                        }}
                      />
                    ))}

                    <label htmlFor={`${formId}-brake`} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border p-3">
                      <span className="flex flex-col gap-1">
                        <span className="text-sm font-medium">Phanh tự động</span>
                        <span className="text-xs text-pretty text-muted-foreground">
                          Nhiều người từ chối, chặn hoặc ít người chấp nhận lời mời thì Remi tự giảm một nửa, nặng hơn thì dừng nhắn người mới 72 giờ. Nên để bật.
                        </span>
                      </span>
                      <Switch id={`${formId}-brake`} checked={autoBrake} disabled={busy} onCheckedChange={(v) => chooseBrake(v === true)} className="mt-0.5" />
                    </label>
                  </div>
                )}
              </WideDialogSection>

              <WideDialogSection>
                <section aria-labelledby={`${formId}-rules`} className="flex flex-col gap-2 rounded-xl border p-3">
                  <h3 id={`${formId}-rules`} className="flex items-center gap-1.5 text-sm font-semibold">
                    <Lock className="size-4 text-muted-foreground" aria-hidden />
                    Luôn bật — không tắt được
                  </h3>
                  <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-pretty text-muted-foreground marker:text-foreground/50">
                    {alwaysOnRules(bounds).map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ol>
                </section>

                <section aria-labelledby={`${formId}-tips`} className="flex flex-col gap-2 rounded-xl bg-tint-butter p-3 text-foreground">
                  <h3 id={`${formId}-tips`} className="flex items-center gap-1.5 text-sm font-semibold">
                    <Lightbulb className="size-4" aria-hidden />
                    Mẹo giữ nick an toàn
                  </h3>
                  <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-pretty">
                    {safetyTips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </section>
              </WideDialogSection>
            </WideDialogBody>

            <WideDialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={busy} className="h-11 sm:h-9">
                Hủy
              </Button>
              <Button type="submit" form={formId} disabled={busy} className="h-11 sm:h-9">
                {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Gauge aria-hidden />}
                {busy ? "Đang lưu..." : "Lưu nhịp gửi"}
              </Button>
            </WideDialogFooter>
          </form>
        </WideDialogContent>
      </Dialog>

      <RiskConfirm action={asking} onCancel={() => setAsking(null)} onAccept={acceptRisk} />
    </>
  );
}

function LimitField({
  id,
  field,
  text,
  ceiling,
  newNick,
  disabled,
  error,
  onChange,
}: {
  id: string;
  field: PacingField;
  text: string;
  ceiling: number;
  newNick: boolean;
  disabled: boolean;
  error: string | undefined;
  onChange: (value: string) => void;
}) {
  const info = pacingFieldInfo[field];
  const advisory = advisoryFor(field, newNick);
  const value = /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;
  const warn = !error && value !== null && value <= ceiling && aboveAdvisory(field, value, newNick);
  const adviceId = `${id}-advice`;
  const warnId = `${id}-warn`;

  return (
    <div className="grid gap-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{info.label}</Label>
        <div className="relative">
          <Input
            id={id}
            inputMode="numeric"
            value={text}
            maxLength={4}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={[describedBy(id, error), adviceId, warn ? warnId : null].filter(Boolean).join(" ")}
            className={cn("h-11 pr-16 tabular-nums sm:h-10", warn && "border-warning bg-warning/[0.06] focus-visible:border-warning focus-visible:ring-warning/30")}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">{info.unit}</span>
        </div>
        {error ? (
          <p id={`${id}-error`} className="flex items-center gap-1.5 text-sm text-destructive">
            <CircleAlert className="size-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Trần hệ thống: {ceiling}</p>
        )}
      </div>
      <div className="flex flex-col gap-1.5 sm:pt-6">
        <p id={adviceId} className="text-sm text-pretty">
          <span className="font-medium">Khuyến cáo:</span> {advisory.hint}{" "}
          <span className="text-xs text-muted-foreground">({advisoryNote.toLowerCase()})</span>
        </p>
        {warn && (
          <p id={warnId} role="status" className="flex items-start gap-1.5 text-sm font-medium text-pretty text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {advisory.warning}
          </p>
        )}
      </div>
    </div>
  );
}

/** Hộp xác nhận rủi ro: phải tích ô mới bấm được "Đồng ý". */
function RiskConfirm({ action, onCancel, onAccept }: { action: RiskAction | null; onCancel: () => void; onAccept: (action: RiskAction) => void }) {
  const [agreed, setAgreed] = useState(false);
  const checkboxId = useId();

  function close() {
    setAgreed(false);
    onCancel();
  }

  return (
    <AlertDialog open={action !== null} onOpenChange={(open) => !open && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{action === "brake" ? "Tắt phanh tự động?" : "Chuyển sang Tùy chỉnh?"}</AlertDialogTitle>
          <AlertDialogDescription>{riskSentence}</AlertDialogDescription>
        </AlertDialogHeader>
        <label
          htmlFor={checkboxId}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
            agreed ? "border-primary/30 bg-muted/60" : "border-warning/40 bg-warning/[0.06]",
          )}
        >
          <Checkbox id={checkboxId} checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
          <span className="text-sm font-medium text-pretty">Tôi hiểu và tự chịu rủi ro nick bị Zalo hạn chế hoặc khóa</span>
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={close}>Giữ như cũ</AlertDialogCancel>
          <AlertDialogAction
            disabled={!agreed}
            onClick={() => {
              if (!action) return;
              setAgreed(false);
              onAccept(action);
            }}
          >
            {action === "brake" ? "Tắt phanh" : "Dùng Tùy chỉnh"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
