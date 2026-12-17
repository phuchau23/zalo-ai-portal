"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Bot, CircleAlert, CircleCheck, Clock3, Hand, Lock, MessageCircleMore, Plug, UsersRound, type LucideIcon } from "lucide-react";
import { MetricTile } from "@/components/common/metric-tile";
import { EmptyState, ErrorState } from "@/components/common/states";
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
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api, type ChannelConnection } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { stagger } from "@/lib/motion";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { isPersonal } from "@/lib/zalo-personal";
import { AddOaSlot, OaConnectOption, PersonalMovedCard } from "./add-channel";
import { callbackNotice, type CallbackNotice } from "./callback-messages";
import { oaConnections, wallSummary, wallSummaryLine, type WallSummary } from "./channel-wall";
import { OaCard } from "./oa-card";

type Tip = { icon: LucideIcon; text: string };

const oaTips: Tip[] = [
  { icon: Hand, text: "Nhân viên trả lời ngay trong ứng dụng Zalo OA thì bot tự dừng ở cuộc trò chuyện đó, không chen vào." },
  { icon: Bot, text: "Tin đầu tiên bot gửi mỗi khách luôn kèm câu báo đây là trợ lý AI và link chính sách bảo mật trong Cài đặt." },
  { icon: Clock3, text: "Zalo chỉ cho OA nhắn khách đã tương tác trong 7 ngày; 48 giờ sau tin cuối của khách, tin tư vấn được miễn phí." },
];

/**
 * Trang Zalo OA = "tường tài khoản" OA: mỗi OA là một thẻ mực, kèm ô viền đứt "Kết nối thêm Zalo OA". Nick Zalo cá nhân có trang riêng
 * (/zalo-personal, chủ dự án tách 2026-11-15) — ở đây chỉ còn một thẻ chỉ đường. Thao tác chỉ dành cho chủ doanh nghiệp
 * (BE kiểm quyền lại); nhân viên chỉ xem.
 */
