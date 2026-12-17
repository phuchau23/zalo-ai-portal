"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, Flame, MessageCircleOff, Phone, PhoneCall, PhoneMissed, PhoneOff, Smartphone, ThumbsDown, ThumbsUp } from "lucide-react";
import { SectionHeader } from "@/components/common/page-header";
import { StatusPill } from "@/components/common/status-pill";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import {
  callAttemptsText,
  callContext,
  callReasonOf,
  callResultText,
  originShort,
  type CallListItem,
  type CallResult,
} from "@/lib/zalo-outreach";

const reasonIcons = { cold: Flame, noreply: MessageCircleOff, nozalo: PhoneOff } as const;

/**
 * "Cần gọi điện" (chủ dự án chốt 2026-11-25): người bot đã thôi nhắn qua nick Zalo cá nhân — từng tư vấn rồi im 14 ngày (đứng đầu),
 * nhận tin chào mà im 24 giờ, hoặc SĐT không có Zalo. SĐT đầy đủ, bấm là gọi (BE ghi nhật ký mỗi lần xem). Gọi xong bấm kết quả:
 * Quan tâm (về Đang tư vấn) / Không quan tâm (ngừng hẳn) / Không nghe máy (giữ lại, đếm số lần gọi). Không có ai thì không hiện gì.
 * Link Telegram buổi sáng trỏ `/care#call-list` → tải xong thì cuộn tới đây.
 */
export function CallListSection() {
  const { data, reload } = useApiData(() => call(() => api.GET("/care/call-list")));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);
  const hasRows = !!data && data.length > 0;

  useEffect(() => {
    if (hasRows && window.location.hash === "#call-list") ref.current?.scrollIntoView({ block: "start" });
  }, [hasRows]);

  if (!data || (data.length === 0 && !done)) return null;

  async function record(item: CallListItem, result: CallResult) {
    setBusyId(item.targetId);
    setProblem(null);
    setDone(null);
    const response = await call(() =>
      api.POST("/care/call-list/{targetId}/result", { params: { path: { targetId: item.targetId } }, body: { result, note: null } }),
    );
    setBusyId(null);
    if (response.ok) setDone(callResultText(item.name, result));
    else setProblem(response.problem);
    reload();
  }

  const warm = data.filter((d) => d.reason === "cold").length;
  return (
    <section ref={ref} id="call-list" aria-labelledby="call-list-title" className="flex scroll-mt-20 flex-col gap-3">
      <SectionHeader
        icon={PhoneCall}
        title={
          <span id="call-list-title" className="flex items-center gap-2">
            Cần gọi điện <Badge variant="warning">{data.length}</Badge>
          </span>
        }
        description={
          warm > 0
            ? `Bot đã thôi nhắn những người này. ${warm} khách từng tư vấn rồi im — gọi trước. Gọi xong bấm kết quả để danh sách gọn lại.`
            : "Bot đã nhắn qua Zalo cá nhân nhưng khách chưa trả lời sau 24 giờ, hoặc số không có Zalo. Gọi xong bấm kết quả để danh sách gọn lại."
        }
      />
      {done && (
        <p role="status" className="flex items-center gap-1.5 text-sm text-success">
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          {done}
        </p>
      )}
      {problem && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {problemMessage(problem)}
        </p>
      )}
      {data.length > 0 && (
        <ul className="@container flex flex-col divide-y divide-border/70 overflow-hidden rounded-2xl border border-warning/25 bg-card shadow-card">
          {data.map((d) => (
            <CallRow key={d.targetId} item={d} busy={busyId === d.targetId} onResult={(r) => void record(d, r)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function CallRow({ item, busy, onResult }: { item: CallListItem; busy: boolean; onResult: (result: CallResult) => void }) {
  const reason = callReasonOf(item.reason);
  const Icon = reasonIcons[item.reason as keyof typeof reasonIcons] ?? PhoneCall;
  const origin = originShort(item.origin);
  const source = [origin, item.referrerName ? `${item.referrerName} giới thiệu` : null].filter(Boolean).join(" · ");
  const attempts = callAttemptsText(item);
  const profile = item.conversationId ? `/inbox?c=${encodeURIComponent(item.conversationId)}` : `/customers/${encodeURIComponent(item.contactId)}`;
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-warning/[0.03] @6xl:flex-row @6xl:items-center @6xl:gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {item.name}
          <span className="text-sm font-normal text-muted-foreground">(gọi &quot;{item.salutation}&quot;)</span>
          <StatusPill icon={Icon} tone={reason.tone} label={reason.label} size="sm" />
        </span>
        <p className="text-sm text-pretty break-words">{callContext(item)}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          {source && <span>{source}</span>}
          {item.nickName && (
            <span className="inline-flex items-center gap-1">
              <Smartphone className="size-3" aria-hidden />
              {item.nickName}
            </span>
          )}
          {attempts && (
            <span className="inline-flex items-center gap-1 font-medium text-warning">
              <PhoneMissed className="size-3" aria-hidden />
              {attempts}
            </span>
          )}
        </p>
      </div>
      <div className="flex flex-col gap-2 @xl:flex-row @xl:flex-wrap @xl:items-center @xl:justify-between @6xl:justify-end">
        <div className="flex flex-wrap items-center gap-2">
          {item.phone && (
            <a href={`tel:${item.phone}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "tabular h-11 rounded-full sm:h-8")}>
              <Phone aria-hidden />
              {item.phone}
            </a>
          )}
          <Link href={profile} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-11 sm:h-8")}>
            {item.conversationId ? "Xem hội thoại" : "Hồ sơ"}
          </Link>
        </div>
        <div role="group" aria-label={`Kết quả gọi ${item.name}`} className="flex flex-wrap items-center gap-2">
          <Button size="sm" className="h-11 sm:h-8" disabled={busy} onClick={() => onResult("interested")}>
            <ThumbsUp aria-hidden />
            Quan tâm
          </Button>
          <Button size="sm" variant="outline" className="h-11 sm:h-8" disabled={busy} onClick={() => onResult("not_interested")}>
            <ThumbsDown aria-hidden />
            Không quan tâm
          </Button>
          <Button size="sm" variant="ghost" className="h-11 sm:h-8" disabled={busy} onClick={() => onResult("no_answer")}>
            <PhoneMissed aria-hidden />
            Không nghe máy
          </Button>
        </div>
      </div>
    </li>
  );
}
