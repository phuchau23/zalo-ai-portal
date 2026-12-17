import { describe, expect, it } from "vitest";
import {
  branchName,
  dateToIso,
  isoToDateInput,
  dayNames,
  dayOrder,
  emptyToNull,
  formatDurationLabel,
  groupHoursByDay,
  hasPermission,
  hhmmToMinutes,
  isCatalogKind,
  isHHmm,
  timeOffConflicts,
  isValidWindow,
  kindLabels,
  normalizeCode,
  parseOptionalInt,
  permissionLabel,
  permissionSummary,
  groupPermissions,
  permissionGroups,
  sensitivePermissions,
  statusOf,
  branchStatusLabels,
  findWindowProblem,
  validateWindows,
  windowsOverlap,
} from "./crm";

describe("permissions", () => {
  it("labels known codes and falls back to the code", () => {
    expect(permissionLabel("manage_catalog")).toBe("Quản lý danh mục bán");
    expect(permissionLabel("something_new")).toBe("something_new");
  });

  it("summarises per role", () => {
    expect(permissionSummary("owner", [])).toBe("Toàn quyền");
    expect(permissionSummary("staff", [])).toBe("Chưa có quyền thêm");
    expect(permissionSummary("staff", ["a", "b", "c"])).toBe("3 quyền");
  });

  it("owner always passes, staff needs the code", () => {
    expect(hasPermission({ role: "owner", permissions: [] }, "refund")).toBe(true);
    expect(hasPermission({ role: "staff", permissions: ["refund"] }, "refund")).toBe(true);
    expect(hasPermission({ role: "staff", permissions: [] }, "refund")).toBe(false);
    expect(hasPermission({ role: "staff" }, "refund")).toBe(false);
    expect(hasPermission(null, "refund")).toBe(false);
  });
});

describe("permission groups", () => {
  it("splits the BE list into three groups of four and keeps unknown codes", () => {
    const all = permissionGroups.flatMap((g) => g.codes);
    expect(all).toHaveLength(12);
    const groups = groupPermissions([...all, "new_code"]);
    expect(groups.map((g) => [g.id, g.codes.length])).toEqual([["view", 4], ["manage", 4], ["money", 4], ["other", 1]]);
    expect(groupPermissions(["refund"]).map((g) => g.id)).toEqual(["money"]); // nhóm rỗng bị bỏ
    expect(sensitivePermissions.has("refund")).toBe(true);
    expect(sensitivePermissions.has("view_reports")).toBe(false);
  });
});

describe("days", () => {
  it("starts with Sunday like the BE and displays Monday first", () => {
    expect(dayNames[0]).toBe("CN");
    expect(dayNames[1]).toBe("T2");
    expect(dayOrder[0]).toBe(1);
    expect(dayOrder[6]).toBe(0);
  });
});

describe("catalog kinds", () => {
  it("has Vietnamese labels", () => {
    expect(kindLabels.service).toBe("Dịch vụ");
    expect(kindLabels.package).toBe("Gói liệu trình");
    expect(kindLabels.product).toBe("Sản phẩm");
  });

  it("guards unknown kinds", () => {
    expect(isCatalogKind("service")).toBe(true);
    expect(isCatalogKind("faq")).toBe(false);
    expect(isCatalogKind(undefined)).toBe(false);
  });
});

describe("time", () => {
  it("validates HH:mm", () => {
    expect(isHHmm("09:00")).toBe(true);
    expect(isHHmm("23:59")).toBe(true);
    expect(isHHmm("24:00")).toBe(false);
    expect(isHHmm("9:00")).toBe(false);
    expect(isHHmm("")).toBe(false);
  });

  it("converts to minutes", () => {
    expect(hhmmToMinutes("01:30")).toBe(90);
    expect(hhmmToMinutes("abc")).toBeNull();
  });

  it("requires start before end", () => {
    expect(isValidWindow("08:00", "12:00")).toBe(true);
    expect(isValidWindow("12:00", "12:00")).toBe(false);
    expect(isValidWindow("13:00", "12:00")).toBe(false);
  });

  it("detects overlap but allows touching windows", () => {
    expect(windowsOverlap({ start: "08:00", end: "12:00" }, { start: "11:00", end: "13:00" })).toBe(true);
    expect(windowsOverlap({ start: "08:00", end: "12:00" }, { start: "12:00", end: "13:00" })).toBe(false);
  });
});

