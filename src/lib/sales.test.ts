import { describe, expect, it } from "vitest";
import {
  bankNameOf,
  computeTotals,
  dateRangeToIso,
  defaultDateRange,
  formatQty,
  invoiceCanEdit,
  invoiceStatusOf,
  isBankBin,
  LINE_PICK_CUSTOM,
  LINE_PICK_PACKAGE,
  lineKindLabel,
  linePickerGroups,
  lockedInvoiceActions,
  lockedInvoiceActionsHint,
  lineTotal,
  nextInvoiceActions,
  packageCoveringService,
  packageStatusActions,
  packageStatusOf,
  parseMoney,
  parseQty,
  paymentMethodLabel,
  shiftDifference,
  voucherIsUsable,
  voucherValueLabel,
  walletKindLabel,
} from "./sales";

const plain = (s: string) => s.replace(/\s/g, " ");

describe("labels", () => {
  it("maps invoice status, payment method, line kind", () => {
    expect(invoiceStatusOf("paid")).toEqual({ label: "Đã thanh toán", variant: "success" });
    expect(invoiceStatusOf("weird")).toEqual({ label: "weird", variant: "outline" });
    expect(paymentMethodLabel("wallet")).toBe("Thẻ trả trước");
    expect(paymentMethodLabel("refund")).toBe("Hoàn tiền");
    expect(paymentMethodLabel("card")).toBe("Thẻ ngân hàng");
    expect(lineKindLabel("redemption")).toBe("Dùng buổi gói");
    expect(walletKindLabel("topup")).toBe("Nạp tiền");
    expect(packageStatusOf("paused").label).toBe("Bảo lưu");
  });
});

describe("totals", () => {
  it("computes line total without going negative", () => {
    expect(lineTotal({ quantity: 2, unitPrice: 100_000, discount: 50_000 })).toBe(150_000);
    expect(lineTotal({ quantity: 1, unitPrice: 100_000, discount: 500_000 })).toBe(0);
  });

  it("caps invoice discount and voucher at the subtotal", () => {
    const lines = [
      { quantity: 1, unitPrice: 300_000, discount: 0 },
      { quantity: 2, unitPrice: 100_000, discount: 20_000 },
    ];
    expect(computeTotals(lines, 50_000, 30_000)).toEqual({ subtotal: 480_000, discount: 50_000, voucher: 30_000, total: 400_000 });
    expect(computeTotals(lines, 1_000_000, 10_000)).toEqual({ subtotal: 480_000, discount: 480_000, voucher: 0, total: 0 });
    expect(computeTotals([])).toEqual({ subtotal: 0, discount: 0, voucher: 0, total: 0 });
  });
});

describe("invoice actions", () => {
  const all = { canVoid: true, canRefund: true };
  const none = { canVoid: false, canRefund: false };

  it("only open invoices are editable", () => {
    expect(invoiceCanEdit("open")).toBe(true);
    expect(invoiceCanEdit("partial")).toBe(false);
  });

  it("lists actions by status", () => {
    expect(nextInvoiceActions("open", all, { total: 500_000, due: 500_000, paidAmount: 0 })).toEqual(["edit", "discount", "pay", "void"]);
    expect(nextInvoiceActions("open", all, { total: 0, due: 0, paidAmount: 0 })).toEqual(["edit", "discount", "close_zero", "void"]);
    expect(nextInvoiceActions("partial", all, { total: 500_000, due: 200_000, paidAmount: 300_000 })).toEqual(["pay", "receipt", "void", "refund"]);
    expect(nextInvoiceActions("paid", all, { total: 500_000, due: 0, paidAmount: 500_000 })).toEqual(["receipt", "void", "refund"]);
    expect(nextInvoiceActions("void", all)).toEqual([]);
    expect(nextInvoiceActions("refunded", all, { total: 500_000, due: 0, paidAmount: 500_000 })).toEqual(["receipt"]);
  });

  it("hides void/refund without permission", () => {
    expect(nextInvoiceActions("paid", none, { total: 500_000, due: 0, paidAmount: 500_000 })).toEqual(["receipt"]);
  });

  it("lists void/refund the status allows but the user may not do, with a hint", () => {
    const paid = { total: 500_000, due: 0, paidAmount: 500_000 };
    expect(lockedInvoiceActions("paid", none, paid)).toEqual(["refund", "void"]);
    expect(lockedInvoiceActions("paid", { canVoid: true, canRefund: false }, paid)).toEqual(["refund"]);
    expect(lockedInvoiceActions("paid", all, paid)).toEqual([]);
    // Hóa đơn 0 đ đã chốt: không có tiền để hoàn → chỉ khóa nút hủy.
    expect(lockedInvoiceActions("paid", none, { total: 0, due: 0, paidAmount: 0 })).toEqual(["void"]);
    expect(lockedInvoiceActions("void", none)).toEqual([]);

    expect(lockedInvoiceActionsHint(["refund", "void"])).toBe("Bạn chưa có quyền Hoàn tiền và Hủy hóa đơn. Nhờ chủ doanh nghiệp bật ở Cài đặt → Tài khoản & phân quyền.");
    expect(lockedInvoiceActionsHint(["void"])).toContain("quyền Hủy hóa đơn.");
    expect(lockedInvoiceActionsHint([])).toBeNull();
  });
});

