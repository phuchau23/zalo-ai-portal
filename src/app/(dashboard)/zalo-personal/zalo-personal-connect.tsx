"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  CircleX,
  EyeOff,
  FlaskConical,
  Hourglass,
  LoaderCircle,
  MonitorX,
  RefreshCw,
  ScanQrCode,
  ShieldAlert,
  Smartphone,
  UserRoundCheck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { IconTile, type Tone } from "@/components/common/icon-tile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogFooter, WideDialogHeader } from "@/components/common/wide-dialog";
import { call } from "@/lib/api/call";
import { api, type Schemas } from "@/lib/api/client";
import { simulateZaloPersonal, type SimulateCommand } from "@/lib/api/dev-simulate";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { cn } from "@/lib/utils";
import { isTerminalLogin, loginCopy, loginStateFromPoll, qrImageSrc, type LoginState } from "@/lib/zalo-personal";

type LoginStatus = Schemas["PersonalLoginStatusResponse"];

const pollMs = 2000;

const risks: { icon: LucideIcon; tone: Tone; title: string; text: string }[] = [
  {
    icon: ShieldAlert,
    tone: "warning",
    title: "Đây là kết nối không chính thức.",
    text: "Zalo không có cách kết nối chính thức cho nick cá nhân. Zalo có thể hạn chế hoặc khóa nick, và Remi không lấy lại được nick đã bị khóa.",
  },
  {
    icon: UserRoundCheck,
    tone: "primary",
    title: "Dùng nick đã dùng bình thường một thời gian.",
    text: "Nick có ảnh đại diện, có bạn bè, đã nhắn tin qua lại. Không dùng nick vừa tạo.",
  },
  {
    icon: MonitorX,
    tone: "primary",
    title: "Đừng mở Zalo Web (chat.zalo.me) bằng nick này.",
    text: "Mở Zalo Web là bot bị ngắt. Zalo trên điện thoại vẫn dùng bình thường.",
  },
  { icon: UsersRound, tone: "primary", title: "Bot không đọc tin trong nhóm.", text: "Chỉ trả lời tin nhắn riêng gửi tới nick." },
  {
    icon: EyeOff,
    tone: "primary",
    title: "Chuyện riêng được giữ riêng.",
    text: "Bạn bè trên Zalo nhắn tới: Remi chỉ lưu tên, không lưu nội dung, cho tới khi bạn đánh dấu người đó là khách.",
  },
];

/** Bước 1: nói rõ rủi ro, bắt buộc tích ô xác nhận rồi mới sang bước quét QR. */
export function RiskDialog({ open, onCancel, onAccept }: { open: boolean; onCancel: () => void; onAccept: () => void }) {
  const [agreed, setAgreed] = useState(false);
  const checkboxId = useId();

  function close() {
    setAgreed(false);
    onCancel();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      {/* Máy tính: các điều cần biết xếp lưới 2 cột (rủi ro chính trải ngang trên cùng), ô xác nhận ngay dưới, nút ở chân hộp
          đứng yên (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu). Điện thoại: sheet trượt từ dưới lên, một cột. */}
      <WideDialogContent size="lg">
        <WideDialogHeader>
          <DialogTitle className="text-lg font-semibold">Trước khi kết nối Zalo cá nhân</DialogTitle>
          <DialogDescription className="text-pretty">Đọc kỹ vài điều dưới đây. Remi không bao giờ hỏi mật khẩu Zalo, bạn chỉ cần quét mã QR.</DialogDescription>
        </WideDialogHeader>

        <WideDialogBody className="flex flex-col gap-4">
          <ul className="grid gap-3 md:grid-cols-2">
            {risks.map((r, i) => (
              <li
                key={r.title}
                className={cn(
                  "flex items-start gap-3 md:rounded-xl md:border md:bg-card md:p-3",
                  i === 0 && "md:col-span-2 md:border-warning/30 md:bg-warning/[0.04]",
                )}
              >
                <IconTile icon={r.icon} tone={r.tone} size="sm" />
                <p className="text-sm text-pretty">
                  <span className="font-semibold">{r.title}</span> <span className="text-muted-foreground">{r.text}</span>
                </p>
              </li>
            ))}
          </ul>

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
        </WideDialogBody>

        <WideDialogFooter>
          <Button type="button" variant="outline" onClick={close} className="h-11 sm:h-9">
            Để sau
          </Button>
          <Button
            type="button"
            disabled={!agreed}
            onClick={() => {
              setAgreed(false);
              onAccept();
            }}
            className="h-11 sm:h-9"
          >
            Tiếp tục
          </Button>
        </WideDialogFooter>
      </WideDialogContent>
    </Dialog>
  );
}

function cancelLogin(loginId: string) {
  void call(() => api.POST("/channels/zalo-personal/login/{loginId}/cancel", { params: { path: { loginId } } }));
}

