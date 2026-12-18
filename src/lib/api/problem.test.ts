import { describe, expect, it } from "vitest";
import { problemMessage, toProblem } from "./problem";

describe("toProblem", () => {
  it("reads code, title and first error per field", () => {
    const problem = toProblem(
      {
        title: "Dữ liệu không hợp lệ.",
        code: "validation_failed",
        errors: { name: ["Không được để trống.", "Quá dài."], privacyUrl: ["Phải là https."] },
      },
      400,
    );

    expect(problem).toMatchObject({
      status: 400,
      code: "validation_failed",
      title: "Dữ liệu không hợp lệ.",
      fieldErrors: { name: "Không được để trống.", privacyUrl: "Phải là https." },
    });
  });

  it("falls back to internal_error for 5xx without body", () => {
    expect(toProblem(undefined, 502).code).toBe("internal_error");
  });

  it("ignores malformed errors", () => {
    expect(toProblem({ errors: { name: "not-an-array" } }, 400).fieldErrors).toEqual({});
  });
});

describe("problemMessage", () => {
  it("uses translated message for known codes", () => {
    expect(problemMessage(toProblem({ code: "rate_limited" }, 429))).toContain("đợi một phút");
  });

  it("uses BE title for unknown codes", () => {
    expect(problemMessage(toProblem({ code: "new_code", title: "Câu từ BE" }, 409))).toBe("Câu từ BE");
  });

  it("translates CRM codes", () => {
    expect(problemMessage(toProblem({ code: "duplicate_code", title: "Duplicate" }, 409))).toBe("Mã này đã được dùng.");
    expect(problemMessage(toProblem({ code: "default_branch" }, 409))).toBe("Hãy đặt chi nhánh khác làm mặc định trước.");
    expect(problemMessage(toProblem({ code: "branch_inactive" }, 409))).toBe("Chi nhánh đang ngừng hoạt động.");
    expect(problemMessage(toProblem({ code: "duplicate_closure" }, 409))).toBe("Ngày này đã có trong danh sách nghỉ.");
    expect(problemMessage(toProblem({ code: "user_already_linked" }, 409))).toBe("Tài khoản này đã gắn với nhân viên khác.");
    expect(problemMessage(toProblem({ code: "code_kind_mismatch" }, 400))).toBe("Mã này đang dùng cho loại mục khác trong Kho kiến thức.");
  });

  it("translates appointment codes", () => {
    expect(problemMessage(toProblem({ code: "slot_unavailable", title: "Slot" }, 409))).toBe("Khung giờ này đã kín hoặc ngoài giờ làm việc.");
    expect(problemMessage(toProblem({ code: "too_soon" }, 409))).toBe("Cần đặt trước ít nhất theo cài đặt (mặc định 60 phút).");
    expect(problemMessage(toProblem({ code: "too_far" }, 409))).toBe("Chỉ đặt trước tối đa số ngày đã cài đặt.");
    expect(problemMessage(toProblem({ code: "appointment_state" }, 409))).toBe("Trạng thái lịch không cho phép thao tác này.");
    expect(problemMessage(toProblem({ code: "cancel_too_late" }, 409))).toBe("Đã quá hạn đổi/hủy theo chính sách.");
  });

  it("translates sales codes", () => {
    expect(problemMessage(toProblem({ code: "invoice_state", title: "State" }, 409))).toBe("Hóa đơn ở trạng thái không cho phép thao tác này.");
    expect(problemMessage(toProblem({ code: "overpayment" }, 409))).toBe("Số tiền vượt phần còn phải thu.");
    expect(problemMessage(toProblem({ code: "wallet_insufficient" }, 409))).toBe("Số dư thẻ trả trước không đủ.");
    expect(problemMessage(toProblem({ code: "voucher_invalid" }, 409))).toBe("Mã giảm giá không hợp lệ hoặc hết hạn.");
    expect(problemMessage(toProblem({ code: "voucher_min_total" }, 409))).toBe("Chưa đạt giá trị tối thiểu của mã giảm giá.");
    expect(problemMessage(toProblem({ code: "package_unavailable" }, 409))).toBe("Gói không thuộc khách này hoặc không còn hiệu lực.");
    expect(problemMessage(toProblem({ code: "package_exhausted" }, 409))).toBe("Gói đã hết buổi.");
    expect(problemMessage(toProblem({ code: "package_used" }, 409))).toBe("Gói đã dùng, không hủy hóa đơn được — hãy hoàn tiền một phần.");
    expect(problemMessage(toProblem({ code: "package_state" }, 409))).toBe("Trạng thái gói không cho phép thao tác này.");
    expect(problemMessage(toProblem({ code: "no_bank_account" }, 404))).toBe("Chưa cài tài khoản ngân hàng nhận chuyển khoản.");
    expect(problemMessage(toProblem({ code: "shift_open" }, 409))).toBe("Chi nhánh đang có ca chưa chốt.");
    expect(problemMessage(toProblem({ code: "shift_closed" }, 409))).toBe("Ca đã chốt.");
  });

  it("translates inventory codes", () => {
    expect(problemMessage(toProblem({ code: "purchase_state" }, 409))).toBe("Phiếu nhập đã nhận hoặc đã hủy.");
  });

  it("translates personal Zalo codes, keeping the BE title for the account limit", () => {
    expect(problemMessage(toProblem({ code: "zalo_personal_not_configured" }, 409))).toContain("chưa cấu hình kết nối Zalo cá nhân");
    expect(problemMessage(toProblem({ code: "zalo_personal_unavailable" }, 503))).toContain("chưa sẵn sàng");
    expect(problemMessage(toProblem({ code: "zalo_personal_needs_qr" }, 409))).toContain("Quét lại mã QR");
    const limit = toProblem({ code: "zalo_personal_limit", title: "Đã đạt số nick Zalo cá nhân tối đa (3)." }, 409);
    expect(problemMessage(limit)).toBe("Đã đạt số nick Zalo cá nhân tối đa (3).");
    expect(problemMessage(toProblem({ code: "zalo_personal_no_nick" }, 409))).toContain("Chưa kết nối nick Zalo cá nhân");
    expect(problemMessage(toProblem({ code: "zalo_personal_no_running_nick" }, 409))).toContain("Không có nick nào đang chạy");
  });

  it("translates proxy and quick reply codes, keeping BE titles where they carry detail", () => {
    expect(problemMessage(toProblem({ code: "proxy_duplicate" }, 409))).toBe("Proxy này đã có trong kho.");
    expect(problemMessage(toProblem({ code: "proxy_unusable" }, 409))).toContain("chọn proxy khác");
    expect(problemMessage(toProblem({ code: "proxy_cooling", title: "x" }, 409))).toBe("Proxy vừa thả khỏi một nick, đang nghỉ 7 ngày.");
    const inUse = toProblem({ code: "proxy_in_use", title: "Proxy đang gán cho nick khác." }, 409);
    expect(problemMessage(inUse)).toBe("Proxy đang gán cho nick khác.");
    expect(problemMessage(toProblem({ code: "quick_reply_duplicate" }, 409))).toContain("Phím tắt này đã có");
    const max = toProblem({ code: "quick_reply_limit", title: "Tối đa 200 tin nhắn mẫu." }, 409);
    expect(problemMessage(max)).toBe("Tối đa 200 tin nhắn mẫu.");
  });
});

describe("fileErrors", () => {
  it("reads located file errors", () => {
    const problem = toProblem(
      {
        code: "invalid_file",
        title: "File có 1 lỗi",
        fileErrors: [{ location: "Dịch vụ", row: 5, column: "Giá (VNĐ)", message: "Giá phải là số" }, "rác"],
      },
      400,
    );

    expect(problem.fileErrors).toEqual([{ location: "Dịch vụ", row: 5, column: "Giá (VNĐ)", message: "Giá phải là số" }]);
    expect(problemMessage(problem)).toBe("File có 1 lỗi");
  });
});
