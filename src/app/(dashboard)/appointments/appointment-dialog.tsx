"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CircleAlert, CircleCheck, CircleX, LoaderCircle, Search, X } from "lucide-react";
import { Field, describedBy } from "@/components/common/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogFooter, WideDialogHeader, WideDialogSection } from "@/components/common/wide-dialog";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { call } from "@/lib/api/call";
import { api, type Appointment, type AvailableSlot, type Branch, type CatalogItem, type Schemas, type SeriesOutcome, type StaffMember } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import {
  buildSeriesPlan,
  canDoAll,
  dayOfWeekOf,
  filterByName,
  formatDateTimeTz,
  formatDayShort,
  formatTime,
  fromLocalInput,
  gridSlots,
  groupSlots,
  isDateKey,
  minutesToHHmm,
  noSlotReason,
  SERIES_MIN_SESSIONS,
  seriesCycleDays,
  seriesErrorLabel,
  seriesMaxSessions,
  seriesTooLong,
  toLocalInput,
  todayKey,
  unassignedNote,
  type SeriesOverride,
} from "@/lib/appointments";
import { emptyToNull, formatDurationLabel } from "@/lib/crm";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ContactPicker, type ContactChoice } from "./contact-picker";
import { BookingModeSwitch, SeriesRepeatFields, SeriesSessions } from "./series-planner";

type CreateRequest = Schemas["CreateAppointmentRequest"];

export type CreatePreset = { branchId?: string | null; staffMemberId?: string | null; date?: string; time?: string; contactId?: string | null };

export type DialogMode = { kind: "create"; preset?: CreatePreset } | { kind: "reschedule"; appointment: Appointment };

const AUTO = "__auto__";
const WEEKLY = "weekly" as const;

/**
 * Hộp thoại đặt lịch mới hoặc dời lịch. Chọn dịch vụ + ngày xong thì tải khung giờ trống (GET /appointments/availability)
 * hiện thành chip; vẫn gõ giờ tay được (BE kiểm trùng). "Lặp lại" tạo chuỗi lịch và hiện kết quả từng lần.
 */
