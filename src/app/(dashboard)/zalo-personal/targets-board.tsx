"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, CalendarClock, CircleCheck, CircleStop, CircleX, ListChecks, LoaderCircle, RotateCcw, SearchX, UserPlus, Users, X } from "lucide-react";
import { FilterLayout, FilterSection } from "@/components/common/filter-layout";
import { FilterPills } from "@/components/common/filter-pills";
import { LeadStatusBadge } from "@/components/common/lead-status-badge";
import { PersonAvatar } from "@/components/common/person-avatar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/states";
import { StatusPill } from "@/components/common/status-pill";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { call } from "@/lib/api/call";
import { api, type TenantMember } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { formatVnDayTime } from "@/lib/format";
import { useApiData, useApiQuery, useNow } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import {
  batchItemLabel,
  bulkResultText,
  countByState,
  isActiveOutreach,
  lastActivity,
  originShort,
  outreachStateOf,
  outreachStates,
  targetHref,
  targetName,
  type OutreachTarget,
} from "@/lib/zalo-outreach";
import { timeAgo } from "@/lib/zalo-personal-hub";
import { stateIcons } from "./nick-visuals";

const all = "__all__";
/** BE trả tối đa 500 dòng mỗi lần (OutreachRepository.ListBoardAsync). */
const maxRows = 500;

function StateBadge({ state }: { state: string }) {
  const info = outreachStateOf(state);
  return (
    <span title={info.hint} className="inline-flex">
      <StatusPill icon={stateIcons[info.value] ?? CircleX} tone={info.tone} label={info.label} size="sm" />
    </span>
  );
}

/**
 * Tab "Đang chăm sóc": mỗi người một dòng (máy tính) / một thẻ (điện thoại) — tên + SĐT đã che, nick, nhân viên phụ trách,
 * trạng thái, tầng tiềm năng, lịch hẹn, việc gần nhất. Lọc theo trạng thái / nick / nhân viên / đợt dán (lọc ở BE).
 * Bấm một dòng → hội thoại trong Hộp thư (chưa có hội thoại → hồ sơ khách). Chọn nhiều → đổi nhân viên phụ trách / chuyển sang nick
 * khác (chỉ người đang chờ lượt — BE chặn, để khách không thấy hai nick lạ cùng nhắn) / dừng chăm sóc.
 * `scopeNickId` (trang chi tiết nick): chỉ người của nick đó, ẩn bộ lọc nick. `initialState` / `initialNickId`: bộ lọc mở sẵn
 * (văn phòng: "Xem tất cả" ở một quầy, "Xem người đang chăm sóc" của một nick); đổi thì trang gắn lại bảng bằng `key`.
 * Bộ lọc trạng thái chỉ liệt kê trạng thái đang có người (cùng "Tất cả" và trạng thái đang chọn) cho gọn.
 * `embedded`: nằm trong thẻ lớn của văn phòng (máy tính) — bộ lọc thành một hàng viên trên đầu, bảng không khung riêng. Ngoài
 * văn phòng (trang chi tiết nick, điện thoại): cột bộ lọc như mọi trang danh sách. Bảng hay danh sách chọn theo bề rộng khung.
 */
