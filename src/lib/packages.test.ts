import { describe, expect, it } from "vitest";
import { daysFromToday, expiryView, lastUsedText, packageStateLabel, paymentView, sessionAdjustView } from "./packages";

// 2026-12-02 10:00 giờ Việt Nam.
const now = Date.UTC(2026, 11, 2, 3, 0);

describe("gói liệu trình", () => {
  it("tiền của gói: còn nợ / đã thu đủ, luôn ghi số hóa đơn", () => {
    expect(paymentView(null)).toBeNull();
    const deposit = { invoiceId: "i-11", invoiceNumber: 11, total: 13_000_000, paid: 5_000_000, due: 8_000_000 };
    expect(paymentView(deposit)).toEqual({ owing: true, headline: "Còn nợ 8.000.000 đ", detail: "HĐ #11: đã thu 5.000.000 đ / 13.000.000 đ" });
    expect(paymentView({ ...deposit, paid: 13_000_000, due: 0 })).toEqual({ owing: false, headline: "Đã thu đủ", detail: "HĐ #11: 13.000.000 đ" });
  });

  it("đếm ngày theo lịch Việt Nam, không theo giờ UTC", () => {
    // 2026-12-02 23:30 giờ VN (= 16:30 UTC) vẫn là hôm nay.
    expect(daysFromToday("2026-12-02T16:30:00Z", now)).toBe(0);
    // 2026-12-03 00:30 giờ VN (= 17:30 UTC ngày 02) là ngày mai.
    expect(daysFromToday("2026-12-02T17:30:00Z", now)).toBe(1);
    expect(daysFromToday("2026-11-30T03:00:00Z", now)).toBe(-2);
  });

  it("hạn dùng: không hạn, đã hết, hôm nay, sắp hết, còn xa", () => {
    expect(expiryView(null, now)).toEqual({ text: "Không giới hạn", date: null, tone: "muted" });
    expect(expiryView("2026-11-30T16:59:59Z", now)).toEqual({ text: "Đã hết hạn", date: "30/11/2026", tone: "destructive" });
    expect(expiryView("2026-12-02T16:59:59Z", now)).toEqual({ text: "Hết hạn hôm nay", date: "02/12/2026", tone: "warning" });
    expect(expiryView("2026-12-14T16:59:59Z", now)).toEqual({ text: "Còn 12 ngày", date: "14/12/2026", tone: "warning" });
    expect(expiryView("2027-03-31T16:59:59Z", now)).toEqual({ text: "Đến 31/03/2027", date: null, tone: "muted" });
  });

  it("lần dùng gần nhất", () => {
    expect(lastUsedText(null, now)).toBe("Chưa dùng buổi nào");
    expect(lastUsedText("2026-12-02T01:00:00Z", now)).toBe("Hôm nay");
    expect(lastUsedText("2026-12-01T05:00:00Z", now)).toBe("Hôm qua");
    expect(lastUsedText("2026-11-20T05:00:00Z", now)).toBe("12 ngày trước");
  });

  it("tên tình trạng", () => {
    expect(packageStateLabel("usable")).toBe("Đang dùng");
    expect(packageStateLabel("ended")).toBe("Đã hủy / chuyển");
    expect(packageStateLabel("weird")).toBe("weird");
  });

  it("gia hạn gói: nhập số buổi thêm / bớt, xem trước tổng và còn lại", () => {
    // Gói 20 buổi đã dùng 5 → còn 15.
    const pkg = { totalSessions: 20, usedSessions: 5 };
    expect(sessionAdjustView(pkg, "")).toEqual({ delta: 0, total: 20, remaining: 15, maxRemove: 15, preview: "Giữ nguyên: còn 15 / tổng 20 buổi.", error: null });
    expect(sessionAdjustView(pkg, "+15")).toMatchObject({ delta: 15, total: 35, remaining: 30, preview: "Sau khi lưu: còn 30 / tổng 35 buổi (thêm 15).", error: null });
    expect(sessionAdjustView(pkg, "15")).toMatchObject({ total: 35, remaining: 30 });
    expect(sessionAdjustView(pkg, "−2")).toMatchObject({ delta: -2, total: 18, remaining: 13, preview: "Sau khi lưu: còn 13 / tổng 18 buổi (bớt 2).", error: null });
    expect(sessionAdjustView(pkg, "-15")).toMatchObject({ total: 5, remaining: 0, error: null });
    expect(sessionAdjustView(pkg, "0")).toMatchObject({ delta: 0, total: 20, error: null });
    expect(sessionAdjustView(pkg, "-")).toMatchObject({ delta: 0, error: null });
  });

  it("gia hạn gói: chặn bớt quá số còn lại và số không hợp lệ (giữ nguyên tổng)", () => {
    const pkg = { totalSessions: 20, usedSessions: 5 };
    expect(sessionAdjustView(pkg, "-16")).toMatchObject({ total: 20, error: "Chỉ bớt được tối đa 15 buổi (số buổi còn lại)." });
    expect(sessionAdjustView({ totalSessions: 10, usedSessions: 10 }, "-1").error).toBe("Gói đã dùng hết buổi, không bớt được nữa.");
    expect(sessionAdjustView(pkg, "1.5").error).toBe("Nhập số nguyên: 5 là thêm 5 buổi, -2 là bớt 2 buổi.");
    expect(sessionAdjustView(pkg, "abc").error).not.toBeNull();
    expect(sessionAdjustView(pkg, "1000")).toMatchObject({ total: 20, error: "Mỗi lần thêm tối đa 999 buổi." });
  });
});
