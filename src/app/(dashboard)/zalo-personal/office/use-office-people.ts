"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { diffPeople, toOfficePerson, type OfficePerson, type PersonStatus } from "@/lib/office/scene";
import type { OutreachTarget } from "@/lib/zalo-outreach";

type Flags = { leaving?: boolean; done?: boolean };

/** Người vừa được dán số đi từ cửa vào trong 6 giây; người vừa tới bước cuối đứng thêm 7 giây rồi ra cửa, 11 giây thì biến mất. */
const FRESH_MS = 6000;
const LEAVE_AFTER_MS = 7000;
const DONE_AFTER_MS = 11000;

type Track = {
  src: OutreachTarget[] | undefined;
  seen: Map<string, PersonStatus> | null;
  fresh: string[];
  finished: string[];
  revived: string[];
};

/**
 * Danh sách người của văn phòng từ GET /zalo-outreach/targets, kèm cờ hoạt cảnh giữa hai lần tải:
 * `fresh` (mới vào hàng chờ → robot đi vào từ cửa), `leaving` / `done` (vừa xong → ra cửa rồi thôi vẽ).
 * So sánh với lần tải trước ngay trong lúc vẽ (không đợi effect) để robot mới xuất hiện đã đứng ở cửa ngay khung hình đầu.
 */
export function useOfficePeople(targets: OutreachTarget[] | undefined): OfficePerson[] {
  const base = useMemo(() => (targets ?? []).map(toOfficePerson).filter((p): p is OfficePerson => p !== null), [targets]);
  const [track, setTrack] = useState<Track>({ src: undefined, seen: null, fresh: [], finished: [], revived: [] });
  const [flags, setFlags] = useState<Record<string, Flags>>({});

  // Dữ liệu mới về → so với lần trước (mẫu "chỉnh state trong lúc vẽ khi prop đổi" của React).
  if (targets && targets !== track.src) {
    const diff = diffPeople(track.seen, base);
    setTrack({ src: targets, seen: new Map(base.map((p) => [p.id, p.status])), ...diff });
  }

  const timers = useRef<number[]>([]);
  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  // Hẹn giờ không huỷ khi dữ liệu đổi (lần tải sau có thể tới trước 11 giây) — chỉ huỷ khi rời trang.
  const { fresh, finished, revived } = track;
  useEffect(() => {
    if (revived.length) timers.current.push(window.setTimeout(() => setFlags((cur) => patchFlags(cur, revived, null)), 0));
  }, [revived]);
  useEffect(() => {
    if (fresh.length) timers.current.push(window.setTimeout(() => setTrack((t) => (t.fresh === fresh ? { ...t, fresh: [] } : t)), FRESH_MS));
  }, [fresh]);
  useEffect(() => {
    if (!finished.length) return;
    timers.current.push(window.setTimeout(() => setFlags((cur) => patchFlags(cur, finished, { leaving: true })), LEAVE_AFTER_MS));
    timers.current.push(window.setTimeout(() => setFlags((cur) => patchFlags(cur, finished, { leaving: false, done: true })), DONE_AFTER_MS));
  }, [finished]);

  return useMemo(() => {
    const isFresh = new Set(fresh);
    return base.map((p) => {
      const f = flags[p.id];
      return isFresh.has(p.id) || f ? { ...p, fresh: isFresh.has(p.id), leaving: !!f?.leaving, done: !!f?.done } : p;
    });
  }, [base, fresh, flags]);
}

/** Đặt (hoặc gỡ khi `f` null) cờ hoạt cảnh cho một nhóm người. */
function patchFlags(cur: Record<string, Flags>, ids: string[], f: Flags | null): Record<string, Flags> {
  const next = { ...cur };
  for (const id of ids) {
    if (f) next[id] = { ...next[id], ...f };
    else delete next[id];
  }
  return next;
}