export function TargetsBoard({
  version,
  initialBatchId,
  initialState = null,
  initialNickId = null,
  nicks,
  members,
  onChanged,
  onAdd,
  scopeNickId = null,
  embedded = false,
}: {
  version: number;
  initialBatchId: string | null;
  initialState?: string | null;
  initialNickId?: string | null;
  nicks: { id: string; name: string }[];
  members: TenantMember[];
  onChanged: () => void;
  onAdd: () => void;
  scopeNickId?: string | null;
  embedded?: boolean;
}) {
  const now = useNow();
  const [state, setState] = useState<string>(initialState ?? all);
  const [nick, setNick] = useState(initialNickId ?? all);
  const [staff, setStaff] = useState(all);
  const [batch, setBatch] = useState(initialBatchId ?? all);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);

  // Toàn bộ danh sách (để đếm theo trạng thái và liệt kê các đợt); danh sách đang lọc lấy riêng từ BE.
  const everyone = useApiData(() =>
    call(() => api.GET("/zalo-outreach/targets", { params: { query: { connectionId: scopeNickId ?? undefined } } })),
  );
  const nickFilter = scopeNickId ?? (nick === all ? null : nick);
  const filtered = state !== all || (!scopeNickId && nick !== all) || staff !== all || batch !== all;
  const key = `${state}|${nick}|${staff}|${batch}|${version}`;
  const query = useApiQuery(
    () =>
      filtered
        ? call(() =>
            api.GET("/zalo-outreach/targets", {
              params: {
                query: {
                  state: state === all ? undefined : state,
                  connectionId: nickFilter ?? undefined,
                  assignedUserId: staff === all ? undefined : staff,
                  batchId: batch === all ? undefined : batch,
                },
              },
            }),
          )
        : Promise.resolve({ ok: true as const, data: [] as OutreachTarget[] }),
    key,
  );

  // Các đợt dán (mới nhất trước, tối đa 100) cho bộ lọc "Đợt dán".
  const batchList = useApiData(() => call(() => api.GET("/zalo-outreach/batches")));

  // Có đợt mới (tab Thêm số) → tải lại danh sách đầy đủ và các đợt. Lần đầu useApiData đã tự tải.
  const reloadEveryone = everyone.reload;
  const reloadBatches = batchList.reload;
  const versionRef = useRef(version);
  useEffect(() => {
    if (versionRef.current === version) return;
    versionRef.current = version;
    reloadEveryone();
    reloadBatches();
  }, [version, reloadEveryone, reloadBatches]);

  const allRows = everyone.data ?? [];
  const rows = filtered ? query.data : everyone.data;
  const problem = filtered ? query.problem : everyone.problem;
  const loading = filtered ? query.loading : everyone.loading && !everyone.data;
  const visibleSelected = (rows ?? []).filter((r) => selected.has(r.id));
  const activeSelected = visibleSelected.filter((r) => isActiveOutreach(r.state)).length;
  const queuedSelected = visibleSelected.filter((r) => r.state === "queued").length;

  // Đếm theo trạng thái trong phạm vi các bộ lọc khác (nick, nhân viên, đợt).
  const scope = allRows.filter(
    (r) => (nickFilter === null || r.connectionId === nickFilter) && (staff === all || r.assignedUserId === staff) && (batch === all || r.batchId === batch),
  );
  const counts = countByState(scope);
  const batches = (batchList.data ?? []).map((b) => ({ id: b.id, label: batchItemLabel(b) }));
  // Đợt đang lọc nằm ngoài 100 đợt gần nhất (hoặc danh sách chưa tải xong) → vẫn hiện trong ô chọn.
  if (batch !== all && !batches.some((b) => b.id === batch)) batches.unshift({ id: batch, label: "Đợt đã chọn" });

  const nickName = (id: string | null) => (id ? (nicks.find((n) => n.id === id)?.name ?? "Nick đã ngắt") : "—");
  const staffName = (id: string | null) => (id ? (members.find((m) => m.userId === id)?.name ?? "Người đã nghỉ") : "Chưa giao");
  const showNick = !scopeNickId && nicks.length > 1;
  // Nick nhận người được chuyển: mọi nick khác (trang chi tiết: trừ chính nick đó). Cần ít nhất 2 nick mới có chỗ để chuyển.
  const moveTargets = nicks.length > 1 ? nicks.filter((n) => n.id !== scopeNickId) : [];

  function changeFilter(apply: () => void) {
    apply();
    setSelected(new Set());
    setFlash(null);
    setActionProblem(null);
  }

  function resetFilters() {
    changeFilter(() => {
      setState(all);
      setNick(all);
      setStaff(all);
      setBatch(all);
    });
  }

  function toggle(id: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(on: boolean) {
    setSelected(on ? new Set((rows ?? []).map((r) => r.id)) : new Set());
  }

  async function update(
    body: { assignedUserId: string | null; stop: boolean; moveToConnectionId?: string | null },
    action: Parameters<typeof bulkResultText>[0],
  ) {
    const ids = visibleSelected.map((r) => r.id);
    if (ids.length === 0) return;
    setBusy(true);
    setFlash(null);
    setActionProblem(null);
    const result = await call(() => api.PUT("/zalo-outreach/targets", { body: { ids, ...body } }));
    setBusy(false);
    if (!result.ok) return setActionProblem(result.problem);
    // BE trả số người thật sự đổi (đã thuộc nhân viên đó / đã xong / đã được liên hệ khi chuyển nick thì không tính).
    setFlash(bulkResultText(action, result.data, ids.length));
    setSelected(new Set());
    everyone.reload();
    query.reload();
    onChanged();
  }

  const allChecked = (rows?.length ?? 0) > 0 && visibleSelected.length === rows?.length;
  const someChecked = visibleSelected.length > 0 && !allChecked;

  const statusOptions = [
    { value: all, label: "Tất cả", count: scope.length, icon: Users, tone: "primary" as const },
    ...outreachStates
      .filter((s) => (counts[s.value] ?? 0) > 0 || s.value === state)
      .map((s) => ({
        value: s.value as string,
        label: s.label,
        count: counts[s.value] ?? 0,
        alert: s.value === "nozalo" || s.value === "noreply",
        icon: stateIcons[s.value],
        tone: s.tone,
      })),
  ];

  // Ba ô chọn lọc (nick / nhân viên / đợt): cột bộ lọc → ô rộng có nhãn; hàng lọc trong thẻ văn phòng → viên gọn, nhãn đọc bằng aria-label.
  const selects: { id: string; label: string; value: string; set: (v: string) => void; allLabel: string; options: { value: string; label: string }[]; show: boolean }[] = [
    { id: "zc-filter-nick", label: "Nick", value: nick, set: setNick, allLabel: "Mọi nick", options: nicks.map((n) => ({ value: n.id, label: n.name })), show: showNick },
    {
      id: "zc-filter-staff",
      label: "Nhân viên phụ trách",
      value: staff,
      set: setStaff,
      allLabel: "Mọi nhân viên",
      options: members.map((m) => ({ value: m.userId, label: m.name })),
      show: true,
    },
    { id: "zc-filter-batch", label: "Đợt dán", value: batch, set: setBatch, allLabel: "Mọi đợt", options: batches.map((b) => ({ value: b.id, label: b.label })), show: batches.length > 0 },
  ];
  const selectFor = (f: (typeof selects)[number], compact: boolean) => (
    <Select value={f.value} onValueChange={(v) => changeFilter(() => f.set(v))}>
      <SelectTrigger
        id={f.id}
        aria-label={compact ? `Lọc theo ${f.label.toLowerCase()}` : undefined}
        className={compact ? "h-11 w-auto max-w-60 rounded-full sm:h-9" : "h-11 w-full rounded-xl sm:h-10"}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={all}>{f.allLabel}</SelectItem>
        {f.options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const body = (
    <>
      {flash && (
        <Alert variant="success" role="status">
          <CircleCheck aria-hidden />
          <AlertDescription>{flash}</AlertDescription>
        </Alert>
      )}
      {actionProblem && (
        <Alert variant="destructive">
          <CircleX aria-hidden />
          <AlertDescription>{problemMessage(actionProblem)}</AlertDescription>
        </Alert>
      )}

      {visibleSelected.length > 0 && (
        <div
          className={cn("flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:flex-wrap sm:items-center", embedded ? "bg-muted/60" : "surface")}
          role="region"
          aria-label="Thao tác với người đã chọn"
        >
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <span className="text-sm font-semibold whitespace-nowrap">
              Đã chọn <span className="tabular">{visibleSelected.length}</span> người
            </span>
            <Button variant="ghost" size="sm" className="h-10 sm:h-8" disabled={busy} onClick={() => setSelected(new Set())}>
              <X aria-hidden />
              Bỏ chọn
            </Button>
          </div>
          <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
            <Select
              value=""
              disabled={busy || members.length === 0}
              onValueChange={(userId) => void update({ assignedUserId: userId, stop: false }, { kind: "assign", staffName: staffName(userId) })}
            >
              <SelectTrigger aria-label="Đổi nhân viên phụ trách" className="h-11 w-full rounded-full sm:h-9 sm:w-56">
                <SelectValue placeholder="Đổi nhân viên phụ trách" />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {moveTargets.length > 0 && (
              <Select
                value=""
                disabled={busy || queuedSelected === 0}
                onValueChange={(connectionId) =>
                  void update({ assignedUserId: null, stop: false, moveToConnectionId: connectionId }, { kind: "move", nickName: nickName(connectionId) })
                }
              >
                <SelectTrigger
                  aria-label="Chuyển sang nick khác"
                  aria-describedby="zc-move-hint"
                  title={queuedSelected === 0 ? "Những người đã chọn đều đã được liên hệ: chỉ người đang chờ lượt được chuyển." : undefined}
                  className="h-11 w-full rounded-full sm:h-9 sm:w-52"
                >
                  <ArrowRightLeft className="size-4 text-muted-foreground" aria-hidden />
                  <SelectValue placeholder="Chuyển sang nick…" />
                </SelectTrigger>
                <SelectContent>
                  {moveTargets.map((n) => (
                    <SelectItem key={n.id} value={n.id}>
                      {n.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button
              variant="outline"
              className="h-11 hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive sm:h-9"
              disabled={busy || activeSelected === 0}
              title={activeSelected === 0 ? "Những người đã chọn không còn bước nào để dừng." : undefined}
              onClick={() => setConfirmStop(true)}
            >
              {busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <CircleStop aria-hidden />}
              Dừng chăm sóc
            </Button>
          </div>
          {moveTargets.length > 0 && (
            <p id="zc-move-hint" className="text-xs text-muted-foreground sm:basis-full">
              Chỉ người đang chờ lượt chuyển được nick (đang chọn <span className="tabular font-semibold text-foreground">{queuedSelected}</span>).
            </p>
          )}
        </div>
      )}

      {problem && !rows && <ErrorState problem={problem} onRetry={filtered ? query.reload : everyone.reload} />}
      {loading && !rows && <LoadingRows rows={6} columns={5} label="Đang tải danh sách chăm sóc" />}

      {rows && rows.length === 0 && (
        <EmptyState
          icon={filtered ? SearchX : ListChecks}
          title={filtered ? "Không có ai khớp bộ lọc" : "Chưa có ai trong danh sách chăm sóc"}
          description={filtered ? "Thử bỏ bớt bộ lọc." : "Dán số ở tab Thêm số, bot sẽ tìm Zalo và chào hỏi."}
        >
          {filtered ? (
            <Button variant="outline" onClick={resetFilters}>
              Bỏ lọc
            </Button>
          ) : (
            <Button onClick={onAdd}>
              <UserPlus aria-hidden />
              Thêm số
            </Button>
          )}
        </EmptyState>
      )}

      {rows && rows.length > 0 && (
        <>
          {/* Khung hẹp (theo bề rộng thật của khung, không theo màn hình): mỗi người một dòng, ngăn bằng vạch mảnh — không thẻ lồng thẻ. */}
          <div className="flex flex-col gap-1 @[50rem]:hidden">
            <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 px-1 text-sm text-muted-foreground">
              <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={(v) => toggleAll(v === true)} />
              Chọn tất cả ({rows.length})
            </label>
            <ul className={cn("flex flex-col divide-y divide-border/70", !embedded && "surface rounded-2xl px-2")} aria-label="Người đang chăm sóc">
              {rows.map((t) => {
                const activity = lastActivity(t);
                const name = targetName(t);
                const meta = [t.name ? t.phoneMasked : null, originShort(t.origin), showNick ? nickName(t.connectionId) : null].filter(Boolean).join(" · ");
                return (
                  <li
                    key={t.id}
                    className={cn("relative flex items-start gap-3 rounded-xl px-1 py-3 transition-colors hover:bg-muted/40", selected.has(t.id) && "bg-primary/[0.03]")}
                  >
                    <span className="relative z-10 flex size-11 shrink-0 items-center justify-center sm:size-8">
                      <Checkbox checked={selected.has(t.id)} onCheckedChange={(v) => toggle(t.id, v === true)} aria-label={`Chọn ${name}`} />
                    </span>
                    <PersonAvatar name={name} size="md" className="hidden sm:inline-flex" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link
                          href={targetHref(t)}
                          className="truncate rounded-sm font-semibold after:absolute after:inset-0 after:rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                        >
                          {name}
                        </Link>
                        <StateBadge state={t.state} />
                      </div>
                      {meta && <p className="text-sm text-muted-foreground tabular-nums">{meta}</p>}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <LeadStatusBadge status={t.leadStatus} size="sm" />
                        <span>Phụ trách: {staffName(t.assignedUserId)}</span>
                        {t.nextAppointmentAt && (
                          <span className="inline-flex items-center gap-1 font-medium text-foreground">
                            <CalendarClock className="size-3.5" aria-hidden />
                            {formatVnDayTime(t.nextAppointmentAt)}
                          </span>
                        )}
                        <span>
                          {activity.label} {timeAgo(activity.at, now)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Khung rộng (≥ 50rem): bảng 6 cột, bước và tầng tiềm năng mỗi thứ một cột để mắt dò theo cột. */}
          <div className={cn("hidden @[50rem]:block", !embedded && "overflow-hidden rounded-2xl border bg-card shadow-card")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={(v) => toggleAll(v === true)} aria-label="Chọn tất cả" />
                  </TableHead>
                  <TableHead>Khách</TableHead>
                  <TableHead>Bước</TableHead>
                  <TableHead>Tiềm năng</TableHead>
                  <TableHead>{showNick ? "Phụ trách · nick" : "Phụ trách"}</TableHead>
                  <TableHead className="text-right">Gần nhất</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((t) => {
                  const activity = lastActivity(t);
                  const name = targetName(t);
                  return (
                    <TableRow key={t.id} data-state={selected.has(t.id) ? "selected" : undefined} className="group relative">
                      <TableCell className="relative z-10">
                        <Checkbox checked={selected.has(t.id)} onCheckedChange={(v) => toggle(t.id, v === true)} aria-label={`Chọn ${name}`} />
                      </TableCell>
                      <TableCell className="max-w-64">
                        <div className="flex items-center gap-3">
                          <PersonAvatar name={name} size="sm" />
                          <div className="flex min-w-0 flex-col">
                            <Link
                              href={targetHref(t)}
                              className="truncate rounded-sm font-medium transition-colors after:absolute after:inset-0 group-hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              {name}
                            </Link>
                            <span className="truncate text-xs text-muted-foreground tabular-nums">
                              {[t.name ? t.phoneMasked : null, originShort(t.origin)].filter(Boolean).join(" · ")}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <StateBadge state={t.state} />
                      </TableCell>
                      <TableCell>
                        <LeadStatusBadge status={t.leadStatus} size="sm" />
                      </TableCell>
                      <TableCell className="max-w-52 text-sm">
                        <span className="block truncate">{staffName(t.assignedUserId)}</span>
                        {showNick && <span className="block truncate text-xs text-muted-foreground">{nickName(t.connectionId)}</span>}
                      </TableCell>
                      <TableCell className="text-right text-xs whitespace-nowrap text-muted-foreground">
                        {t.nextAppointmentAt && (
                          <span className="mb-1 inline-flex items-center gap-1 text-sm font-medium text-foreground tabular-nums">
                            <CalendarClock className="size-3.5" aria-hidden />
                            {formatVnDayTime(t.nextAppointmentAt)}
                          </span>
                        )}
                        <span className="block text-foreground/80">{activity.label}</span>
                        {timeAgo(activity.at, now)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {rows.length >= maxRows && <p className="text-sm text-muted-foreground">Đang hiện {maxRows} người cập nhật gần nhất. Dùng bộ lọc để thu hẹp.</p>}
        </>
      )}

      <AlertDialog open={confirmStop} onOpenChange={setConfirmStop}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dừng chăm sóc {activeSelected} người?</AlertDialogTitle>
            <AlertDialogDescription>
              Bot sẽ không tìm Zalo, mời kết bạn hay nhắn chào những người này nữa. Người đã trả lời vẫn giữ hội thoại trong Hộp thư. Không hoàn tác
              được: muốn chăm sóc lại thì dán số ở đợt sau.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmStop(false);
                void update({ assignedUserId: null, stop: true }, { kind: "stop" });
              }}
            >
              Dừng chăm sóc
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  // Trong thẻ văn phòng: thẻ đã là khung — bộ lọc thành một hàng trên đầu, bảng dùng hết bề ngang (không cột lọc, không thẻ lồng thẻ).
  if (embedded) {
    return (
      <div className="@container flex flex-col gap-4">
        <div className="flex flex-col gap-3 @4xl:flex-row @4xl:items-center @4xl:justify-between">
          <FilterPills
            label="Lọc theo trạng thái"
            value={state}
            onChange={(v) => changeFilter(() => setState(v))}
            options={statusOptions.map((o) => ({ value: o.value, label: o.label, count: o.count, alert: "alert" in o ? o.alert : false }))}
          />
          <div className="flex flex-wrap items-center gap-2">
            {selects.filter((f) => f.show).map((f) => (
              <span key={f.id}>{selectFor(f, true)}</span>
            ))}
            {filtered && (
              <Button variant="ghost" size="sm" className="h-11 text-muted-foreground sm:h-9" onClick={resetFilters}>
                <RotateCcw aria-hidden />
                Xóa lọc
              </Button>
            )}
          </div>
        </div>
        {body}
      </div>
    );
  }

  return (
    <FilterLayout
      onReset={filtered ? resetFilters : undefined}
      filters={
        <>
          <FilterSection label="Trạng thái">
            <FilterPills label="Lọc theo trạng thái" variant="list" value={state} onChange={(v) => changeFilter(() => setState(v))} options={statusOptions} />
          </FilterSection>
          {selects
            .filter((f) => f.show)
            .map((f) => (
              <FilterSection key={f.id} label={f.label} htmlFor={f.id}>
                {selectFor(f, false)}
              </FilterSection>
            ))}
        </>
      }
    >
      <div className="@container flex flex-col gap-4">{body}</div>
    </FilterLayout>
  );
}
