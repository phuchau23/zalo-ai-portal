"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import type { LivePolicy, Topic } from "./topics";

export type RealtimeContextValue = {
  /** Chính sách của trang đang mở (theo đường dẫn). */
  policy: LivePolicy;
  subscribe: (topics: readonly string[], minIntervalMs: number, run: () => void) => () => void;
};

export const RealtimeContext = createContext<RealtimeContextValue | null>(null);

/**
 * `undefined` = theo trang đang mở (mặc định); danh sách nhóm = nghe đúng các nhóm đó (vd huy hiệu menu nghe inbox + care ở mọi trang);
 * `false` = không tự tải lại (form đang sửa…).
 */
export type LiveOption = readonly Topic[] | false | undefined;

/** Gọi `run` khi máy chủ báo dữ liệu đổi (đã gom, tab ẩn không chạy). Ngoài <RealtimeProvider> (test, trang đăng nhập): không làm gì. */
export function useLiveRefresh(run: () => void, live?: LiveOption, minIntervalMs?: number): void {
  const context = useContext(RealtimeContext);
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });

  const topics = live === false ? [] : (live ?? context?.policy.topics ?? []);
  const interval = minIntervalMs ?? (live === undefined ? (context?.policy.minIntervalMs ?? 0) : 0);
  const topicsKey = topics.join(","); // so sánh theo giá trị: mảng mới mỗi lần render không làm đăng ký lại

  useEffect(() => {
    if (!context || topicsKey === "") return;
    return context.subscribe(topicsKey.split(","), interval, () => runRef.current());
  }, [context, topicsKey, interval]);
}
