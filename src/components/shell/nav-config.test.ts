import { describe, expect, it } from "vitest";
import type { Me } from "@/lib/api/client";
import { buildNav, groupLabelKey, isActive, navTitle } from "./nav-config";

function me(role: "owner" | "staff", navLabels: Record<string, string> = {}): Me {
  return {
    userId: "u-1",
    email: "a@b.c",
    name: "A",
    isSuperAdmin: false,
    currentTenant: { id: "t-1", name: "Tiệm", role, isActive: true, expiresAt: null, permissions: [], branchId: null, navLabels },
    tenants: [],
    features: { commissions: false, attendance: false },
  };
}

describe("isActive", () => {
  it("matches the item and its sub pages", () => {
    expect(isActive("/admin", "/admin")).toBe(true);
    expect(isActive("/admin/0192-tenant", "/admin")).toBe(true);
    expect(isActive("/customers/abc", "/customers")).toBe(true);
    expect(isActive("/zalo-personal/0192-nick", "/zalo-personal")).toBe(true);
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/inbox", "/")).toBe(false);
  });

  it("lights only the more specific item when two menu items match", () => {
    expect(isActive("/admin/proxies", "/admin/proxies")).toBe(true);
    expect(isActive("/admin/proxies", "/admin")).toBe(false);
  });

  it("does not confuse siblings that share a prefix", () => {
    expect(isActive("/zalo-personal", "/care")).toBe(false);
    expect(isActive("/care", "/zalo-personal")).toBe(false);
    expect(isActive("/channels", "/zalo-personal")).toBe(false);
  });
});

describe("buildNav", () => {
  it("has a separate Zalo group: OA and personal nicks, each in exactly one place", () => {
    const { groups } = buildNav(me("owner"));
    const zalo = groups.find((g) => g.id === "zalo");
    expect(zalo?.label).toBe("Kênh Zalo");
    expect(zalo?.items.map((i) => [i.href, i.label])).toEqual([
      ["/channels", "Zalo OA"],
      ["/zalo-personal", "Zalo cá nhân"],
    ]);
    const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs.filter((h) => h === "/channels")).toHaveLength(1);
    expect(hrefs).not.toContain("/zalo-care");
  });

  it("staff see both Zalo items too", () => {
    const { groups } = buildNav(me("staff"));
    const zalo = groups.find((g) => g.id === "zalo");
    expect(zalo?.items.map((i) => i.href)).toEqual(["/channels", "/zalo-personal"]);
  });
});

describe("tên menu doanh nghiệp tự đặt", () => {
  const labels = { "/customers": "Học viên", [groupLabelKey("customers")]: "Học viên", "/settings": "Thiết lập" };

  it("đổi tên mục, tên nhóm và Cài đặt, giữ tên gốc để sửa", () => {
    const { groups, settings } = buildNav(me("owner", labels));
    const customers = groups.find((g) => g.id === "customers")!;
    expect(customers.label).toBe("Học viên");
    expect(customers.defaultLabel).toBe("Khách hàng");
    const item = customers.items.find((i) => i.href === "/customers")!;
    expect(item.label).toBe("Học viên");
    expect(item.defaultLabel).toBe("Khách hàng");
    expect(customers.items.find((i) => i.href === "/care")!.label).toBe("Cần chăm sóc"); // mục không đổi giữ tên gốc
    expect(settings?.label).toBe("Thiết lập");
  });

  it("không đặt gì thì như cũ", () => {
    const { groups } = buildNav(me("owner"));
    expect(groups.find((g) => g.id === "customers")!.label).toBe("Khách hàng");
  });

  it("tiêu đề trang đổi theo khi trùng tên gốc của mục đang mở", () => {
    expect(navTitle("Khách hàng", "/customers", labels)).toBe("Học viên");
    expect(navTitle("Khách hàng", "/customers/abc", labels)).toBe("Học viên");
    expect(navTitle("Tài khoản & phân quyền", "/settings/team", labels)).toBe("Tài khoản & phân quyền"); // trang con tiêu đề khác
    expect(navTitle("Cài đặt", "/settings", labels)).toBe("Thiết lập");
    expect(navTitle("Báo cáo", "/reports", labels)).toBe("Báo cáo"); // mục không đổi
    expect(navTitle("Khách hàng", "/customers", undefined)).toBe("Khách hàng");
  });
});
