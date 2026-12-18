"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, ScanQrCode } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Button } from "@/components/ui/button";
import { call } from "@/lib/api/call";
import { api, type ChannelConnection, type ChannelsInfo } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { isPersonal, personalSlots } from "@/lib/zalo-personal";
import { QrLoginDialog, RiskDialog } from "./zalo-personal-connect";
import { PacingDialog } from "./zalo-personal-pacing";
import { PeersDialog } from "./zalo-personal-peers";
import { PersonalSettingsDialog } from "./zalo-personal-settings";

/** Thông báo ngắn sau thao tác, tự ẩn sau vài giây. */
const flashMs = 8000;

/** Thao tác trên một nick (trang chi tiết nick gắn vào nút). */
export type NickActions = {
  busy: boolean;
  onReconnect: () => void;
  onRescan: () => void;
  onSettings: () => void;
  onPeers: () => void;
  onPacing: () => void;
  onDisconnect: () => void;
};

/**
 * Điều khiển nick Zalo cá nhân (trang Zalo cá nhân + trang chi tiết nick): kết nối (hộp cảnh báo rủi ro → mã QR), kết nối lại /
 * quét lại, cài đặt, người quen, nhịp gửi, ngắt kết nối, thông báo kết quả. Trả về thao tác cho từng nick + phần thông báo + các hộp
 * thoại để trang tự đặt. Thao tác chỉ dành cho chủ doanh nghiệp (BE kiểm quyền lại).
 */
export function usePersonalChannel({
  info,
  reload,
  onDisconnected,
}: {
  info: ChannelsInfo | undefined;
  reload: () => void;
  /** Ngắt nick thành công (trang chi tiết quay về trang Zalo cá nhân). */
  onDisconnected?: (c: ChannelConnection) => void;
}) {
  const [riskOpen, setRiskOpen] = useState(false);
  const [qr, setQr] = useState<{ rescanName: string | null; rescanUid?: string } | null>(null);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [peersId, setPeersId] = useState<string | null>(null);
  const [pacingId, setPacingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ChannelConnection | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const [needsQr, setNeedsQr] = useState<ChannelConnection | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), flashMs);
    return () => clearTimeout(timer);
  }, [flash]);

  const nicks = (info?.connections ?? []).filter(isPersonal);
  const configured = info?.personalConfigured ?? false;
  const fakeMode = info?.personalFakeMode ?? false;
  const slots = info ? personalSlots(info) : { used: 0, max: 0, full: true };
  const settingsFor = nicks.find((c) => c.id === settingsId) ?? null;
  const peersFor = nicks.find((c) => c.id === peersId) ?? null;
  const pacingFor = nicks.find((c) => c.id === pacingId) ?? null;

  function begin() {
    setActionProblem(null);
    setNeedsQr(null);
    setFlash(null);
  }

  function rescan(c: ChannelConnection) {
    begin();
    setQr({ rescanName: c.name ?? "này", rescanUid: c.externalId });
  }

  async function reconnect(c: ChannelConnection) {
    begin();
    setBusyId(c.id);
    const result = await call(() => api.POST("/channels/zalo-personal/{connectionId}/reconnect", { params: { path: { connectionId: c.id } } }));
    setBusyId(null);
    if (result.ok) setFlash(`Đang kết nối lại nick ${c.name ?? ""}. Trạng thái sẽ tự cập nhật sau vài giây.`);
    else if (result.problem.code === "zalo_personal_needs_qr") setNeedsQr(c);
    else setActionProblem(result.problem);
    reload();
  }

  async function disconnect(c: ChannelConnection) {
    begin();
    const result = await call(() => api.DELETE("/channels/{connectionId}", { params: { path: { connectionId: c.id } } }));
    if (result.ok) {
      setFlash(`Đã ngắt nick ${c.name ?? ""}. Hội thoại cũ vẫn nằm trong Hộp thư.`);
      onDisconnected?.(c);
    } else setActionProblem(result.problem);
    reload();
  }

  function startConnect() {
    begin();
    setRiskOpen(true);
  }

  function actionsFor(c: ChannelConnection): NickActions {
    return {
      busy: busyId === c.id,
      onReconnect: () => void reconnect(c),
      onRescan: () => rescan(c),
      onSettings: () => {
        begin();
        setSettingsId(c.id);
      },
      onPeers: () => {
        begin();
        setPeersId(c.id);
      },
      onPacing: () => {
        begin();
        setPacingId(c.id);
      },
      onDisconnect: () => setConfirm(c),
    };
  }

  const alerts = (
    <>
      {flash && (
        <Alert variant="success" role="status">
          <CircleCheck aria-hidden />
          <AlertDescription>{flash}</AlertDescription>
        </Alert>
      )}
      {actionProblem && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>{problemMessage(actionProblem)}</AlertDescription>
        </Alert>
      )}
      {needsQr && (
        <Alert variant="warning">
          <ScanQrCode aria-hidden />
          <AlertTitle>Phiên đăng nhập của nick {needsQr.name ?? ""} đã hết hạn</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            Không kết nối lại bằng phiên cũ được nữa, cần quét mã QR lần nữa.
            {configured && (
              <Button size="sm" onClick={() => rescan(needsQr)}>
                <ScanQrCode aria-hidden />
                Quét lại mã QR
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
    </>
  );

  const dialogs = (
    <>
      <RiskDialog
        open={riskOpen}
        onCancel={() => setRiskOpen(false)}
        onAccept={() => {
          setRiskOpen(false);
          setQr({ rescanName: null });
        }}
      />

      {qr && (
        <QrLoginDialog
          rescanName={qr.rescanName}
          rescanUid={qr.rescanUid ?? null}
          fakeMode={fakeMode}
          onClose={() => {
            setQr(null);
            reload();
          }}
          onConnected={(displayName) => {
            setQr(null);
            setFlash(`Đã kết nối nick ${displayName ?? "Zalo cá nhân"}. Bot bắt đầu trả lời khách nhắn vào nick này.`);
            reload();
          }}
        />
      )}

      {settingsFor && (
        <PersonalSettingsDialog
          connection={settingsFor}
          onClose={() => setSettingsId(null)}
          onSaved={() => {
            setSettingsId(null);
            setFlash(`Đã lưu cài đặt nick ${settingsFor.name ?? ""}.`);
            reload();
          }}
        />
      )}

      {peersFor && <PeersDialog connection={peersFor} onClose={() => setPeersId(null)} onChanged={reload} />}

      {pacingFor && (
        <PacingDialog
          connection={pacingFor}
          bounds={info?.personalPacing}
          onClose={() => setPacingId(null)}
          onSaved={() => {
            setPacingId(null);
            setFlash(`Đã lưu nhịp gửi của nick ${pacingFor.name ?? ""}. Áp dụng ngay từ lượt gửi tiếp theo.`);
            reload();
          }}
        />
      )}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ngắt kết nối nick {confirm?.name ?? ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              Bot ngừng trả lời tin nhắn gửi tới nick này và Remi xóa phiên đăng nhập đã lưu. Hội thoại cũ vẫn giữ trong Hộp thư. Muốn dùng lại thì
              quét mã QR lần nữa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (confirm) void disconnect(confirm);
                setConfirm(null);
              }}
            >
              Ngắt kết nối
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  return { nicks, configured, fakeMode, slots, startConnect, actionsFor, alerts, dialogs };
}
