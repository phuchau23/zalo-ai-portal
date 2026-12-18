"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useOptionalSession } from "@/components/session/session-provider";
import { RealtimeContext, type RealtimeContextValue } from "@/lib/realtime/live";
import { LiveScheduler } from "@/lib/realtime/scheduler";
import { livePolicyFor, parseTopics } from "@/lib/realtime/topics";

/** Tab ẩn quá lâu → đóng kết nối (đỡ tốn kết nối của trình duyệt/máy chủ); quay lại thì nối lại và tải lại một lần. */
const closeHiddenAfterMs = 60_000;

/**
 * MỘT kết nối SSE cho cả tab (`/api/realtime/stream`), dùng chung cho mọi trang và mọi bảng dữ liệu — trình duyệt chỉ cho ~6 kết nối
 * cùng lúc tới một tên miền (HTTP/1.1), mỗi trang tự mở kết nối riêng sẽ làm nghẽn các lệnh tải khác.
 * Tín hiệu chỉ là tên nhóm; dữ liệu luôn tải lại qua API có kiểm quyền. Nối lại sau khi mất kết nối → tải lại một lần (có thể đã lỡ tín hiệu).
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const session = useOptionalSession();
  const tenantId = session?.me.currentTenant?.id;
  const pathname = usePathname();
  const [scheduler] = useState(() => new LiveScheduler());

  useEffect(() => () => scheduler.dispose(), [scheduler]);

  useEffect(() => {
    if (!tenantId || typeof EventSource === "undefined") return;
    let source: EventSource | null = null;
    let connectedBefore = false;
    let hiddenTimer: ReturnType<typeof setTimeout> | undefined;

    const open = () => {
      if (source) return;
      source = new EventSource("/api/realtime/stream");
      source.addEventListener("ready", () => {
        if (connectedBefore) scheduler.notifyAll(); // nối lại: có thể đã lỡ tín hiệu
        connectedBefore = true;
      });
      source.onmessage = (event: MessageEvent<string>) => {
        const topics = parseTopics(event.data);
        if (topics.length > 0) scheduler.notify(topics);
      };
    };
    const close = () => {
      source?.close();
      source = null;
    };
    const onVisibility = () => {
      const hidden = document.visibilityState === "hidden";
      scheduler.setHidden(hidden);
      clearTimeout(hiddenTimer);
      if (hidden) {
        hiddenTimer = setTimeout(close, closeHiddenAfterMs);
      } else {
        open();
      }
    };

    scheduler.setHidden(document.visibilityState === "hidden");
    open();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(hiddenTimer);
      close();
    };
  }, [tenantId, scheduler]);

  const policy = useMemo(() => livePolicyFor(pathname), [pathname]);
  const value = useMemo<RealtimeContextValue>(
    () => ({ policy, subscribe: (topics, minIntervalMs, run) => scheduler.subscribe(topics, minIntervalMs, run) }),
    [policy, scheduler],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}