/**
 * Bước 2: tạo phiên đăng nhập (khi hộp mở), hỏi trạng thái mỗi 2 giây tới khi xong / hết hạn / bị từ chối / lỗi.
 * Đóng hộp (Hủy, Esc, rời trang) giữa chừng → báo máy chủ hủy phiên để không giữ mã QR treo.
 * `rescanName`: quét lại cho nick đã có (phiên hết hạn) — cùng luồng, máy chủ tự nhận ra nick cũ.
 * `rescanUid`: uid của nick đó — chỉ để nút "Giả lập quét" (dev) đăng nhập lại đúng nick cũ thay vì tạo nick mới.
 */
export function QrLoginDialog({
  rescanName,
  rescanUid = null,
  fakeMode,
  onClose,
  onConnected,
}: {
  rescanName: string | null;
  rescanUid?: string | null;
  fakeMode: boolean;
  onClose: () => void;
  onConnected: (displayName: string | null) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [loginId, setLoginId] = useState<string | null>(null);
  const [state, setState] = useState<LoginState>("starting");
  const [status, setStatus] = useState<LoginStatus | null>(null);
  const [startProblem, setStartProblem] = useState<ApiProblem | null>(null);
  const terminal = isTerminalLogin(state);

  const onConnectedRef = useRef(onConnected);
  const liveRef = useRef({ loginId, terminal });
  useEffect(() => {
    onConnectedRef.current = onConnected;
    liveRef.current = { loginId, terminal };
  });

  // Tạo phiên đăng nhập mỗi lần mở hộp / bấm "Tạo mã mới".
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await call(() => api.POST("/channels/zalo-personal/login"));
      if (cancelled) {
        if (result.ok) cancelLogin(result.data.loginId); // phiên mở thừa (hộp đã đóng) → hủy luôn
        return;
      }
      if (result.ok) setLoginId(result.data.loginId);
      else setStartProblem(result.problem);
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Hỏi trạng thái tới khi gặp trạng thái cuối.
  useEffect(() => {
    if (!loginId || terminal) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      const result = await call(() => api.GET("/channels/zalo-personal/login/{loginId}", { params: { path: { loginId } } }));
      if (cancelled) return;
      const next = loginStateFromPoll(result.ok ? { ok: true, state: result.data.state } : { ok: false, status: result.problem.status });
      if (result.ok) setStatus(result.data);
      if (next) {
        setState(next);
        // Ghi ngay (không chờ render): nếu hộp đóng liền sau khi xong, không được hủy phiên đã đăng nhập thành công.
        liveRef.current = { loginId, terminal: isTerminalLogin(next) };
      }
      if (next === "success") {
        onConnectedRef.current(result.ok ? result.data.displayName : null);
        return;
      }
      if (!next || !isTerminalLogin(next)) timer = setTimeout(() => void tick(), pollMs);
    };
    void tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loginId, terminal]);

  // Rời trang / đóng hộp giữa chừng → hủy phiên.
  useEffect(
    () => () => {
      const { loginId: id, terminal: done } = liveRef.current;
      if (id && !done) cancelLogin(id);
    },
    [],
  );

  function restart() {
    setLoginId(null);
    setState("starting");
    setStatus(null);
    setStartProblem(null);
    setAttempt((a) => a + 1);
  }

  const copy = loginCopy(state, status?.error);
  const qrSrc = state === "qr" ? qrImageSrc(status?.qrPng) : null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* Máy tính: 2 cột — mã QR + trạng thái bên trái, các bước quét (và nút giả lập ở dev) bên phải; nút Hủy/Đóng ở chân hộp
          đứng yên (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu). Điện thoại: sheet trượt từ dưới lên, một cột. */}
      <WideDialogContent
        size="md"
        // Đang quét mà lỡ bấm ra ngoài thì không đóng (đóng là hủy phiên); muốn thoát thì bấm Hủy hoặc Esc.
        onInteractOutside={(event) => {
          if (!terminal) event.preventDefault();
        }}
      >
        <WideDialogHeader>
          <DialogTitle className="text-lg font-semibold">{rescanName ? `Quét lại mã QR cho nick ${rescanName}` : "Kết nối Zalo cá nhân"}</DialogTitle>
          <DialogDescription className="text-pretty">
            {rescanName
              ? `Dùng đúng nick ${rescanName}. Quét bằng nick khác sẽ thành một nick mới.`
              : "Quét mã bằng ứng dụng Zalo trên điện thoại của nick muốn kết nối."}
          </DialogDescription>
        </WideDialogHeader>

        <WideDialogBody className="py-5">
          {startProblem ? (
            <div className="flex flex-col items-start gap-3">
              <Alert variant="destructive">
                <CircleAlert aria-hidden />
                <AlertDescription>{problemMessage(startProblem)}</AlertDescription>
              </Alert>
              {/* Máy chủ kết nối tạm nghỉ / mất mạng thì thử lại có ích; hết lượt nick hay chưa cấu hình thì không. */}
              {(startProblem.status === 0 || startProblem.status >= 500) && (
                <Button size="sm" className="h-11 sm:h-9" onClick={restart}>
                  <RefreshCw aria-hidden />
                  Thử lại
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[15rem_minmax(0,1fr)] sm:items-start">
              <div className="flex flex-col items-center gap-3">
                <div
                  className="relative flex aspect-square w-full max-w-[15rem] items-center justify-center overflow-hidden rounded-2xl border bg-white p-3"
                  aria-live="polite"
                >
                  {qrSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element -- ảnh QR base64 tạo động, không qua bộ tối ưu ảnh của Next
                    <img src={qrSrc} alt="Mã QR đăng nhập Zalo" className="size-full object-contain [image-rendering:pixelated]" />
                  ) : (
                    <QrPlaceholder state={state} />
                  )}
                </div>
                <p className="flex flex-col items-center gap-0.5 text-center" role="status">
                  <span className="text-sm font-semibold">{copy.title}</span>
                  <span className={cn("text-xs text-pretty", state === "error" ? "text-destructive" : "text-muted-foreground")}>{copy.text}</span>
                </p>
                {(state === "expired" || state === "declined" || state === "error") && (
                  <Button size="sm" className="h-11 sm:h-9" onClick={restart}>
                    <RefreshCw aria-hidden />
                    {state === "error" ? "Thử lại" : "Tạo mã mới"}
                  </Button>
                )}
              </div>

              <div className="flex flex-col gap-3">
                <ol className="flex flex-col gap-2.5">
                  <Step n={1}>Mở Zalo trên điện thoại, đăng nhập đúng nick muốn kết nối.</Step>
                  <Step n={2}>Bấm biểu tượng quét mã QR ở góc trên (cạnh ô tìm kiếm).</Step>
                  <Step n={3}>Quét mã QR bên cạnh.</Step>
                  <Step n={4}>Bấm xác nhận đăng nhập trên điện thoại.</Step>
                </ol>
                <p className="flex items-start gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-pretty text-muted-foreground sm:hidden">
                  <Smartphone className="mt-px size-3.5 shrink-0" aria-hidden />
                  Đang mở trang này trên chính điện thoại cần quét? Hãy mở trang Zalo cá nhân trên máy tính để quét mã.
                </p>
                {/* Chỉ có khi đã có phiên (loginId) — tức không có startProblem — nên đặt trong cột các bước là đủ. */}
                {fakeMode && loginId && !terminal && <LoginSimulator loginId={loginId} uid={rescanUid} displayName={rescanName ?? "Nick thử"} />}
              </div>
            </div>
          )}
        </WideDialogBody>

        <WideDialogFooter>
          <Button type="button" variant="outline" onClick={onClose} className="h-11 sm:h-9">
            {terminal || startProblem ? "Đóng" : "Hủy"}
          </Button>
        </WideDialogFooter>
      </WideDialogContent>
    </Dialog>
  );
}

