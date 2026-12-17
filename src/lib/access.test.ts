import { describe, expect, it } from "vitest";
import { canAccess, forbiddenCopy } from "./access";

const owner = { role: "owner", permissions: [] };
const staff = { role: "staff", permissions: ["view_reports"] };

describe("canAccess", () => {
  it("lets everyone see items without a rule", () => {
    expect(canAccess({}, staff)).toBe(true);
  });

  it("hides owner-only items from staff, even with permissions", () => {
    expect(canAccess({ ownerOnly: true }, owner)).toBe(true);
    expect(canAccess({ ownerOnly: true }, staff)).toBe(false);
  });

  it("shows permission items to the owner and to staff holding that permission", () => {
    expect(canAccess({ permission: "manage_staff" }, owner)).toBe(true);
    expect(canAccess({ permission: "view_reports" }, staff)).toBe(true);
    expect(canAccess({ permission: "manage_staff" }, staff)).toBe(false);
  });

  it("hides restricted items when there is no current business", () => {
    expect(canAccess({ ownerOnly: true }, null)).toBe(false);
    expect(canAccess({ permission: "view_reports" }, undefined)).toBe(false);
  });
});

describe("forbiddenCopy", () => {
  it("explains the system admin area for /admin pages", () => {
    expect(forbiddenCopy("/admin").area).toBe("Quản trị hệ thống");
    expect(forbiddenCopy("/admin/proxies").rest).toContain("quản trị Remi");
  });

  it("does not treat lookalike paths as the admin area", () => {
    expect(forbiddenCopy("/administrator").area).toBeNull();
  });

  it("names owner-only business pages", () => {
    const copy = forbiddenCopy("/settings/team");
    expect(copy.area).toBe("Tài khoản & phân quyền");
    expect(copy.rest).toContain("chủ doanh nghiệp");
  });

  it("falls back to a generic owner message", () => {
    expect(forbiddenCopy("/something")).toEqual({ area: null, rest: expect.stringContaining("chủ doanh nghiệp") });
    expect(forbiddenCopy("").area).toBeNull();
  });
});