describe("groupHoursByDay", () => {
  it("groups and sorts rows per day with every day present", () => {
    const grouped = groupHoursByDay([
      { dayOfWeek: 1, openTime: "13:00", closeTime: "17:00" },
      { dayOfWeek: 1, openTime: "08:00", closeTime: "12:00" },
      { dayOfWeek: 0, openTime: "09:00", closeTime: "11:00" },
      { dayOfWeek: 9, openTime: "09:00", closeTime: "11:00" },
    ]);
    expect(Object.keys(grouped)).toHaveLength(7);
    expect(grouped[1].map((r) => r.openTime)).toEqual(["08:00", "13:00"]);
    expect(grouped[0]).toHaveLength(1);
    expect(grouped[2]).toEqual([]);
  });

  it("also reads startTime rows (shift templates)", () => {
    const grouped = groupHoursByDay([
      { dayOfWeek: 3, startTime: "14:00", endTime: "18:00" },
      { dayOfWeek: 3, startTime: "08:00", endTime: "12:00" },
    ]);
    expect(grouped[3].map((r) => r.startTime)).toEqual(["08:00", "14:00"]);
  });
});

describe("validateWindows", () => {
  it("accepts valid non-overlapping windows", () => {
    expect(
      validateWindows([
        { dayOfWeek: 1, start: "08:00", end: "12:00" },
        { dayOfWeek: 1, start: "13:00", end: "17:00" },
        { dayOfWeek: 2, start: "08:00", end: "17:00" },
      ]),
    ).toBeNull();
  });

  it("reports format, order and overlap errors with the full day name and the window", () => {
    expect(validateWindows([{ dayOfWeek: 1, start: "8h", end: "12:00" }])).toContain("Thứ hai");
    const order = validateWindows([{ dayOfWeek: 0, start: "12:00", end: "08:00" }]);
    expect(order).toContain("Chủ nhật, khung 12:00–08:00");
    expect(order).toContain("AM/PM");
    expect(
      validateWindows([
        { dayOfWeek: 5, start: "08:00", end: "12:00" },
        { dayOfWeek: 5, start: "11:00", end: "13:00" },
      ]),
    ).toBe("Thứ sáu: khung 08:00–12:00 và 11:00–13:00 chồng lên nhau.");
  });

  it("explains that 12:00 AM is midnight when the end lands on 00:00", () => {
    // Chọn "12:00 AM" trong ô giờ 12 giờ để chỉ 12 giờ trưa → ô lưu 00:00.
    expect(validateWindows([{ dayOfWeek: 1, start: "08:00", end: "00:00" }])).toContain("“12:00 AM” là 0 giờ đêm — 12 giờ trưa là “12:00 PM”");
  });

  it("returns the windows at fault so the editor can mark them", () => {
    const bad = { dayOfWeek: 1, start: "08:00", end: "00:00", key: 7 };
    const ok = { dayOfWeek: 1, start: "13:00", end: "21:00", key: 8 };
    expect(findWindowProblem([ok, bad])?.rows).toEqual([bad]);
    const a = { dayOfWeek: 2, start: "08:00", end: "12:00", key: 1 };
    const b = { dayOfWeek: 2, start: "11:00", end: "13:00", key: 2 };
    expect(findWindowProblem([b, a])?.rows).toEqual([a, b]);
    expect(findWindowProblem([ok])).toBeNull();
  });
});

