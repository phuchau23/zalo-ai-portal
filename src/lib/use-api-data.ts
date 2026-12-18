"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { ApiResult } from "@/lib/api/call";
import type { ApiProblem } from "@/lib/api/problem";
import { useLiveRefresh, type LiveOption } from "@/lib/realtime/live";

type State<T> = { data?: T; problem?: ApiProblem; loading: boolean };

export type ApiDataOptions = {
  /**
   * Tự tải lại khi máy chủ báo dữ liệu đổi (realtime, 2026-12-12). Mặc định: theo trang đang mở (`livePolicyFor`). `false` = tắt
   * (form đang sửa). Danh sách nhóm = nghe đúng các nhóm đó.
   */
  live?: LiveOption;
};

/** Chuỗi so sánh "dữ liệu có đổi thật không"; lỗi (không xảy ra với JSON từ API) → luôn coi là đổi. */
function fingerprint(data: unknown): string | undefined {
  try {
    return JSON.stringify(data);
  } catch {
    return undefined;
  }
}

/**
 * Giữ nguyên object cũ khi dữ liệu mới giống hệt (so theo JSON) → React không vẽ lại, các effect phụ thuộc `data` (vd đổ dữ liệu vào form)
 * không chạy lại. Đây là chỗ chống lag chính khi realtime tải lại thường xuyên.
 */
function useStableData<T>() {
  const last = useRef<{ data: T; print: string | undefined } | null>(null);
  return useCallback((data: T): { data: T; changed: boolean } => {
    const print = fingerprint(data);
    if (last.current && print !== undefined && print === last.current.print) {
      return { data: last.current.data, changed: false };
    }
    last.current = { data, print };
    return { data, changed: true };
  }, []);
}

/**
 * Tải lại "im lặng" cho realtime: không bật trạng thái đang tải, lỗi mạng thì giữ dữ liệu cũ (không hiện lỗi), dữ liệu không đổi thì
 * không setState. Đang có một lần tải → không bắn thêm, chỉ nhớ "tải thêm một lần nữa" khi xong (không dồn request lên máy chủ chậm).
 */
function useSilentRefresh<R>(fetcherRef: RefObject<() => Promise<ApiResult<R>>>, apply: (data: R) => void) {
  const state = useRef({ inFlight: false, again: false, mounted: true });
  useEffect(() => {
    const current = state.current;
    current.mounted = true;
    return () => {
      current.mounted = false;
    };
  }, []);

  return useCallback(async () => {
    const s = state.current;
    if (s.inFlight) {
      s.again = true;
      return;
    }
    s.inFlight = true;
    try {
      do {
        s.again = false;
        const result = await fetcherRef.current();
        if (!s.mounted) return;
        if (result.ok) apply(result.data);
      } while (s.again);
    } finally {
      s.inFlight = false;
    }
  }, [fetcherRef, apply]);
}

/**
 * Tải dữ liệu từ BE khi component hiện lên; `reload()` để tải lại (sau khi sửa, hoặc định kỳ).
 * Giữ dữ liệu cũ trong lúc tải lại để màn hình không nhấp nháy. Tự cập nhật realtime theo trang đang mở (xem `options.live`).
 */
export function useApiData<T>(fetcher: () => Promise<ApiResult<T>>, options?: ApiDataOptions) {
  const [state, setState] = useState<State<T>>({ loading: true });
  const [version, setVersion] = useState(0);
  const fetcherRef = useRef(fetcher);
  const stable = useStableData<T>();

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetcherRef.current();
      if (cancelled) return;
      setState((previous) =>
        result.ok ? { data: stable(result.data).data, loading: false } : { data: previous.data, problem: result.problem, loading: false },
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [version, stable]);

  const applySilently = useCallback(
    (data: T) => {
      const next = stable(data);
      if (next.changed) setState({ data: next.data, loading: false });
    },
    [stable],
  );
  useLiveRefresh(useSilentRefresh(fetcherRef, applySilently), options?.live);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}

/**
 * Như `useApiData` nhưng TỰ TẢI LẠI khi `key` đổi (khoảng ngày, chi nhánh, kỳ...). Trong lúc tải số mới vẫn giữ số cũ
 * (`stale` = true) để biểu đồ không nháy trắng. `loading` chỉ true khi chưa có dữ liệu nào.
 * Không gọi setState đồng bộ trong effect: trạng thái "đang tải" suy ra từ việc `key` đã trả lời hay chưa.
 * Tải lại do realtime không bật `stale` (không làm mờ biểu đồ mỗi lần có tín hiệu).
 */
export function useApiQuery<T>(fetcher: () => Promise<ApiResult<T>>, key: string, options?: ApiDataOptions) {
  const [state, setState] = useState<State<T> & { key?: string }>({ loading: true });
  const [version, setVersion] = useState(0);
  const fetcherRef = useRef(fetcher);
  const requestKey = `${key}#${version}`;
  const requestKeyRef = useRef(requestKey);
  const stable = useStableData<T>();

  useEffect(() => {
    fetcherRef.current = fetcher;
    requestKeyRef.current = requestKey;
  });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetcherRef.current();
      if (cancelled) return;
      setState((previous) =>
        result.ok
          ? { data: stable(result.data).data, loading: false, key: requestKey }
          : { data: previous.data, problem: result.problem, loading: false, key: requestKey },
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [requestKey, stable]);

  // Kết quả realtime chỉ áp khi vẫn đúng `key` lúc bắt đầu tải (người dùng đổi khoảng ngày giữa chừng → bỏ).
  const silentFetcher = useRef(async (): Promise<ApiResult<{ data: T; key: string }>> => {
    const keyAtStart = requestKeyRef.current;
    const result = await fetcherRef.current();
    return result.ok ? { ok: true, data: { data: result.data, key: keyAtStart } } : result;
  });
  const applySilently = useCallback(
    ({ data, key: keyAtStart }: { data: T; key: string }) => {
      if (keyAtStart !== requestKeyRef.current) return;
      const next = stable(data);
      if (!next.changed) return;
      setState((previous) => (previous.key === keyAtStart ? { ...previous, data: next.data } : previous));
    },
    [stable],
  );
  useLiveRefresh(useSilentRefresh(silentFetcher, applySilently), options?.live);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const answered = state.key === requestKey;
  return {
    data: state.data,
    problem: answered ? state.problem : undefined,
    loading: !answered && state.data === undefined,
    stale: !answered && state.data !== undefined,
    reload,
  };
}

/** Gọi `reload` mỗi `ms` khi `active` = true (ví dụ còn tài liệu đang xử lý). */
export function usePolling(active: boolean, reload: () => void, ms = 3000) {
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(reload, ms);
    return () => clearInterval(timer);
  }, [active, reload, ms]);
}

/** Thời điểm hiện tại, cập nhật mỗi `ms` — cho chữ "đã chờ X phút", "còn X ngày". */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}
