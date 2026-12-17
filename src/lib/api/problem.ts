/**
 * Lỗi từ BE theo chuẩn ProblemDetails, kèm `code` ổn định (xem DECISIONS.md, M1 bước 4).
 * OpenAPI không mô tả trường `code`/`errors` mở rộng, nên đọc an toàn từ `unknown`.
 */
export type ApiProblem = {
  status: number;
  code: string;
  title?: string;
  /** Lỗi theo từng trường (camelCase), chỉ có khi code = "validation_failed". */
  fieldErrors: Record<string, string>;
  /** Lỗi trong file nhập (sheet/dòng/cột), chỉ có khi code = "invalid_file". */
  fileErrors: FileError[];
};

export type FileError = { location: string; row: number | null; column: string | null; message: string };

const messages: Record<string, string> = {
  invalid_credentials: "Email hoặc mật khẩu không đúng.",
  unauthenticated: "Phiên đăng nhập đã hết, vui lòng đăng nhập lại.",
  forbidden: "Bạn không có quyền thực hiện thao tác này.",
  no_active_tenant: "Tài khoản chưa thuộc doanh nghiệp nào đang hoạt động.",
  not_found: "Không tìm thấy dữ liệu.",
  validation_failed: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra các ô được đánh dấu.",
  rate_limited: "Bạn thử quá nhiều lần, vui lòng đợi một phút rồi thử lại.",
  network_error: "Không kết nối được máy chủ. Kiểm tra mạng hoặc thử lại sau.",
  internal_error: "Có lỗi xảy ra, vui lòng thử lại.",
  // Máy chủ chặn file vượt giới hạn trước khi đọc (không có nội dung lỗi kèm theo).
  http_413: "File quá lớn so với giới hạn cho phép.",
  // CRM (chi nhánh, danh mục bán, nhân viên)
  duplicate_code: "Mã này đã được dùng.",
  default_branch: "Hãy đặt chi nhánh khác làm mặc định trước.",
  branch_inactive: "Chi nhánh đang ngừng hoạt động.",
  duplicate_closure: "Ngày này đã có trong danh sách nghỉ.",
  user_already_linked: "Tài khoản này đã gắn với nhân viên khác.",
  code_kind_mismatch: "Mã này đang dùng cho loại mục khác trong Kho kiến thức.",
  // Lịch hẹn
  slot_unavailable: "Khung giờ này đã kín hoặc ngoài giờ làm việc.",
  too_soon: "Cần đặt trước ít nhất theo cài đặt (mặc định 60 phút).",
  too_far: "Chỉ đặt trước tối đa số ngày đã cài đặt.",
  appointment_state: "Trạng thái lịch không cho phép thao tác này.",
  cancel_too_late: "Đã quá hạn đổi/hủy theo chính sách.",
  // Bán hàng (hóa đơn, gói liệu trình, thẻ trả trước, voucher, ca thu ngân)
  invoice_state: "Hóa đơn ở trạng thái không cho phép thao tác này.",
  overpayment: "Số tiền vượt phần còn phải thu.",
  wallet_insufficient: "Số dư thẻ trả trước không đủ.",
  voucher_invalid: "Mã giảm giá không hợp lệ hoặc hết hạn.",
  voucher_min_total: "Chưa đạt giá trị tối thiểu của mã giảm giá.",
  package_unavailable: "Gói không thuộc khách này hoặc không còn hiệu lực.",
  package_exhausted: "Gói đã hết buổi.",
  package_used: "Gói đã dùng, không hủy hóa đơn được — hãy hoàn tiền một phần.",
  package_state: "Trạng thái gói không cho phép thao tác này.",
  no_bank_account: "Chưa cài tài khoản ngân hàng nhận chuyển khoản.",
  shift_open: "Chi nhánh đang có ca chưa chốt.",
  shift_closed: "Ca đã chốt.",
  // Kho hàng
  purchase_state: "Phiếu nhập đã nhận hoặc đã hủy.",
  // Zalo cá nhân (zalo_personal_limit dùng title của BE vì có kèm số nick tối đa)
  zalo_personal_not_configured: "Hệ thống chưa cấu hình kết nối Zalo cá nhân. Liên hệ quản trị viên.",
  zalo_personal_unavailable: "Máy chủ kết nối Zalo cá nhân chưa sẵn sàng. Vui lòng thử lại sau ít phút.",
  zalo_personal_needs_qr: "Phiên đăng nhập của nick đã hết hạn. Bấm \"Quét lại mã QR\" để kết nối lại.",
  zalo_personal_no_nick: "Chưa kết nối nick Zalo cá nhân nào. Kết nối nick ở trang Zalo cá nhân trước.",
  zalo_personal_no_running_nick: "Không có nick nào đang chạy để nhận số (nick phải đang kết nối và không bị tạm dừng). Chọn \"Giao cho một nick\" hoặc kết nối lại nick.",
  // Kho proxy (super admin). proxy_in_use dùng title của BE: câu khác nhau khi ngừng dùng và khi gán cho nick.
  proxy_duplicate: "Proxy này đã có trong kho.",
  proxy_unusable: "Proxy đang lỗi hoặc đã ngừng dùng, chọn proxy khác.",
  proxy_cooling: "Proxy vừa thả khỏi một nick, đang nghỉ 7 ngày.",
  // Tin nhắn mẫu (quick_reply_limit dùng title của BE vì có kèm số mẫu tối đa)
  quick_reply_duplicate: "Phím tắt này đã có, chọn phím tắt khác.",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function toProblem(error: unknown, status: number): ApiProblem {
  const body = isRecord(error) ? error : {};
  const fieldErrors: Record<string, string> = {};

  if (isRecord(body.errors)) {
    for (const [field, value] of Object.entries(body.errors)) {
      if (Array.isArray(value) && typeof value[0] === "string") {
        fieldErrors[field] = value[0];
      }
    }
  }

  const fileErrors: FileError[] = Array.isArray(body.fileErrors)
    ? body.fileErrors.filter(isRecord).map((e) => ({
        location: typeof e.location === "string" ? e.location : "",
        row: typeof e.row === "number" ? e.row : null,
        column: typeof e.column === "string" ? e.column : null,
        message: typeof e.message === "string" ? e.message : "",
      }))
    : [];

  const code = typeof body.code === "string" ? body.code : status >= 500 ? "internal_error" : `http_${status}`;
  return {
    status,
    code,
    title: typeof body.title === "string" ? body.title : undefined,
    fieldErrors,
    fileErrors,
  };
}

export function networkProblem(): ApiProblem {
  return { status: 0, code: "network_error", fieldErrors: {}, fileErrors: [] };
}

/**
 * Câu thông báo cho người dùng: ưu tiên câu dịch sẵn theo code, sau đó tới title của BE.
 * Các code nghiệp vụ (conflict, invalid_input, document_exists, invalid_file, ai_unavailable) dùng title của BE vì cụ thể hơn.
 */
export function problemMessage(problem: ApiProblem): string {
  return messages[problem.code] ?? problem.title ?? messages.internal_error;
}