describe("packages", () => {
  it("offers pause/cancel for active and reactivate for paused", () => {
    expect(packageStatusActions("active").map((a) => a.status)).toEqual(["paused", "cancelled"]);
    expect(packageStatusActions("paused").map((a) => a.status)).toEqual(["active", "cancelled"]);
    expect(packageStatusActions("expired")).toEqual([]);
  });
});

describe("vouchers", () => {
  it("formats value by kind", () => {
    expect(plain(voucherValueLabel({ kind: "percent", value: 10, maxDiscount: 50_000 }))).toBe("10% (tối đa 50.000 đ)");
    expect(voucherValueLabel({ kind: "percent", value: 10, maxDiscount: null })).toBe("10%");
    expect(plain(voucherValueLabel({ kind: "amount", value: 20_000 }))).toBe("20.000 đ");
  });

  it("checks usability by active flag, dates and uses", () => {
    const now = Date.parse("2026-10-15T00:00:00Z");
    const base = { isActive: true, validFrom: null, validTo: null, maxUses: null, usedCount: 0 };
    expect(voucherIsUsable(base, now)).toBe(true);
    expect(voucherIsUsable({ ...base, isActive: false }, now)).toBe(false);
    expect(voucherIsUsable({ ...base, validFrom: "2026-11-01T00:00:00Z" }, now)).toBe(false);
    expect(voucherIsUsable({ ...base, validTo: "2026-10-01T00:00:00Z" }, now)).toBe(false);
    expect(voucherIsUsable({ ...base, maxUses: 3, usedCount: 3 }, now)).toBe(false);
    expect(voucherIsUsable({ ...base, maxUses: 3, usedCount: 2 }, now)).toBe(true);
  });
});

describe("cash shift", () => {
  it("returns counted minus expected, null when unknown", () => {
    expect(shiftDifference(1_000_000, 950_000)).toBe(-50_000);
    expect(shiftDifference(null, 1)).toBeNull();
  });
});

describe("banks and inputs", () => {
  it("maps BIN to bank name and validates BIN", () => {
    expect(bankNameOf("970436")).toBe("Vietcombank");
    expect(bankNameOf("000000")).toBeNull();
    expect(isBankBin("970407")).toBe(true);
    expect(isBankBin("97040")).toBe(false);
  });

  it("formats and parses quantities and money", () => {
    expect(formatQty(2)).toBe("2");
    expect(formatQty(1.5)).toBe("1,5");
    expect(formatQty(null)).toBe("—");
    expect(parseQty("1,5")).toBe(1.5);
    expect(parseQty("")).toBeNull();
    expect(parseMoney("1.500.000")).toBe(1_500_000);
    expect(parseMoney("abc")).toBeNull();
  });

  it("builds default range and converts to ISO", () => {
    const now = Date.parse("2026-10-15T12:00:00Z");
    const range = defaultDateRange(30, now);
    expect(range.to).toBe("2026-10-15");
    expect(range.from).toBe("2026-09-15");
    const iso = dateRangeToIso("2026-10-01", "2026-10-15");
    expect(iso.from && new Date(iso.from).getTime()).toBe(new Date("2026-10-01T00:00").getTime());
    expect(iso.to && new Date(iso.to).getTime()).toBe(new Date("2026-10-16T00:00").getTime());
    expect(dateRangeToIso("", "")).toEqual({ from: undefined, to: undefined });
  });
});