export function ChannelsPage({ connected, error }: { connected?: string; error?: string }) {
  const { me } = useSession();
  const router = useRouter();
  const canEdit = me.currentTenant?.role === "owner";
  const { data, problem, loading, reload } = useApiData(() => call(() => api.GET("/channels")));
  const [notice] = useState<CallbackNotice | null>(() => callbackNotice({ connected, error }));
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [confirmOa, setConfirmOa] = useState<ChannelConnection | null>(null);

  // Xóa ?connected / ?error khỏi thanh địa chỉ (thông báo đã giữ trong state), tránh hiện lại khi tải lại trang.
  useEffect(() => {
    if (connected || error) router.replace("/channels", { scroll: false });
  }, [connected, error, router]);

  // Trạng thái OA đổi theo sự kiện bên ngoài (Zalo thu hồi quyền...): tải lại khi quay lại tab.
  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);

  async function connectOa() {
    setConnecting(true);
    setActionProblem(null);
    const result = await call(() => api.POST("/channels/zalo/connect"));
    if (result.ok) {
      // Sang trang cấp quyền của Zalo; Zalo sẽ đưa về lại trang này.
      window.location.assign(result.data.url);
      return;
    }

    setConnecting(false);
    setActionProblem(result.problem);
  }

  async function disconnectOa(connection: ChannelConnection) {
    setActionProblem(null);
    const result = await call(() => api.DELETE("/channels/{connectionId}", { params: { path: { connectionId: connection.id } } }));
    if (!result.ok) setActionProblem(result.problem);
    reload();
  }

  const connections = data?.connections ?? [];
  const oas = oaConnections(connections);
  const nickCount = connections.filter(isPersonal).length;
  const oaReady = data?.configured ?? false;
  // Biển chỉ đường sang trang Zalo cá nhân: khi tiệm đã có nick, hoặc hệ thống có bật kênh này.
  const showPersonalSign = data !== undefined && (nickCount > 0 || data.personalConfigured);

  return (
    <div className="flex flex-col gap-5">
      {notice && (
        <Alert variant={notice.tone === "error" ? "destructive" : "default"} role={notice.tone === "error" ? "alert" : "status"}>
          {notice.tone === "error" ? <CircleAlert aria-hidden /> : <CircleCheck className="text-success" aria-hidden />}
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.description}</AlertDescription>
        </Alert>
      )}

      {actionProblem && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>{problemMessage(actionProblem)}</AlertDescription>
        </Alert>
      )}

      {!canEdit && (
        <Alert>
          <Lock aria-hidden />
          <AlertDescription>Bạn đang xem với quyền nhân viên. Chỉ chủ doanh nghiệp được kết nối hoặc ngắt kết nối Zalo OA.</AlertDescription>
        </Alert>
      )}

      {problem && !data && <ErrorState problem={problem} onRetry={reload} />}

      {loading && !data && !problem && (
        <div role="status" aria-label="Đang tải Zalo OA" className="grid gap-4 xl:grid-cols-2">
          <div className="skeleton h-80 rounded-[26px]" />
          <div className="skeleton hidden h-80 rounded-[26px] xl:block" />
        </div>
      )}

      {data && oas.length > 0 && (
        <>
          <Summary summary={wallSummary(oas)} />
          <motion.ul variants={stagger} initial="hidden" animate="show" className="grid gap-4 xl:grid-cols-2" aria-label="Zalo OA đã kết nối">
            {oas.map((c) => (
              <OaCard
                key={c.id}
                connection={c}
                fallbackName={me.currentTenant?.name}
                canEdit={canEdit}
                canReconnect={oaReady}
                connecting={connecting}
                onReconnect={() => void connectOa()}
                onDisconnect={() => setConfirmOa(c)}
              />
            ))}
            {canEdit && oaReady && <AddOaSlot connecting={connecting} onClick={() => void connectOa()} />}
          </motion.ul>
        </>
      )}

      {data && oas.length === 0 &&
        (canEdit ? (
          <div className="max-w-2xl">
            <OaConnectOption ready={oaReady} connecting={connecting} onConnect={() => void connectOa()} />
          </div>
        ) : (
          <EmptyState
            icon={Plug}
            title="Chưa kết nối Zalo OA"
            description="Chủ doanh nghiệp sẽ kết nối Zalo OA của tiệm ở đây. Kết nối xong, tin khách nhắn vào OA hiện trong Hộp thư."
          />
        ))}

      {showPersonalSign && (
        <div className="max-w-3xl">
          <PersonalMovedCard nickCount={nickCount} />
        </div>
      )}

      {data && <Tips />}

      <AlertDialog open={confirmOa !== null} onOpenChange={(open) => !open && setConfirmOa(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ngắt kết nối OA?</AlertDialogTitle>
            <AlertDialogDescription>
              Bot sẽ ngừng trả lời tin nhắn gửi vào OA {confirmOa?.name ?? confirmOa?.externalId}. Lịch sử hội thoại vẫn được giữ. Bạn có thể kết nối lại
              bất cứ lúc nào.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (confirmOa) void disconnectOa(confirmOa);
                setConfirmOa(null);
              }}
            >
              Ngắt kết nối
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Đầu tường: 3 ô số (màn rộng) hoặc một câu (điện thoại, để thẻ OA lên sớm). */
function Summary({ summary: s }: { summary: WallSummary }) {
  return (
    <>
      <p className={cn("flex items-center gap-2 text-sm sm:hidden", s.attention > 0 ? "text-warning" : "text-muted-foreground")}>
        {s.attention > 0 ? <CircleAlert className="size-4 shrink-0" aria-hidden /> : <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />}
        {wallSummaryLine(s)}
      </p>
      <dl className="hidden gap-3 sm:grid sm:grid-cols-3">
        <MetricTile icon={CircleCheck} tone="success" label="OA đang chạy" value={s.running} hint={`Trên ${s.total} OA đã kết nối`} />
        <MetricTile
          icon={CircleAlert}
          tone={s.attention > 0 ? "warning" : "muted"}
          highlight={s.attention > 0}
          label="Cần bạn xử lý"
          value={s.attention}
          hint={s.attention > 0 ? "Làm theo nút chanh trên thẻ đó" : "Không có gì cần làm"}
        />
        <MetricTile icon={UsersRound} label="Khách hôm nay" value={s.customersToday} hint="Có tin qua lại, cộng mọi OA" />
      </dl>
    </>
  );
}

function Tips() {
  return (
    <section aria-labelledby="tips-title" className="surface flex max-w-3xl flex-col gap-3 rounded-2xl p-4 md:p-5">
      <h2 id="tips-title" className="flex items-center gap-2 text-sm font-semibold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-zalo text-zalo-foreground" aria-hidden>
          <MessageCircleMore className="size-4" />
        </span>
        Lưu ý khi dùng Zalo OA
      </h2>
      <ul className="flex flex-col gap-2.5">
        {oaTips.map((tip) => (
          <li key={tip.text} className="flex items-start gap-2.5 text-sm">
            <tip.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="text-pretty text-muted-foreground">{tip.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