function QrPlaceholder({ state }: { state: LoginState }) {
  const look: Record<Exclude<LoginState, "qr">, { icon: LucideIcon; className: string; spin?: boolean }> = {
    starting: { icon: LoaderCircle, className: "text-muted-foreground", spin: true },
    scanned: { icon: Smartphone, className: "text-success" },
    success: { icon: CircleCheck, className: "text-success" },
    expired: { icon: Hourglass, className: "text-muted-foreground" },
    declined: { icon: CircleX, className: "text-muted-foreground" },
    error: { icon: CircleAlert, className: "text-destructive" },
  };
  // state "qr" nhưng ảnh lỗi/chưa tới → coi như đang tạo mã.
  const { icon: Icon, className, spin } = state === "qr" ? look.starting : look[state];
  return (
    <span className="flex flex-col items-center gap-2" aria-hidden>
      {state === "starting" || state === "qr" ? <ScanQrCode className="size-16 text-muted-foreground/30" /> : null}
      <Icon className={cn("size-10", className, spin && "animate-spin motion-reduce:animate-none")} />
    </span>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-sm">
      <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-active-gradient text-xs font-bold text-white" aria-hidden>
        {n}
      </span>
      <span className="pt-1 text-pretty">
        <span className="sr-only">Bước {n}: </span>
        {children}
      </span>
    </li>
  );
}

/** Nút giả lập trong hộp QR — chỉ khi sidecar chạy giả lập (dev). */
function LoginSimulator({ loginId, uid, displayName }: { loginId: string; uid: string | null; displayName: string }) {
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(command: SimulateCommand) {
    setBusy(true);
    setProblem(null);
    const result = await simulateZaloPersonal(command);
    setBusy(false);
    if (!result.ok) setProblem(result.problem);
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <FlaskConical className="size-3.5" aria-hidden />
        Giả lập (chỉ môi trường dev)
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ action: "scan_qr", loginId, uid: uid ?? undefined, displayName })}>
          Giả lập quét
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ action: "decline_qr", loginId })}>
          Giả lập từ chối
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ action: "expire_qr", loginId })}>
          Giả lập hết hạn
        </Button>
      </div>
      {problem && <p className="text-xs text-destructive">{problemMessage(problem)}</p>}
    </div>
  );
}