describe("line picker", () => {
  const catalog = [
    { id: "s1", name: "Châm cứu", kind: "service", price: 300000 },
    { id: "s2", name: "Gói Mẹ Khỏe massage sau sinh", kind: "service", price: null },
    { id: "p1", name: "Chăm sóc phục hồi stress", kind: "package", price: 7000000 },
    { id: "x1", name: "Dầu xoa bóp", kind: "product", price: 120000 },
    { id: "r1", name: "Phòng VIP", kind: "resource", price: 0 },
  ];
  const packages = [{ id: "cp1", name: "Chăm sóc phục hồi stress", remaining: 3, totalSessions: 10 }];

  it("groups in order, skips unknown kinds, always keeps the custom line", () => {
    const groups = linePickerGroups({ packages, catalog, query: "" });
    expect(groups.map((g) => g.label)).toEqual(["Dùng buổi gói của khách", "Dịch vụ", "Gói liệu trình", "Sản phẩm", "Khác"]);
    expect(groups[0].options[0]).toMatchObject({ value: `${LINE_PICK_PACKAGE}cp1`, meta: "còn 3/10 buổi" });
    expect(groups[1].options[1]).toMatchObject({ meta: "Liên hệ", muted: true });
    expect(groups.at(-1)?.options).toEqual([{ value: LINE_PICK_CUSTOM, name: "Dòng tự nhập", meta: "mô tả + giá" }]);
  });

  it("filters without accents and drops empty groups", () => {
    const groups = linePickerGroups({ packages, catalog, query: "cham" });
    expect(groups.map((g) => g.label)).toEqual(["Dùng buổi gói của khách", "Dịch vụ", "Gói liệu trình", "Khác"]);
    expect(groups[1].options.map((o) => o.value)).toEqual(["s1"]);
    expect(linePickerGroups({ packages, catalog, query: "noi mi" }).map((g) => g.label)).toEqual(["Khác"]);
  });

  it("shows the customer's package when the typed name is a service inside it", () => {
    const withServices = [{ ...packages[0], serviceIds: ["s1"] }];
    const groups = linePickerGroups({ packages: withServices, catalog, query: "cham cuu" });
    expect(groups.map((g) => g.label)).toEqual(["Dùng buổi gói của khách", "Dịch vụ", "Khác"]);
    expect(groups[0].options[0]).toMatchObject({ value: `${LINE_PICK_PACKAGE}cp1`, name: "Chăm sóc phục hồi stress" });
    // Dịch vụ không thuộc gói → gói không hiện.
    expect(linePickerGroups({ packages: withServices, catalog, query: "dau xoa bop" })[0].label).toBe("Sản phẩm");
  });
});

describe("packageCoveringService", () => {
  const pkg = (id: string, remaining: number, serviceIds: string[], expiresAt: string | null = null, createdAt = "2026-12-01T00:00:00Z") => ({
    id,
    remaining,
    serviceIds,
    expiresAt,
    createdAt,
  });

  it("finds a package that covers the service and still has sessions", () => {
    expect(packageCoveringService([pkg("a", 5, ["s1"])], "s1")).toMatchObject({ pkg: { id: "a" }, available: 5 });
    expect(packageCoveringService([pkg("a", 5, ["s2"])], "s1")).toBeNull();
    expect(packageCoveringService([pkg("a", 0, ["s1"])], "s1")).toBeNull();
    expect(packageCoveringService([pkg("a", 5, ["s1"])], null)).toBeNull();
  });

  it("subtracts package-session lines already in the draft invoice", () => {
    expect(packageCoveringService([pkg("a", 2, ["s1"])], "s1", { a: 1 })).toMatchObject({ available: 1 });
    expect(packageCoveringService([pkg("a", 2, ["s1"])], "s1", { a: 2 })).toBeNull();
  });

  it("prefers the package that expires first, then the oldest, like the server", () => {
    const list = [pkg("late", 3, ["s1"], "2027-06-01T00:00:00Z"), pkg("never", 3, ["s1"]), pkg("soon", 3, ["s1"], "2027-01-01T00:00:00Z")];
    expect(packageCoveringService(list, "s1")?.pkg.id).toBe("soon");
    const noExpiry = [pkg("new", 3, ["s1"], null, "2026-12-05T00:00:00Z"), pkg("old", 3, ["s1"], null, "2026-11-01T00:00:00Z")];
    expect(packageCoveringService(noExpiry, "s1")?.pkg.id).toBe("old");
    // Gói đầu đã dùng hết trong hóa đơn nháp → sang gói sau.
    expect(packageCoveringService(list, "s1", { soon: 3 })?.pkg.id).toBe("late");
  });
});
