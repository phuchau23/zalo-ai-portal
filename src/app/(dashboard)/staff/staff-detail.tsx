"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Bot, CalendarClock, CalendarOff, CircleAlert, CircleCheck, IdCard, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/common/field";
import { FilterPills } from "@/components/common/filter-pills";
import { IconTile } from "@/components/common/icon-tile";
import { SectionHeader } from "@/components/common/page-header";
import { ErrorState, LoadingRows } from "@/components/common/states";
import { WeekWindowsEditor } from "@/components/common/week-windows-editor";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { call } from "@/lib/api/call";
import { api, type Appointment, type Branch, type CatalogItem, type StaffMember, type TeamMember, type TimeOff } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { emptyToNull, timeOffConflicts } from "@/lib/crm";
import { formatDateTime } from "@/lib/format";
import { leaveLabel, leaveParts, leaveRange, type LeavePart } from "@/lib/time-off";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { StaffForm } from "./staff-form";

/** Bảng chi tiết một nhân viên: thông tin, dịch vụ làm được, ca cố định, nghỉ phép. */
export function StaffDetail({
  staff,
  branches,
  team,
  services,
  canEdit,
  onChanged,
}: {
  staff: StaffMember;
  branches: Branch[];
  team: TeamMember[] | null;
  services: CatalogItem[];
  canEdit: boolean;
  onChanged: () => void;
}) {
  const { data, problem, loading, reload } = useApiData(() => call(() => api.GET("/staff/{staffId}", { params: { path: { staffId: staff.id } } })));

  if (problem && !data) return <ErrorState problem={problem} onRetry={reload} />;
  if (!data) return <LoadingRows rows={2} columns={2} label="Đang tải nhân viên" />;

  return (
    <div className={cn("flex flex-col gap-4 transition-opacity", loading && "opacity-70")}>
      <section className={sectionCard}>
        <SectionHeader icon={IdCard} title="Thông tin" description="Tên trên lịch, chức danh, chi nhánh, tài khoản đăng nhập." />
        <StaffForm
          idPrefix={`s-${staff.id}`}
          initial={data.staff}
          phone={data.phone}
          branches={branches}
          team={team}
          canEdit={canEdit}
          submitLabel="Lưu thông tin"
          onSubmit={async (body) => {
            const result = await call(() => api.PUT("/staff/{staffId}", { params: { path: { staffId: staff.id } }, body }));
            if (!result.ok) return result.problem;
            reload();
            onChanged();
            return null;
          }}
        />
      </section>

      <ServicesEditor staffId={staff.id} serviceIds={data.serviceIds} services={services} canEdit={canEdit} onSaved={reload} />

      {/* Bộ sửa ca có tiêu đề riêng: chừa chỗ bên trái tiêu đề cho ô biểu tượng để giống các phần khác. */}
      <section className={cn(sectionCard, "relative [&>div>div:first-child]:min-h-8 [&>div>div:first-child]:justify-center [&>div>div:first-child]:pl-11")}>
        <IconTile icon={CalendarClock} size="sm" className="absolute top-4 left-4 sm:top-5 sm:left-5" />
        <ShiftTemplatesEditor staffId={staff.id} templates={data.shiftTemplates} canEdit={canEdit} onSaved={reload} />
      </section>

      <TimeOffEditor staffId={staff.id} timeOff={data.timeOff} canEdit={canEdit} onChanged={reload} />
    </div>
  );
}

/** Mỗi phần của hồ sơ nhân viên là một thẻ riêng. */
const sectionCard = "flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card sm:p-5";

function ServicesEditor({
  staffId,
  serviceIds,
  services,
  canEdit,
  onSaved,
}: {
  staffId: string;
  serviceIds: string[];
  services: CatalogItem[];
  canEdit: boolean;
  onSaved: () => void;
}) {
  const [all, setAll] = useState(serviceIds.length === 0);
  const [selected, setSelected] = useState<string[]>(serviceIds);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  async function save() {
    setSaving(true);
    setProblem(null);
    const result = await call(() => api.PUT("/staff/{staffId}/services", { params: { path: { staffId } }, body: { serviceIds: all ? [] : selected } }));
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    setSaved(true);
    onSaved();
  }

  const touch = () => {
    setSaved(false);
    setProblem(null);
  };

  return (
    <section className={sectionCard}>
      <SectionHeader icon={Bot} title="Dịch vụ làm được" description="Khi đặt lịch chỉ gợi ý nhân viên làm được dịch vụ đó." />
      <Label htmlFor={`sv-${staffId}-all`} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-normal sm:min-h-9">
        <Checkbox
          id={`sv-${staffId}-all`}
          checked={all}
          disabled={!canEdit}
          onCheckedChange={(v) => {
            setAll(v === true);
            touch();
          }}
        />
        Làm được mọi dịch vụ
      </Label>
      {!all &&
        (services.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có dịch vụ nào trong Danh mục.</p>
        ) : (
          <div className="grid gap-1 rounded-xl border bg-muted/30 p-2 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => {
              const id = `sv-${staffId}-${s.id}`;
              return (
                <Label
                  key={s.id}
                  htmlFor={id}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-normal transition-colors hover:bg-background has-data-[state=checked]:bg-accent has-data-[state=checked]:text-accent-foreground sm:min-h-9"
                >
                  <Checkbox
                    id={id}
                    checked={selected.includes(s.id)}
                    disabled={!canEdit}
                    onCheckedChange={(v) => {
                      setSelected((ids) => (v === true ? [...ids.filter((x) => x !== s.id), s.id] : ids.filter((x) => x !== s.id)));
                      touch();
                    }}
                  />
                  <span className="truncate">{s.name}</span>
                </Label>
              );
            })}
          </div>
        ))}
      {problem && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {problemMessage(problem)}
        </p>
      )}
      {canEdit && (
        <div className="flex items-center gap-3">
          <Button type="button" size="sm" className="h-11 sm:h-8" disabled={saving} onClick={() => void save()}>
            {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {saving ? "Đang lưu..." : "Lưu dịch vụ"}
          </Button>
          {saved && (
            <span role="status" className="inline-flex items-center gap-1.5 text-sm text-success">
              <CircleCheck className="size-4" aria-hidden />
              Đã lưu
            </span>
          )}
        </div>
      )}
    </section>
  );
}