export function AppointmentDialog({
  mode,
  timeZone,
  branches,
  staff,
  services,
  packages,
  canOverlap,
  slotMinutes = 30,
  onClose,
  onSaved,
}: {
  mode: DialogMode;
  timeZone: string;
  branches: Branch[];
  staff: StaffMember[];
  services: CatalogItem[];
  packages: CatalogItem[];
  /** Có quyền "Quản lý nhân viên & ca làm" → được xếp chồng cố ý. */
  canOverlap: boolean;
  /** Bước lịch hẹn của DN (15/30/60) — danh sách giờ của chế độ Nhiều buổi đi theo bước này. */
  slotMinutes?: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const reschedule = mode.kind === "reschedule" ? mode.appointment : null;
  const preset = mode.kind === "create" ? (mode.preset ?? {}) : {};
  const initialLocal = reschedule ? toLocalInput(reschedule.startAt, timeZone) : "";

  const [branchId, setBranchId] = useState(
    reschedule?.branchId ?? preset.branchId ?? branches.find((b) => b.isDefault)?.id ?? branches[0]?.id ?? "",
  );
  const [contact, setContact] = useState<ContactChoice | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>(reschedule ? reschedule.items.map((i) => i.catalogItemId) : []);
  const [staffId, setStaffId] = useState<string | null>(reschedule?.staffMemberId ?? preset.staffMemberId ?? null);
  const [date, setDate] = useState(reschedule ? initialLocal.slice(0, 10) : (preset.date ?? ""));
  const [time, setTime] = useState(reschedule ? initialLocal.slice(11, 16) : (preset.time ?? ""));
  const [note, setNote] = useState("");
  const [serviceQuery, setServiceQuery] = useState("");
  const [partySize, setPartySize] = useState(1);
  const [source, setSource] = useState<"staff" | "walk_in">("staff");
  const [allowOverlap, setAllowOverlap] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [occurrences, setOccurrences] = useState(4);
  const [overrides, setOverrides] = useState<Record<string, SeriesOverride>>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [outcomes, setOutcomes] = useState<SeriesOutcome[] | null>(null);

  // Khung giờ trống tải theo "khóa" (chi nhánh + ngày + dịch vụ); khóa đổi mà chưa có kết quả = đang tải. Tải cho MỌI nhân viên rồi lọc ở đây
  // theo người đang chọn — vừa hiện giờ, vừa biết ai rảnh lúc nào (chủ dự án yêu cầu 2026-11-29: chọn giờ riêng, chọn nhân viên riêng).
  const [slotsResult, setSlotsResult] = useState<{ key: string; slots: AvailableSlot[] | null; problem: ApiProblem | null } | null>(null);
  const slotsRequest = useRef(0);
  // Nhiều buổi không hiện lưới giờ của một ngày (trống/kín xem ở từng buổi) → không tải.
  const slotDate = repeat ? "" : date;
  const slotsReady = isDateKey(slotDate) && selectedIds.length > 0 && Boolean(branchId);
  const slotsKey = slotsReady ? [branchId, slotDate, selectedIds.join(","), reschedule?.id ?? ""].join("|") : null;

  const errors = problem?.fieldErrors ?? {};
  const branchStaff = useMemo(() => staff.filter((s) => s.branchId === branchId && s.bookable && s.status === "active"), [staff, branchId]);
  const selectedItems = useMemo(
    () => [...services, ...packages].filter((i) => selectedIds.includes(i.id)),
    [services, packages, selectedIds],
  );
  const totalMinutes = selectedItems.reduce((sum, i) => sum + (i.durationMinutes ?? 0), 0);
  const shownServices = useMemo(() => filterByName(services, serviceQuery), [services, serviceQuery]);
  const shownPackages = useMemo(() => filterByName(packages, serviceQuery), [packages, serviceQuery]);

  // Tải khung giờ trống khi đã có ngày + dịch vụ (và đổi chi nhánh / nhân viên).
  useEffect(() => {
    if (!slotsKey) return;
    const requestId = ++slotsRequest.current;
    void (async () => {
      const result = await call(() =>
        api.GET("/appointments/availability", {
          params: {
            query: {
              branchId,
              date: slotDate,
              catalogItemIds: selectedIds.join(","),
              ignoreAppointmentId: reschedule?.id ?? undefined,
            },
          },
        }),
      );
      if (requestId !== slotsRequest.current) return;
      setSlotsResult(result.ok ? { key: slotsKey, slots: result.data, problem: null } : { key: slotsKey, slots: null, problem: result.problem });
    })();
    // slotsKey gói đủ các phụ thuộc; chia nhỏ để không gọi lại khi mảng selectedIds đổi tham chiếu nhưng cùng nội dung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotsKey]);

  const current = slotsResult && slotsResult.key === slotsKey ? slotsResult : null;
  const slotsLoading = Boolean(slotsKey) && !current;
  const slotsProblem = current?.problem ?? null;
  const allGroups = useMemo(() => (current?.slots ? groupSlots(current.slots) : []), [current]);
  // Đã chọn nhân viên → chỉ hiện giờ người đó rảnh.
  const slotGroups = useMemo(() => (staffId ? allGroups.filter((g) => g.staff.some((x) => x.id === staffId)) : allGroups), [allGroups, staffId]);
  // Ai rảnh lúc giờ đang chọn (null = chưa chọn giờ / giờ gõ tay không có trong danh sách).
  const freeAtTime = useMemo(() => {
    if (!time) return null;
    const g = allGroups.find((x) => formatTime(x.startAt, timeZone) === time);
    return g ? g.staff.map((x) => x.id).filter((id): id is string => Boolean(id)) : null;
  }, [allGroups, time, timeZone]);

  // Nhiều buổi (chủ dự án 2026-12-01, lần 3: "đơn giản thôi"): chỉ lặp hằng tuần theo các thứ đã chọn; 4 ô Khách đến vào · Lúc · Bắt đầu từ · Số buổi.
  const clampSessions = (n: number) => Math.min(seriesMaxSessions(WEEKLY), Math.max(SERIES_MIN_SESSIONS, n));
  // Gói liệu trình đang chọn có số buổi → Số buổi tự lấy số đó (vẫn sửa được).
  const packageSessions = selectedItems.find((i) => i.kind === "package" && i.sessionCount)?.sessionCount ?? null;
  // Giờ chọn từ danh sách theo bước lịch của DN (06:00–22:00): giờ lệch lưới (gõ tay 10:32) thì không kiểm tra được trống/kín.
  const timeOptions = useMemo(() => gridSlots({ startMinutes: 6 * 60, endMinutes: 22 * 60 }, slotMinutes).map(minutesToHHmm), [slotMinutes]);

  function toggleItem(id: string, checked: boolean) {
    setSelectedIds((ids) => (checked ? (ids.includes(id) ? ids : [...ids, id]) : ids.filter((x) => x !== id)));
    const sessions = packages.find((pk) => pk.id === id)?.sessionCount;
    if (checked && repeat && sessions) setOccurrences(clampSessions(sessions));
  }

  /** Một buổi ↔ Nhiều buổi. Sang Nhiều buổi: lấy sẵn thứ của ngày đã chọn, chưa chọn ngày thì bắt đầu từ hôm nay. */
  function changeMode(on: boolean) {
    setRepeat(on);
    if (!on) return;
    if (isDateKey(date)) {
      if (weekdays.length === 0) setWeekdays([dayOfWeekOf(date)]);
    } else {
      setDate(todayKey(timeZone));
    }
    if (packageSessions) setOccurrences(clampSessions(packageSessions));
  }

  function changeDate(value: string) {
    setDate(value);
    setOverrides({}); // ngày bắt đầu đổi → các buổi sinh lại từ đầu, bỏ các chỉnh sửa cũ
  }

  const timeOk = /^\d{2}:\d{2}$/.test(time);
  const seriesTime = timeOptions.includes(time) ? time : "";
  const startAt = isDateKey(date) && timeOk ? fromLocalInput(`${date}T${time}`, timeZone) : null;
  // Danh sách buổi có ngay khi có ngày bắt đầu + thứ (chưa chọn giờ vẫn thấy các ngày).
  const plan = useMemo(
    () => (repeat && isDateKey(date) ? buildSeriesPlan({ startDate: date, time: seriesTime, weekdays, cycle: WEEKLY, total: occurrences, overrides }) : null),
    [repeat, date, seriesTime, weekdays, occurrences, overrides],
  );
  const planOk =
    !repeat || (Boolean(seriesTime) && plan !== null && plan.rows.length >= SERIES_MIN_SESSIONS && !plan.rows.some((r) => r.duplicate) && !seriesTooLong(plan.rows));
  const contactReady = contact?.kind === "existing" || (contact?.kind === "new" && contact.name.trim().length > 0);
  const canSubmit = reschedule ? Boolean(startAt) : Boolean(startAt) && selectedIds.length > 0 && contactReady && Boolean(branchId) && planOk;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startAt) return;
    setSaving(true);
    setProblem(null);

    if (reschedule) {
      const result = await call(() =>
        api.POST("/appointments/{appointmentId}/reschedule", { params: { path: { appointmentId: reschedule.id } }, body: { startAt, staffMemberId: staffId } }),
      );
      setSaving(false);
      if (!result.ok) return setProblem(result.problem);
      onSaved();
      onClose();
      return;
    }

    const body: CreateRequest = {
      branchId,
      contactId: contact?.kind === "existing" ? contact.id : null,
      newContact:
        contact?.kind === "new" ? { name: contact.name.trim(), phone: emptyToNull(contact.phone), salutation: contact.salutation } : null,
      staffMemberId: staffId,
      resourceId: null,
      startAt,
      catalogItemIds: selectedIds,
      note: emptyToNull(note),
      partySize,
      source,
      allowOverlap: canOverlap && allowOverlap,
    };

    if (repeat) {
      const startTimes = (plan?.rows ?? []).map((r) => fromLocalInput(`${r.date}T${r.time}`, timeZone)).filter((t): t is string => t !== null);
      const first = { ...body, startAt: startTimes[0] ?? startAt };
      const result = await call(() => api.POST("/appointments/series", { body: { first, cycleDays: seriesCycleDays(WEEKLY), startTimes } }));
      setSaving(false);
      if (!result.ok) return setProblem(result.problem);
      setOutcomes(result.data);
      onSaved();
      return;
    }

    const result = await call(() => api.POST("/appointments", { body }));
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
    onClose();
  }

  const p = reschedule ? "apt-move" : "apt-new";
  const title = reschedule ? "Dời lịch" : "Đặt lịch hẹn";
  const summary = [
    selectedIds.length > 0 && `${selectedIds.length} dịch vụ${totalMinutes > 0 ? ` · ${totalMinutes} phút` : ""}`,
    repeat
      ? plan && plan.rows.length > 0 && `${plan.rows.length} buổi từ ${formatDayShort(plan.rows[0].date)}${seriesTime ? ` lúc ${seriesTime}` : ""}`
      : startAt && `Bắt đầu ${formatDateTimeTz(startAt, timeZone)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const branchSelect =
    !reschedule && !outcomes && branches.length > 1 ? (
      <Field id={`${p}-branch`} label="Chi nhánh" error={errors.branchId}>
        <Select
          value={branchId}
          onValueChange={(v) => {
            setBranchId(v);
            setStaffId(null);
          }}
        >
          <SelectTrigger id={`${p}-branch`} className="h-11 w-full sm:h-9 sm:w-60" aria-invalid={Boolean(errors.branchId)}>
            <SelectValue placeholder="Chọn chi nhánh" />
          </SelectTrigger>
          <SelectContent>
            {branches.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    ) : undefined;

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      {/* Máy tính: 3 cột Khách · Dịch vụ · Thời gian, nút Đặt lịch ở chân hộp đứng yên (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu).
          Màn vừa: 2 cột, phần Thời gian xuống hàng dưới. Điện thoại: sheet trượt từ dưới lên. Dời lịch chỉ có phần Thời gian → hộp hẹp. */}
      <WideDialogContent size={reschedule || outcomes ? "md" : "full"}>
        <WideDialogHeader aside={branchSelect}>
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-pretty">
            {reschedule
              ? `${reschedule.contactName} · ${reschedule.items.map((i) => i.name).join(", ")} · đang hẹn ${formatDateTimeTz(reschedule.startAt, timeZone)}`
              : "Chọn khách, dịch vụ rồi chọn khung giờ trống. Giờ bận hoặc ngoài giờ mở cửa sẽ bị từ chối."}
          </DialogDescription>
        </WideDialogHeader>

        {outcomes ? (
          <>
            <WideDialogBody>
              <SeriesOutcomes outcomes={outcomes} timeZone={timeZone} />
            </WideDialogBody>
            <WideDialogFooter>
              <Button type="button" className="h-11 sm:h-9" onClick={onClose}>
                Đóng
              </Button>
            </WideDialogFooter>
          </>
        ) : (
          <form noValidate onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
            <WideDialogBody
              className={cn(
                "grid content-start gap-x-8 gap-y-6",
                !reschedule && "md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1.1fr)]",
              )}
            >
              {problem && !Object.keys(errors).length && (
                <Alert variant="destructive" className="md:col-span-full">
                  <CircleAlert aria-hidden />
                  <AlertDescription>{problemMessage(problem)}</AlertDescription>
                </Alert>
              )}

              {!reschedule && (
                <>
                  <WideDialogSection title="Khách & yêu cầu">
                    <ContactPicker idPrefix={p} value={contact} onChange={setContact} initialContactId={preset.contactId} errors={errors} disabled={saving} />

                    <div className="grid grid-cols-2 gap-3">
                      <Field id={`${p}-party`} label="Số người" error={errors.partySize}>
                        <Input
                          id={`${p}-party`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={50}
                          value={partySize}
                          disabled={saving}
                          onChange={(e) => setPartySize(Math.max(1, Math.trunc(Number(e.target.value) || 1)))}
                          aria-invalid={Boolean(errors.partySize)}
                          className="h-11 sm:h-9"
                        />
                      </Field>
                      <Field id={`${p}-source`} label="Nguồn" error={errors.source}>
                        <Select value={source} onValueChange={(v) => setSource(v as typeof source)} disabled={saving}>
                          <SelectTrigger id={`${p}-source`} className="h-11 w-full sm:h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="staff">Nhân viên đặt</SelectItem>
                            <SelectItem value="walk_in">Khách đến trực tiếp</SelectItem>
                          </SelectContent>
                        </Select>
                      </Field>
                    </div>

                    <Field id={`${p}-note`} label="Ghi chú" error={errors.note}>
                      <Textarea
                        id={`${p}-note`}
                        rows={3}
                        maxLength={2000}
                        value={note}
                        disabled={saving}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Yêu cầu riêng của khách, lưu ý cho kỹ thuật viên..."
                        aria-invalid={Boolean(errors.note)}
                      />
                    </Field>
                  </WideDialogSection>

                  <WideDialogSection
                    title={
                      <>
                        Dịch vụ
                        {selectedIds.length > 0 && (
                          <span className="font-medium tracking-normal normal-case">
                            {" "}
                            · {selectedIds.length} mục{totalMinutes > 0 && `, ${totalMinutes} phút`}
                          </span>
                        )}
                      </>
                    }
                  >
                    <fieldset className="flex min-w-0 flex-col gap-2">
                      <legend className="sr-only">Dịch vụ</legend>
                      {errors.catalogItemIds && (
                        <p className="flex items-center gap-1.5 text-sm text-destructive">
                          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                          {errors.catalogItemIds}
                        </p>
                      )}
                      {services.length === 0 && packages.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Chưa có dịch vụ nào trong Danh mục. Thêm dịch vụ trước khi đặt lịch.</p>
                      ) : (
                        <>
                          {/* Tìm theo tên, gõ không dấu cũng được ("cham soc tim"). */}
                          <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                            <Input
                              type="search"
                              value={serviceQuery}
                              onChange={(e) => setServiceQuery(e.target.value)}
                              placeholder="Tìm dịch vụ, gói…"
                              aria-label="Tìm dịch vụ hoặc gói"
                              disabled={saving}
                              className="h-11 pl-9 sm:h-9"
                            />
                          </div>

                          {/* Đã chọn: luôn thấy dù đang lọc; bấm × để bỏ. */}
                          {selectedItems.length > 0 && (
                            <ul className="flex flex-wrap gap-1.5" aria-label="Dịch vụ đã chọn">
                              {selectedItems.map((item) => (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    onClick={() => toggleItem(item.id, false)}
                                    disabled={saving}
                                    className="inline-flex min-h-8 max-w-full cursor-pointer items-center gap-1 rounded-full border border-primary/30 bg-primary/5 py-1 pr-2 pl-3 text-left text-xs font-medium transition-colors hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                                    aria-label={`Bỏ ${item.name}`}
                                  >
                                    <span className="line-clamp-1 break-words">{item.name}</span>
                                    <X className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}

                          <div className="scrollbar-thin max-h-72 overflow-y-auto rounded-2xl border bg-card shadow-card md:max-h-[min(26rem,calc(100svh-22rem))]">
                            {shownServices.length > 0 && (
                              <ItemList idPrefix={`${p}-svc`} items={shownServices} selectedIds={selectedIds} onToggle={toggleItem} disabled={saving} />
                            )}
                            {shownPackages.length > 0 && (
                              <>
                                <p className="sticky top-0 z-10 border-y bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">Gói liệu trình</p>
                                <ItemList idPrefix={`${p}-pkg`} items={shownPackages} selectedIds={selectedIds} onToggle={toggleItem} disabled={saving} />
                              </>
                            )}
                            {shownServices.length === 0 && shownPackages.length === 0 && (
                              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Không có dịch vụ nào khớp “{serviceQuery.trim()}”.</p>
                            )}
                          </div>
                        </>
                      )}
                    </fieldset>
                  </WideDialogSection>
                </>
              )}

              {/* Lặp lại trên máy tính rộng: cột Thời gian chiếm 2 hàng để lưới "Các buổi sẽ đặt" nằm ngay dưới Khách + Dịch vụ, không chừa khoảng trống. */}
              <WideDialogSection
                title={reschedule ? undefined : "Thời gian"}
                className={cn(!reschedule && "md:col-span-2 xl:col-span-1", !reschedule && repeat && "xl:row-span-2")}
              >
                {!reschedule && <BookingModeSwitch idPrefix={p} repeat={repeat} disabled={saving} onChange={changeMode} />}

                {repeat ? (
                  <SeriesRepeatFields
                    idPrefix={p}
                    weekdays={weekdays}
                    onWeekdaysChange={setWeekdays}
                    time={seriesTime}
                    timeOptions={timeOptions}
                    onTimeChange={setTime}
                    startDate={date}
                    minDate={todayKey(timeZone)}
                    onStartDateChange={changeDate}
                    total={occurrences}
                    onTotalChange={(n) => setOccurrences(clampSessions(n))}
                    packageSessions={packageSessions}
                    dateError={errors.startAt}
                    disabled={saving}
                  />
                ) : (
                  <>
                <Field id={`${p}-date`} label="Ngày" error={errors.startAt}>
                  <DateInput
                    id={`${p}-date`}
                    required
                    value={date}
                    disabled={saving}
                    onChange={(value) => changeDate(value)}
                    aria-invalid={Boolean(errors.startAt)}
                    className="h-11 sm:h-9 sm:max-w-56"
                  />
                </Field>

                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Khung giờ trống</span>
                  {!slotsReady ? (
                    <p className="rounded-2xl border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
                      Chọn {selectedIds.length === 0 ? "dịch vụ" : "ngày"} để xem giờ còn trống.
                    </p>
                  ) : slotsLoading ? (
                    <p role="status" className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                      Đang tìm giờ trống...
                    </p>
                  ) : slotsProblem ? (
                    <p role="alert" className="text-sm text-destructive">
                      {problemMessage(slotsProblem)}
                    </p>
                  ) : slotGroups.length === 0 ? (
                    // Nói rõ lý do khi biết (người được chọn không làm dịch vụ / chi nhánh chưa ai làm / người đó kín hoặc nghỉ) — 2026-11-29.
                    <p className="rounded-2xl border border-warning/30 bg-warning/[0.06] px-3 py-2.5 text-sm text-pretty">
                      {noSlotReason(selectedIds, staffId, branchStaff) ?? "Ngày này không còn giờ trống. Chọn ngày khác hoặc gõ giờ tay nếu muốn xếp chồng."}
                    </p>
                  ) : (
                    <div role="group" aria-label="Giờ còn trống" className="scrollbar-thin flex max-h-48 flex-wrap gap-2 overflow-y-auto rounded-2xl border bg-muted/30 p-2">
                      {slotGroups.map((g) => {
                        const t = formatTime(g.startAt, timeZone);
                        const active = t === time;
                        return (
                          <button
                            key={g.startAt}
                            type="button"
                            disabled={saving}
                            onClick={() => setTime(t)}
                            aria-pressed={active}
                            className={cn(
                              "flex min-h-11 min-w-16 cursor-pointer flex-col items-center justify-center rounded-xl border px-2.5 py-1 text-sm tabular transition-all duration-150 active:scale-[0.97] sm:min-h-9 motion-reduce:active:scale-100",
                              "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                              active ? "border-transparent bg-active-gradient text-primary-foreground shadow-glow" : "bg-background shadow-xs hover:border-primary/40 hover:bg-primary/5",
                            )}
                          >
                            <span className="font-medium">{t}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {unassignedNote(slotGroups, staffId, branchStaff.length) && (
                    <p className="text-xs text-pretty text-muted-foreground">{unassignedNote(slotGroups, staffId, branchStaff.length)}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Label htmlFor={`${p}-time`} className="text-sm font-normal text-muted-foreground">
                      Hoặc gõ giờ
                    </Label>
                    <Input
                      id={`${p}-time`}
                      type="time"
                      value={time}
                      disabled={saving}
                      onChange={(e) => setTime(e.target.value)}
                      aria-invalid={Boolean(errors.startAt)}
                      aria-describedby={describedBy(`${p}-time`, errors.startAt)}
                      className="h-11 w-36 sm:h-9 sm:w-34"
                    />
                  </div>
                </div>
                  </>
                )}

                <Field
                  id={`${p}-staff`}
                  label="Nhân viên"
                  hint={
                    branchStaff.length === 0
                      ? "Chi nhánh chưa có ai nhận lịch."
                      : repeat
                        ? "Cùng một người cho mọi buổi. Buổi nào người này kín sẽ hiện ⚠ ở danh sách các buổi."
                        : freeAtTime
                        ? `${freeAtTime.length} người rảnh lúc ${time}. “Tự xếp” để hệ thống chọn người rảnh.`
                        : "Chọn giờ trước để xem ai rảnh, hoặc chọn người trước để chỉ xem giờ người đó rảnh."
                  }
                  error={errors.staffMemberId}
                >
                  <Select value={staffId ?? AUTO} onValueChange={(v) => setStaffId(v === AUTO ? null : v)} disabled={saving}>
                    <SelectTrigger id={`${p}-staff`} className="h-11 w-full sm:h-9" aria-invalid={Boolean(errors.staffMemberId)}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={AUTO}>Tự xếp</SelectItem>
                      {branchStaff.map((s) => {
                        const cannot = selectedIds.length > 0 && !canDoAll(s.serviceIds, selectedIds);
                        const busy = !cannot && freeAtTime !== null && !freeAtTime.includes(s.id);
                        return (
                          <SelectItem key={s.id} value={s.id} disabled={cannot || (busy && !allowOverlap)}>
                            {s.displayName}
                            {cannot ? (
                              <span className="text-xs text-muted-foreground"> · không làm dịch vụ đã chọn</span>
                            ) : busy ? (
                              <span className="text-xs text-muted-foreground"> · bận lúc {time}</span>
                            ) : freeAtTime ? (
                              <span className="text-xs text-success"> · rảnh lúc {time}</span>
                            ) : null}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </Field>

                {!reschedule && canOverlap && (
                  <Label htmlFor={`${p}-overlap`} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-normal sm:min-h-9">
                    <Switch id={`${p}-overlap`} checked={allowOverlap} disabled={saving} onCheckedChange={setAllowOverlap} />
                    <span className="flex flex-col">
                      <span className="font-medium">Xếp chồng cố ý</span>
                      <span className="text-xs text-muted-foreground">Bỏ qua kiểm tra trùng giờ của nhân viên (ví dụ hai khách làm cùng lúc).</span>
                    </span>
                  </Label>
                )}

              </WideDialogSection>

              {/* Lặp lại: các buổi trải rộng cả hộp thành lưới thẻ (cột Thời gian hẹp, danh sách dọc phải cuộn — 2026-12-01). */}
              {!reschedule && repeat && (
                <WideDialogSection
                  title={
                    <>
                      Các buổi sẽ đặt
                      {plan && plan.rows.length > 0 && <span className="font-medium tracking-normal normal-case"> · {plan.rows.length}</span>}
                    </>
                  }
                  className="border-t pt-5 md:col-span-full xl:col-span-2"
                >
                  <SeriesSessions
                    timeZone={timeZone}
                    branchId={branchId}
                    catalogItemIds={selectedIds}
                    staffId={staffId}
                    startDate={isDateKey(date) ? date : ""}
                    time={seriesTime}
                    timeOptions={timeOptions}
                    weekdays={weekdays}
                    total={occurrences}
                    overrides={overrides}
                    onOverridesChange={setOverrides}
                    plan={plan}
                    error={errors.startTimes ?? errors.cycleDays}
                    disabled={saving}
                  />
                </WideDialogSection>
              )}
            </WideDialogBody>

            <WideDialogFooter note={summary || undefined}>
              <Button type="button" variant="outline" className="h-11 sm:h-9" disabled={saving} onClick={onClose}>
                Hủy
              </Button>
              <Button type="submit" className="h-11 sm:h-9" disabled={saving || !canSubmit}>
                {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
                {saving ? "Đang lưu..." : reschedule ? "Dời lịch" : repeat ? `Đặt ${plan?.rows.length ?? occurrences} buổi` : "Đặt lịch"}
              </Button>
            </WideDialogFooter>
          </form>
        )}
      </WideDialogContent>
    </Dialog>
  );
}

function ItemList({
  idPrefix,
  items,
  selectedIds,
  onToggle,
  disabled,
}: {
  idPrefix: string;
  items: CatalogItem[];
  selectedIds: string[];
  onToggle: (id: string, checked: boolean) => void;
  disabled: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y">
      {items.map((item) => {
        const checked = selectedIds.includes(item.id);
        const meta = [formatDurationLabel(item), formatMoney(item.price)].filter(Boolean).join(" · ");
        return (
          <li key={item.id}>
            <Label htmlFor={`${idPrefix}-${item.id}`} className={cn("flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm font-normal hover:bg-muted/40", checked && "bg-primary/5")}>
              <Checkbox id={`${idPrefix}-${item.id}`} checked={checked} disabled={disabled} onCheckedChange={(v) => onToggle(item.id, v === true)} />
              {/* Tên trên (xuống dòng, tối đa 2 dòng — trước đây bị cắt "…"), thời lượng · giá ở dòng dưới. Rê chuột xem đủ tên. */}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5" title={item.name}>
                <span className="line-clamp-2 leading-snug break-words">{item.name}</span>
                {meta && <span className="text-xs leading-snug text-muted-foreground tabular">{meta}</span>}
              </span>
            </Label>
          </li>
        );
      })}
    </ul>
  );
}

/** Kết quả từng buổi của chuỗi lịch lặp. */
function SeriesOutcomes({ outcomes, timeZone }: { outcomes: SeriesOutcome[]; timeZone: string }) {
  const ok = outcomes.filter((o) => o.appointment).length;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Đã đặt <span className="font-medium">{ok}/{outcomes.length}</span> buổi. Buổi không đặt được có thể đặt tay sau với giờ khác.
      </p>
      <ol className="flex flex-col divide-y rounded-xl border bg-card">
        {outcomes.map((o, i) => (
          <li key={`${o.startAt}-${i}`} className="flex items-center gap-2 px-3 py-2 text-sm">
            {o.appointment ? <CircleCheck className="size-4 shrink-0 text-success" aria-hidden /> : <CircleX className="size-4 shrink-0 text-destructive" aria-hidden />}
            <span className="w-8 text-muted-foreground">#{i + 1}</span>
            <span className="tabular font-medium">{formatDateTimeTz(o.startAt, timeZone)}</span>
            <span className={cn("ml-auto", o.appointment ? "text-success" : "text-destructive")}>
              {o.appointment ? "Đã đặt" : seriesErrorLabel(o.error) || "Không đặt được"}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
