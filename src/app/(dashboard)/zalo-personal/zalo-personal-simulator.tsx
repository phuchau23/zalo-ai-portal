"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, CircleAlert, CircleCheck, FastForward, FlaskConical, MonitorX, SendHorizontal, ServerCrash, Smartphone, Sticker, TimerOff, UserRoundMinus, UserRoundPlus, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ChannelConnection } from "@/lib/api/client";
import { simulateZaloPersonal, type SimulateCommand } from "@/lib/api/dev-simulate";
import { problemMessage } from "@/lib/api/problem";

/**
 * Bảng giả lập một nick (chỉ hiện khi sidecar chạy giả lập ở môi trường dev — `personalFakeMode`): khách nhắn, chủ nick nhắn tay
 * trên điện thoại, sự kiện bạn bè, các sự cố mất kết nối. Dùng để thử toàn bộ luồng khi chưa có nick thật.
 */
export function PersonalSimulator({ connection, onDone }: { connection: ChannelConnection; onDone: () => void }) {
  const p = useId();
  const connectionId = connection.id;
  const [uid, setUid] = useState("fake-khach-1");
  const [name, setName] = useState("Khách thử");
  const [text, setText] = useState("Cho mình hỏi giá dịch vụ bên mình với");
  const [isFriend, setIsFriend] = useState(false);
  const [group, setGroup] = useState(false);
  const [selfText, setSelfText] = useState("Dạ chị chờ em chút, em báo giá ngay ạ");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(label: string, command: SimulateCommand) {
    setBusy(true);
    setOutcome(null);
    const result = await simulateZaloPersonal(command);
    setBusy(false);
    setOutcome(result.ok ? { ok: true, text: `Đã giả lập: ${label}.` } : { ok: false, text: problemMessage(result.problem) });
    if (result.ok) onDone();
  }

  function sendIncoming(event: FormEvent) {
    event.preventDefault();
    if (!uid.trim() || !text.trim()) return;
    void run(group ? "tin trong nhóm (bot phải bỏ qua)" : "khách nhắn", {
      action: "incoming",
      connectionId,
      fromUid: uid.trim(),
      fromName: name.trim() || undefined,
      text: text.trim(),
      isFriend,
      group,
    });
  }

  /** Sticker giả của sidecar (connectors/zalo-personal/CONTRACT.md §7): 1 giơ ngón cái "ok", 2 "cảm ơn", 3 "haha", 4 không chữ khóa. */
  function sendSticker(stickerId: string, label: string) {
    if (!uid.trim()) return;
    void run(`khách gửi sticker ${label}`, {
      action: "incoming",
      connectionId,
      fromUid: uid.trim(),
      fromName: name.trim() || undefined,
      text: "",
      kind: "sticker",
      stickerId,
      isFriend,
    });
  }

  function sendSelf(event: FormEvent) {
    event.preventDefault();
    if (!uid.trim() || !selfText.trim()) return;
    void run("chủ nick nhắn tay", { action: "self_message", connectionId, toUid: uid.trim(), text: selfText.trim() });
  }

  return (
    <details className="group rounded-xl border border-dashed bg-card/60">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <FlaskConical className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 truncate">Giả lập Zalo cá nhân (chỉ môi trường dev) · {connection.name ?? connection.externalId}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>

      <div className="flex flex-col gap-4 border-t border-dashed p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <SimField id={`${p}-uid`} label="Mã Zalo (uid) của khách">
            <Input id={`${p}-uid`} value={uid} onChange={(e) => setUid(e.target.value)} maxLength={100} className="h-11 font-mono sm:h-9" />
          </SimField>
          <SimField id={`${p}-name`} label="Tên khách">
            <Input id={`${p}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="h-11 sm:h-9" />
          </SimField>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={sendIncoming} className="flex flex-col gap-2.5 rounded-xl bg-muted/40 p-3">
            <p className="text-sm font-semibold">Khách nhắn</p>
            <SimField id={`${p}-text`} label="Nội dung">
              <Input id={`${p}-text`} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} className="h-11 bg-card sm:h-9" />
            </SimField>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <CheckRow id={`${p}-friend`} checked={isFriend} onChange={setIsFriend} label="Là bạn bè" />
              <CheckRow id={`${p}-group`} checked={group} onChange={setGroup} label="Nhắn trong nhóm" />
            </div>
            <Button type="submit" size="sm" disabled={busy || !uid.trim() || !text.trim()} className="w-fit">
              <SendHorizontal aria-hidden />
              Gửi tin của khách
            </Button>
            <div className="flex flex-col gap-1.5 border-t border-dashed pt-2.5">
              <p className="text-xs text-muted-foreground">Hoặc khách gửi sticker (giả lập không có hình, bot hiểu qua chữ khóa):</p>
              <div className="flex flex-wrap gap-2">
                <SimButton icon={Sticker} disabled={busy || !uid.trim()} onClick={() => sendSticker("1", "giơ ngón cái")}>
                  Giơ ngón cái
                </SimButton>
                <SimButton icon={Sticker} disabled={busy || !uid.trim()} onClick={() => sendSticker("2", "cảm ơn")}>
                  Cảm ơn
                </SimButton>
                <SimButton icon={Sticker} disabled={busy || !uid.trim()} onClick={() => sendSticker("3", "cười")}>
                  Cười haha
                </SimButton>
                <SimButton icon={Sticker} disabled={busy || !uid.trim()} onClick={() => sendSticker("4", "không rõ nghĩa")}>
                  Không rõ nghĩa
                </SimButton>
              </div>
            </div>
          </form>

          <form onSubmit={sendSelf} className="flex flex-col gap-2.5 rounded-xl bg-muted/40 p-3">
            <p className="text-sm font-semibold">Chủ nick nhắn tay trên điện thoại</p>
            <SimField id={`${p}-self`} label="Nội dung gửi cho khách ở trên">
              <Input id={`${p}-self`} value={selfText} onChange={(e) => setSelfText(e.target.value)} maxLength={1000} className="h-11 bg-card sm:h-9" />
            </SimField>
            <Button type="submit" size="sm" disabled={busy || !uid.trim() || !selfText.trim()} className="w-fit">
              <Smartphone aria-hidden />
              Gửi như chủ nick
            </Button>
          </form>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">Bạn bè và sự cố</p>
          <div className="flex flex-wrap gap-2">
            <SimButton icon={UserRoundPlus} disabled={busy || !uid.trim()} onClick={() => void run("kết bạn", { action: "friend", connectionId, uid: uid.trim(), event: "add" })}>
              Kết bạn với khách
            </SimButton>
            <SimButton icon={UserRoundMinus} disabled={busy || !uid.trim()} onClick={() => void run("hủy kết bạn", { action: "friend", connectionId, uid: uid.trim(), event: "remove" })}>
              Hủy kết bạn
            </SimButton>
            <SimButton icon={MonitorX} disabled={busy} onClick={() => void run("mở Zalo Web nơi khác", { action: "close", connectionId, code: 3000 })}>
              Mở Zalo Web nơi khác
            </SimButton>
            <SimButton icon={WifiOff} disabled={busy} onClick={() => void run("rớt mạng", { action: "close", connectionId, code: 1006 })}>
              Rớt mạng
            </SimButton>
            <SimButton icon={TimerOff} disabled={busy} onClick={() => void run("phiên hết hạn", { action: "session_expired", connectionId })}>
              Phiên hết hạn
            </SimButton>
            <SimButton icon={ServerCrash} disabled={busy} onClick={() => void run("proxy hỏng", { action: "proxy_fail", connectionId })}>
              Proxy hỏng
            </SimButton>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">Tua nhanh thời gian</p>
          <p className="text-xs text-pretty text-muted-foreground">
            Dồn mọi mốc giờ của nick này về quá khứ, rồi chạy ngay các việc tới hạn và job dọn dẹp — để thử “im 24 giờ → Cần gọi điện”, “đang tư
            vấn im 14 ngày → Đã nguội”, “30 ngày không ai xử lý → Lưu trữ” mà không phải chờ. Việc gửi tin chỉ chạy trong khung giờ được nhắn.
          </p>
          <div className="flex flex-wrap gap-2">
            {[1, 3, 15, 31].map((days) => (
              <SimButton key={days} icon={FastForward} disabled={busy} onClick={() => void run(`tua nhanh ${days} ngày`, { action: "time_travel", connectionId, days })}>
                +{days} ngày
              </SimButton>
            ))}
          </div>
        </div>

        {outcome && (
          <p role={outcome.ok ? "status" : "alert"} className={outcome.ok ? "flex items-center gap-1.5 text-sm text-success" : "flex items-center gap-1.5 text-sm text-destructive"}>
            {outcome.ok ? <CircleCheck className="size-4 shrink-0" aria-hidden /> : <CircleAlert className="size-4 shrink-0" aria-hidden />}
            {outcome.text}
          </p>
        )}
      </div>
    </details>
  );
}

function SimField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

function CheckRow({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label htmlFor={id} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      {label}
    </label>
  );
}

function SimButton({
  icon: Icon,
  disabled,
  onClick,
  children,
}: {
  icon: typeof WifiOff;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={onClick}>
      <Icon aria-hidden />
      {children}
    </Button>
  );
}
