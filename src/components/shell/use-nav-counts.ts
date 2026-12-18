"use client";

import { useCallback, useEffect, useState } from "react";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { useLiveRefresh } from "@/lib/realtime/live";
import type { NavBadge } from "./nav-config";

/** Dự phòng khi kết nối realtime rớt lâu; bình thường số đổi ngay theo tín hiệu. */
const fallbackPollMs = 5 * 60_000;

/**
 * Số trên huy hiệu menu: khách đang chờ nhân viên (Hộp thư) và "Cần chăm sóc" (gợi ý đang mở + số cần gọi điện).
 * Realtime: ở MỌI trang, tin mới / chuyển người / gợi ý mới → số cập nhật trong ~1 giây (nhóm inbox, care, zalo).
 * Đổi doanh nghiệp thì tải lại ngay. Lỗi mạng thì giữ số cũ (không làm phiền người dùng).
 */
export function useNavCounts(tenantId: string | undefined): Record<NavBadge, number> {
  const [counts, setCounts] = useState<Record<NavBadge, number>>({ inbox: 0, care: 0 });
  const [tick, setTick] = useState(0);
  useLiveRefresh(
    useCallback(() => setTick((t) => t + 1), []),
    ["inbox", "care", "zalo"],
  );

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    const load = async () => {
      const [care, waiting] = await Promise.all([
        call(() => api.GET("/care/count")),
        call(() => api.GET("/inbox/conversations", { params: { query: { filter: "attention", includeTest: true } } })),
      ]);
      if (cancelled) return;
      setCounts((prev) => {
        const next = {
          care: care.ok ? care.data.open + care.data.toCall : prev.care,
          inbox: waiting.ok ? waiting.data.length : prev.inbox,
        };
        return next.care === prev.care && next.inbox === prev.inbox ? prev : next; // số không đổi → không vẽ lại menu
      });
    };
    void load();
    const timer = setInterval(() => void load(), fallbackPollMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [tenantId, tick]);

  return counts;
}
