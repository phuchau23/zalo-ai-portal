"use client";

import { useState } from "react";
import { CircleAlert, CircleCheck, EyeOff, Info, LoaderCircle, UserRoundCheck, UsersRound } from "lucide-react";
import { PersonAvatar } from "@/components/common/person-avatar";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogHeader } from "@/components/common/wide-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { call } from "@/lib/api/call";
import { api, type ChannelConnection } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { formatDateTime } from "@/lib/format";
import { useApiQuery, useNow } from "@/lib/use-api-data";
import { elapsed } from "../inbox/inbox-utils";
import { peerActions, peerDecisionText, peerName, peerTabs, type PeerKind, type ZaloPeer } from "@/lib/zalo-personal";

/**
 * "Người quen nhắn": ai đã nhắn vào nick, chia ba nhóm. Bạn bè nhắn tới nằm ở "Chờ phân loại" (chỉ có tên, không có nội dung)
 * tới khi chủ doanh nghiệp chọn là khách hay riêng tư.
 */
export function PeersDialog({ connection, onClose, onChanged }: { connection: ChannelConnection; onClose: () => void; onChanged: () => void }) {
  const [tab, setTab] = useState<PeerKind>("pending");
  const [removed, setRemoved] = useState<Record<string, true>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const now = useNow();
  const { data, problem, loading, stale, reload } = useApiQuery(
    () =>
      call(() =>
        api.GET("/channels/zalo-personal/{connectionId}/peers", { params: { path: { connectionId: connection.id }, query: { kind: tab } } }),
      ),
    `${connection.id}:${tab}`,
  );
  const pending = connection.personal?.pendingPeers ?? 0;

  function changeTab(value: string) {
    const next = peerTabs.find((t) => t.value === value)?.value;
    if (!next) return;
    setTab(next);
    setRemoved({});
    setDone(null);
    setActionProblem(null);
  }

  async function decide(peer: ZaloPeer, kind: "customer" | "private") {
    setBusyId(peer.id);
    setActionProblem(null);
    setDone(null);
    const result = await call(() => api.PUT("/channels/zalo-personal/peers/{peerId}", { params: { path: { peerId: peer.id } }, body: { kind } }));
    setBusyId(null);
    if (!result.ok) return setActionProblem(result.problem);
    setRemoved((prev) => ({ ...prev, [peer.id]: true })); // người này đã sang nhóm khác
    setDone(peerDecisionText(peerName(peer), kind));
    onChanged(); // cập nhật số "chờ phân loại" trên thẻ nick
  }

  const visible = (data ?? []).filter((p) => !removed[p.id]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* Máy tính: hộp rộng, thông báo + thanh tab đứng yên, danh sách xếp 2 cột và chỉ phần danh sách cuộn
          (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu). Điện thoại: sheet trượt từ dưới lên, một cột. */}
      <WideDialogContent size="xl">
        <WideDialogHeader>
          <DialogTitle className="text-lg font-semibold">Người quen nhắn vào {connection.name ?? "nick"}</DialogTitle>
          <DialogDescription className="flex items-start gap-2 rounded-xl bg-muted/60 px-3 py-2.5 text-pretty">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Đây là bạn bè trên Zalo đã nhắn vào nick. Remi chỉ lưu tên, không lưu nội dung, cho tới khi bạn đánh dấu là khách.
          </DialogDescription>
        </WideDialogHeader>

        <Tabs value={tab} onValueChange={changeTab} className="flex min-h-0 flex-1 flex-col gap-0">
          <div className="flex shrink-0 flex-col gap-3 px-5 pt-3">
            {done && (
              <p role="status" className="flex items-start gap-2 rounded-xl border border-success/25 bg-success/5 px-3 py-2 text-sm">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {done}
              </p>
            )}
            {actionProblem && (
              <p role="alert" className="flex items-start gap-2 rounded-xl bg-destructive/5 px-3 py-2 text-sm text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {problemMessage(actionProblem)}
              </p>
            )}

            <TabsList variant="line" aria-label="Nhóm người quen" className="w-full justify-start border-b">
              {peerTabs.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                  {t.value === "pending" && pending > 0 && (
                    <span className="tabular rounded-full bg-lime px-1.5 text-[11px] leading-5 font-semibold text-lime-foreground">{pending}</span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {/* Không có chân hộp → chừa vùng an toàn đáy màn hình (thanh home iPhone) cho hàng cuối của sheet. */}
          <WideDialogBody className="scrollbar-thin pb-[max(1rem,env(safe-area-inset-bottom))]">
            {peerTabs.map((t) => (
              <TabsContent key={t.value} value={t.value}>
                {problem && !data ? (
                  <ErrorState problem={problem} onRetry={reload} />
                ) : loading || stale ? (
                  <div role="status" aria-label="Đang tải danh sách" className="grid gap-2 lg:grid-cols-2">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="skeleton h-16 rounded-xl" />
                    ))}
                  </div>
                ) : visible.length === 0 ? (
                  <EmptyState compact icon={UsersRound} title="Chưa có ai" description={t.empty} />
                ) : (
                  <ul className="grid gap-2 lg:grid-cols-2">
                    {visible.map((p) => (
                      <PeerRow key={p.id} peer={p} kind={t.value} now={now} busy={busyId === p.id} disabled={busyId !== null} onDecide={(k) => void decide(p, k)} />
                    ))}
                  </ul>
                )}
              </TabsContent>
            ))}
          </WideDialogBody>
        </Tabs>
      </WideDialogContent>
    </Dialog>
  );
}

function PeerRow({
  peer,
  kind,
  now,
  busy,
  disabled,
  onDecide,
}: {
  peer: ZaloPeer;
  kind: PeerKind;
  now: number;
  busy: boolean;
  disabled: boolean;
  onDecide: (kind: "customer" | "private") => void;
}) {
  const name = peerName(peer);
  const ago = elapsed(peer.lastSeenAt, now);
  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <PersonAvatar name={name} size="md" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className={peer.displayName?.trim() ? "truncate font-medium" : "truncate font-mono text-sm"}>{name}</span>
            {peer.isFriend && <Badge variant="secondary">bạn bè</Badge>}
          </span>
          <span className="text-xs text-muted-foreground" title={formatDateTime(peer.lastSeenAt)}>
            {ago === "vừa xong" ? "Vừa nhắn" : `Nhắn lần cuối ${ago} trước`}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {peerActions(kind).map((action) =>
          action === "customer" ? (
            <Button key={action} size="sm" className="h-11 sm:h-9" disabled={disabled} onClick={() => onDecide("customer")}>
              {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <UserRoundCheck aria-hidden />}
              Đây là khách
            </Button>
          ) : (
            <Button key={action} size="sm" variant="outline" className="h-11 sm:h-9" disabled={disabled} onClick={() => onDecide("private")}>
              <EyeOff aria-hidden />
              Riêng tư
            </Button>
          ),
        )}
      </div>
    </li>
  );
}
