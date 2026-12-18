"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogFooter, WideDialogHeader } from "@/components/common/wide-dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { call } from "@/lib/api/call";
import { api, type ChannelConnection, type Schemas } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { maxPauseMinutes, parsePauseMinutes } from "@/lib/zalo-personal";

type Values = Schemas["PersonalSettingsRequest"];

/** Cài đặt một nick Zalo cá nhân (chỉ chủ doanh nghiệp): bạn bè có phải khách không, bot tạm im bao lâu khi chủ nick nhắn tay. */
export function PersonalSettingsDialog({
  connection,
  onClose,
  onSaved,
}: {
  connection: ChannelConnection;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Values>({
    treatFriendsAsCustomers: connection.personal?.treatFriendsAsCustomers ?? false,
    staffPauseMinutes: connection.personal?.staffPauseMinutes ?? 30,
  });
  const [minutesText, setMinutesText] = useState(String(values.staffPauseMinutes));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  const parsed = parsePauseMinutes(minutesText);
  const minutesError = touched && !parsed.ok ? parsed.error : problem?.fieldErrors.staffPauseMinutes;
  const otherError = problem && !problem.fieldErrors.staffPauseMinutes ? problemMessage(problem) : null;
  const name = connection.name ?? "nick này";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!parsed.ok) return;
    setBusy(true);
    setProblem(null);
    const body: Values = { ...values, staffPauseMinutes: parsed.value };
    const result = await call(() =>
      api.PUT("/channels/zalo-personal/{connectionId}/settings", { params: { path: { connectionId: connection.id } }, body }),
    );
    setBusy(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      {/* Máy tính: 2 cột — bạn bè có phải khách không | bot tạm im bao lâu; nút Lưu ở chân hộp đứng yên
          (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu). Điện thoại: sheet trượt từ dưới lên, một cột. */}
      <WideDialogContent size="md">
        <WideDialogHeader>
          <DialogTitle className="text-lg font-semibold">Cài đặt nick {name}</DialogTitle>
          <DialogDescription className="text-pretty">Áp dụng cho tin nhắn mới gửi tới nick này.</DialogDescription>
        </WideDialogHeader>

        <form noValidate onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
          <WideDialogBody className="grid content-start gap-x-8 gap-y-5 md:grid-cols-2">
            {otherError && (
              <Alert variant="destructive" className="md:col-span-full">
                <CircleAlert aria-hidden />
                <AlertDescription>{otherError}</AlertDescription>
              </Alert>
            )}

            <label htmlFor="zp-friends" className="flex cursor-pointer items-start justify-between gap-4 self-start rounded-xl border p-3">
              <span className="flex flex-col gap-1">
                <span className="text-sm font-medium">Coi bạn bè Zalo là khách</span>
                <span className="text-xs text-pretty text-muted-foreground">
                  Tắt (nên dùng): tin của bạn bè được giữ riêng tư — Remi chỉ lưu tên, không đọc nội dung, cho tới khi bạn đánh dấu người đó là
                  khách trong mục &quot;Người quen nhắn&quot;. Bật: bot trả lời cả bạn bè như khách.
                </span>
              </span>
              <Switch
                id="zp-friends"
                checked={values.treatFriendsAsCustomers}
                disabled={busy}
                onCheckedChange={(v) => setValues((prev) => ({ ...prev, treatFriendsAsCustomers: v === true }))}
                className="mt-0.5"
              />
            </label>

            <Field
              id="zp-pause"
              label="Bot tạm im (phút) khi chủ nick nhắn tay trên điện thoại"
              hint={`Bạn nhắn tay cho khách thì bot im ở hội thoại đó chừng ấy phút để không chen vào. 0 = không tạm im. Tối đa ${maxPauseMinutes} (1 ngày), thường dùng 30.`}
              error={minutesError}
            >
              <div className="relative sm:max-w-40">
                <Input
                  id="zp-pause"
                  inputMode="numeric"
                  value={minutesText}
                  disabled={busy}
                  maxLength={4}
                  onChange={(e) => {
                    setMinutesText(e.target.value);
                    setProblem(null);
                  }}
                  onBlur={() => setTouched(true)}
                  aria-invalid={Boolean(minutesError)}
                  aria-describedby={describedBy("zp-pause", minutesError, true)}
                  className="h-11 pr-14 tabular-nums sm:h-10"
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">phút</span>
              </div>
            </Field>
          </WideDialogBody>

          <WideDialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy} className="h-11 sm:h-9">
              Hủy
            </Button>
            <Button type="submit" disabled={busy} className="h-11 sm:h-9">
              {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {busy ? "Đang lưu..." : "Lưu cài đặt"}
            </Button>
          </WideDialogFooter>
        </form>
      </WideDialogContent>
    </Dialog>
  );
}
