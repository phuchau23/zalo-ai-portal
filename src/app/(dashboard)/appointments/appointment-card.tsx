"use client";

import { Bot } from "lucide-react";
import type { Appointment } from "@/lib/api/client";
import { formatTimeRange, isTerminal, serviceNames, statusBlockClass, statusDotClass, statusLabel } from "@/lib/appointments";
import { cn } from "@/lib/utils";
import { statusAccent } from "./tones";

/**
 * Thẻ lịch hẹn gọn (tuần, hồ sơ khách). Thẻ trắng viền mảnh, vạch trái theo màu riêng của nhân viên (`staffColor`, dữ liệu BE
 * lưu, không phải màu giao diện; không có thì theo trạng thái), trạng thái là chấm + chữ, "bot đặt" là biểu tượng đơn sắc —
 * không nền pha màu, không nhãn tí hon (chủ dự án 2026-11-17). Nổi nhẹ khi rê chuột.
 */
export function AppointmentCard({
  appointment: a,
  timeZone,
  staffColor,
  showStaff = true,
  showDate,
  focused = false,
  onSelect,
}: {
  appointment: Appointment;
  timeZone: string;
  staffColor?: string | null;
  showStaff?: boolean;
  /** Chuỗi ngày hiện trước giờ (dùng khi danh sách gộp nhiều ngày). */
  showDate?: string;
  /** Lịch vừa được nhảy tới (?focus=) → nháy sáng. */
  focused?: boolean;
  onSelect: (id: string) => void;
}) {
  const status = statusLabel(a.status);
  const ended = isTerminal(a.status);
  const bot = a.source === "bot";
  return (
    <button
      type="button"
      data-appointment-id={a.id}
      onClick={() => onSelect(a.id)}
      aria-label={`${formatTimeRange(a.startAt, a.endAt, timeZone)} ${a.contactName}, ${status.label}${bot ? ", bot đặt" : ""}`}
      className={cn(
        "relative flex min-h-11 w-full cursor-pointer flex-col gap-0.5 overflow-hidden rounded-xl border border-border py-2 pr-2.5 pl-4 text-left text-xs shadow-xs lift",
        "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        statusBlockClass(a.status),
        focused && "appt-focus",
      )}
    >
      <span
        className={cn("absolute inset-y-2 left-1.5 w-[3px] rounded-full", !staffColor && statusAccent(a.status))}
        // Màu riêng của nhân viên do BE lưu (#rrggbb) để nhận ra trên lịch; không phải token giao diện.
        style={staffColor ? { backgroundColor: staffColor } : undefined}
        aria-hidden
      />
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="tabular shrink-0 font-semibold">
          {showDate && <span className="font-normal text-muted-foreground">{showDate} · </span>}
          {formatTimeRange(a.startAt, a.endAt, timeZone)}
        </span>
        {bot && <Bot className="size-3 shrink-0 text-muted-foreground" aria-hidden />}
        <span className="ml-auto inline-flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
          <span className={cn("size-1.5 shrink-0 rounded-full", statusDotClass(a.status))} aria-hidden />
          <span className="truncate">{status.label}</span>
        </span>
      </span>
      <span className={cn("truncate text-[13px] font-semibold", ended && a.status !== "done" && "text-muted-foreground")}>{a.contactName}</span>
      <span className="truncate text-muted-foreground">{serviceNames(a.items) || "—"}</span>
      {showStaff && <span className="truncate text-muted-foreground">{a.staffName ?? "Chưa xếp"}</span>}
    </button>
  );
}