function ShiftTemplatesEditor({
  staffId,
  templates,
  canEdit,
  onSaved,
}: {
  staffId: string;
  templates: { dayOfWeek: number; startTime: string; endTime: string }[];
  canEdit: boolean;
  onSaved: () => void;
}) {
  const value = useMemo(() => templates.map((t) => ({ dayOfWeek: t.dayOfWeek, start: t.startTime, end: t.endTime })), [templates]);
  return (
    <WeekWindowsEditor
      idPrefix={`sh-${staffId}`}
      value={value}
      canEdit={canEdit}
      title="Ca cố định"
      description="Lịch làm việc lặp lại hằng tuần. Ngày không có ca là ngày nghỉ. Nghỉ phép bên dưới sẽ trừ khỏi ca."
      emptyLabel="Không làm"
      saveLabel="Lưu ca cố định"
      onSave={async (rows) => {
        const result = await call(() =>
          api.PUT("/staff/{staffId}/shift-templates", {
            params: { path: { staffId } },
            body: { templates: rows.map((r) => ({ dayOfWeek: r.dayOfWeek, startTime: r.start, endTime: r.end })) },
          }),
        );
        if (!result.ok) return result.problem;
        onSaved();
        return null;
      }}
    />
  );
}

function TimeOffEditor({ staffId, timeOff, canEdit, onChanged }: { staffId: string; timeOff: TimeOff[]; canEdit: boolean; onChanged: () => void }) {
  // Nghỉ theo ngày (chủ dự án 2026-12-01): Từ ngày · Đến ngày (mặc định cùng ngày) · một ngày thì chọn thêm buổi.
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [part, setPart] = useState<LeavePart>("full");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const singleDay = Boolean(fromDate) && fromDate === toDate;
  const range = leaveRange(fromDate, toDate, part);

  function changeFrom(value: string) {
    setFromDate(value);
    // Chọn ngày đầu → ngày cuối mặc định cùng ngày (nghỉ một ngày là phổ biến nhất); ngày cuối trước ngày đầu thì kéo theo.
    if (!toDate || toDate < value) setToDate(value);
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!range) return setError("Chọn ngày bắt đầu và ngày kết thúc (không trước ngày bắt đầu).");
    setError(null);
    setBusy(true);
    setProblem(null);
    const result = await call(() => api.POST("/staff/{staffId}/time-off", { params: { path: { staffId } }, body: { fromAt: range.fromAt, toAt: range.toAt, reason: emptyToNull(reason) } }));
    setBusy(false);
    if (!result.ok) return setProblem(result.problem);
    setFromDate("");
    setToDate("");
    setPart("full");
    setReason("");
    onChanged();
  }

  async function remove(timeOffId: string) {
    setBusy(true);
    setProblem(null);
    const result = await call(() => api.DELETE("/staff/{staffId}/time-off/{timeOffId}", { params: { path: { staffId, timeOffId } } }));
    setBusy(false);
    if (!result.ok) setProblem(result.problem);
    onChanged();
  }

  const sorted = [...timeOff].sort((a, b) => b.fromAt.localeCompare(a.fromAt));
  const p = `to-${staffId}`;

  // Lịch hẹn còn hiệu lực rơi vào các khoảng nghỉ sắp tới (hệ thống không tự hủy — chủ DN dời hoặc hủy). Chủ dự án yêu cầu 2026-11-29.
  // Mốc "bây giờ" chốt một lần lúc mở hồ sơ (render phải thuần, không gọi Date.now mỗi lần vẽ).
  const [openedAt] = useState(() => Date.now());
  const upcoming = useMemo(() => timeOff.filter((t) => Date.parse(t.toAt) > openedAt), [timeOff, openedAt]);
  const rangeKey = upcoming.map((t) => `${t.id}:${t.fromAt}:${t.toAt}`).join("|");
  const [appointments, setAppointments] = useState<{ key: string; list: Appointment[] } | null>(null);
  useEffect(() => {
    if (upcoming.length === 0) return;
    const from = upcoming.reduce((m, t) => (t.fromAt < m ? t.fromAt : m), upcoming[0].fromAt);
    const to = upcoming.reduce((m, t) => (t.toAt > m ? t.toAt : m), upcoming[0].toAt);
    let cancelled = false;
    void (async () => {
      const result = await call(() => api.GET("/appointments", { params: { query: { from, to, staffMemberId: staffId } } }));
      if (!cancelled && result.ok) setAppointments({ key: rangeKey, list: result.data });
    })();
    return () => {
      cancelled = true;
    };
    // rangeKey gói đủ phụ thuộc (id + khoảng thời gian của các lần nghỉ sắp tới).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffId, rangeKey]);
  const loaded = appointments && appointments.key === rangeKey ? appointments.list : [];
  const conflictsOf = (t: TimeOff) => (Date.parse(t.toAt) > openedAt ? timeOffConflicts(t, loaded) : []);
  const totalConflicts = new Set(sorted.flatMap((t) => conflictsOf(t).map((a) => a.id))).size;
  return (
    <section className={sectionCard}>
      <SectionHeader icon={CalendarOff} title="Nghỉ phép" description="Trong khoảng này không nhận lịch hẹn cho nhân viên." />
      {canEdit && (
        <form noValidate onSubmit={(e) => void add(e)} className="grid gap-3 sm:grid-cols-2">
          <Field id={`${p}-from`} label="Từ ngày" error={problem?.fieldErrors.fromAt}>
            <DateInput id={`${p}-from`} required value={fromDate} onChange={(value) => changeFrom(value)} aria-invalid={Boolean(problem?.fieldErrors.fromAt)} className="h-11 sm:h-9" />
          </Field>
          <Field id={`${p}-to`} label="Đến ngày" error={problem?.fieldErrors.toAt}>
            <DateInput
              id={`${p}-to`}
              required
              value={toDate}
              min={fromDate || undefined}
              onChange={(value) => setToDate(value)}
              aria-invalid={Boolean(problem?.fieldErrors.toAt)}
              className="h-11 sm:h-9"
            />
          </Field>
          {singleDay && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Nghỉ</span>
              <FilterPills label="Nghỉ cả ngày hay nửa ngày" variant="soft" value={part} options={leaveParts} onChange={setPart} className="sm:max-w-sm" />
            </div>
          )}
          {range && (
            <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm sm:col-span-2">
              Sẽ nghỉ: <span className="font-medium">{leaveLabel(range.fromAt, range.toAt)}</span>
            </p>
          )}
          <Field id={`${p}-reason`} label="Lý do" error={problem?.fieldErrors.reason}>
            <Input id={`${p}-reason`} maxLength={200} placeholder="Nghỉ ốm, việc gia đình" value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(problem?.fieldErrors.reason)} className="h-11 sm:h-9" />
          </Field>
          <Button type="submit" variant="outline" disabled={busy || !range} className="h-11 self-end sm:h-9">
            <Plus aria-hidden />
            Thêm nghỉ phép
          </Button>
        </form>
      )}
      {(error || (problem && !Object.keys(problem.fieldErrors).length)) && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {error ?? (problem && problemMessage(problem))}
        </p>
      )}
      {totalConflicts > 0 && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/[0.07] px-3 py-2.5 text-sm text-pretty">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Có <strong className="tabular">{totalConflicts}</strong> lịch hẹn đã đặt rơi vào thời gian nghỉ. Hệ thống không tự hủy — mở từng lịch để dời
            sang người/ngày khác hoặc hủy và báo khách.
          </span>
        </p>
      )}
      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-4 text-center text-sm text-muted-foreground">Chưa có lịch nghỉ nào.</p>
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-background">
          {sorted.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-sm">
              <IconTile icon={CalendarOff} size="sm" className="size-7" />
              <span className="tabular font-medium">{leaveLabel(t.fromAt, t.toAt)}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{t.reason}</span>
              {canEdit && (
                <Button type="button" variant="ghost" size="icon-sm" className="size-11 sm:size-8" aria-label="Bỏ lịch nghỉ" disabled={busy} onClick={() => void remove(t.id)}>
                  <Trash2 />
                </Button>
              )}
              {conflictsOf(t).length > 0 && (
                <ul className="flex basis-full flex-col gap-1 pl-10" aria-label="Lịch hẹn trùng thời gian nghỉ">
                  {conflictsOf(t).map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="rounded-md bg-warning/15 px-1.5 py-0.5 font-medium text-warning">Trùng lịch</span>
                      <span className="tabular font-medium">{formatDateTime(a.startAt)}</span>
                      <span className="min-w-0 truncate text-muted-foreground">
                        {a.contactName}
                        {a.items.length > 0 && ` · ${a.items.map((i) => i.name).join(", ")}`}
                      </span>
                      <Link
                        href={`/appointments?date=${new Date(a.startAt).toLocaleDateString("en-CA")}`}
                        className="ml-auto inline-flex min-h-8 items-center font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Mở lịch hẹn
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