describe("formatDurationLabel", () => {
  it("formats per kind", () => {
    expect(formatDurationLabel({ kind: "service", durationMinutes: 60 })).toBe("60 phút");
    expect(formatDurationLabel({ kind: "package", sessionCount: 5, durationMinutes: 90, validityDays: 180 })).toBe("5 buổi · 90 phút/buổi · hạn 180 ngày");
    expect(formatDurationLabel({ kind: "product", durationMinutes: 60 })).toBe("");
    expect(formatDurationLabel({ kind: "service", durationMinutes: null })).toBe("");
  });
});

describe("inputs", () => {
  it("normalizes codes to uppercase ASCII", () => {
    expect(normalizeCode("dv massage 60")).toBe("DV-MASSAGE-60");
    expect(normalizeCode("Gói Đẹp Da!")).toBe("GOI-DEP-DA");
    expect(normalizeCode("sp_01")).toBe("SP_01");
  });

  it("parses optional integers", () => {
    expect(parseOptionalInt("")).toBeNull();
    expect(parseOptionalInt(" 45 ")).toBe(45);
    expect(parseOptionalInt("45.9")).toBe(45);
    expect(parseOptionalInt("abc")).toBeNull();
  });

  it("maps empty strings to null", () => {
    expect(emptyToNull("  ")).toBeNull();
    expect(emptyToNull(" a ")).toBe("a");
    expect(emptyToNull(undefined)).toBeNull();
  });
});

describe("labels", () => {
  it("resolves branch names", () => {
    const branches = [{ id: "1", name: "Quận 1" }];
    expect(branchName(branches, null)).toBe("Mọi chi nhánh");
    expect(branchName(branches, "1")).toBe("Quận 1");
    expect(branchName(branches, "2")).toBe("(không rõ)");
  });

  it("falls back for unknown statuses", () => {
    expect(statusOf(branchStatusLabels, "active").label).toBe("Đang hoạt động");
    expect(statusOf(branchStatusLabels, "weird")).toEqual({ label: "weird", variant: "outline" });
  });
});

describe("timeOffConflicts", () => {
  const leave = { fromAt: "2026-11-29T18:00:00Z", toAt: "2026-12-01T04:17:00Z" };
  const apt = (startAt: string, endAt: string, status = "booked") => ({ startAt, endAt, status });

  it("finds active appointments overlapping the leave, sorted by time", () => {
    const list = [apt("2026-12-01T04:00:00Z", "2026-12-01T05:00:00Z"), apt("2026-11-30T07:00:00Z", "2026-11-30T08:00:00Z"), apt("2026-12-02T07:00:00Z", "2026-12-02T08:00:00Z")];
    expect(timeOffConflicts(leave, list).map((a) => a.startAt)).toEqual(["2026-11-30T07:00:00Z", "2026-12-01T04:00:00Z"]);
  });

  it("ignores cancelled, no-show and finished appointments and ones touching the edges", () => {
    expect(timeOffConflicts(leave, [apt("2026-11-30T07:00:00Z", "2026-11-30T08:00:00Z", "cancelled")])).toEqual([]);
    expect(timeOffConflicts(leave, [apt("2026-11-29T17:00:00Z", "2026-11-29T18:00:00Z")])).toEqual([]);
  });
});

describe("date-only inputs", () => {
  it("turns a day into its start or its last second, in local time", () => {
    expect(dateToIso("2026-12-02", "start")).toBe(new Date(2026, 11, 2).toISOString());
    expect(dateToIso("2026-12-02", "end")).toBe(new Date(2026, 11, 2, 23, 59, 59).toISOString());
    expect(dateToIso("", "end")).toBeNull();
    expect(dateToIso("2026-12-02T09:00", "start")).toBeNull();
  });

  it("reads an ISO time back as the local day", () => {
    expect(isoToDateInput(new Date(2026, 11, 2, 23, 59, 59).toISOString())).toBe("2026-12-02");
    expect(isoToDateInput(null)).toBe("");
    expect(isoToDateInput("nope")).toBe("");
  });
});
