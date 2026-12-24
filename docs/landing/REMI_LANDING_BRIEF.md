# Remi — Brief cho người thiết kế landing page

> Đọc từ code ngày **23/12/2026**: repo trang quản trị `zalo-ai-portal` (nhánh `dev`) và repo máy chủ `zalo-ai-assistant`.
> Chỉ ghi những gì có trong code hoặc tài liệu của dự án. **CHƯA RÕ** = code không trả lời được, cần chủ sản phẩm xác nhận (xem mục 10).
> Mọi tên người, số liệu, số tiền trong ảnh là **dữ liệu mẫu** ("Spa Thảo Mộc An Nhiên", sinh bằng script `seed-demo`), không phải khách thật.
> **Không dùng các con số trong ảnh làm số liệu thật trên landing.**

**Tóm tắt một câu:** Remi là phần mềm quản lý (CRM) cho tiệm dịch vụ có lịch hẹn, kèm trợ lý AI tự trả lời khách trên Zalo.
- Kênh Zalo: Zalo OA và nick Zalo cá nhân.
- AI làm: trả lời đúng bảng giá, tự chốt lịch, nhắc lịch, chăm sóc khách cũ.
- Câu khó thì AI chuyển cho nhân viên.

---

## 1. Tổng quan sản phẩm

### Tên, đối tượng, câu chữ có sẵn

- **Tên:** Remi. Logo trong app là chữ "remi" cạnh một ô vuông màu xanh chanh có chữ "r".
- **Đối tượng:** doanh nghiệp dịch vụ có lịch hẹn: spa, dưỡng sinh, nha khoa, phòng khám thẩm mỹ, salon, gym/yoga, trung tâm trị liệu.
  - Danh sách này lấy từ tài liệu `docs/CRM-FEATURES.md`.
  - Ngành chọn được trong code: spa, nha khoa, bất động sản, sửa nhà, bán lẻ, giáo dục.
  - Chỉ **spa** có bộ mẫu AI riêng (từ cấm, dấu hiệu khẩn cấp, an toàn sức khỏe). Các ngành khác dùng mẫu chung.
- **Hai vai trò người dùng:** Chủ doanh nghiệp và Nhân viên. Ngoài ra có tài khoản quản trị hệ thống của đội Remi.

**Câu chữ đang có trên trang đăng nhập** (`src/app/login/page.tsx`), dùng được làm giọng văn tham khảo:
- Tiêu đề: "Giữ khách như **người quen.**" ("người quen." tô nền xanh chanh)
- "Trả lời khách trên Zalo": Đúng bảng giá, dịch vụ của tiệm. Câu khó thì chuyển nhân viên.
- "Giữ lịch, nhắc lịch": Kiểm tra chỗ trống, nhắc khách trước giờ hẹn, hỏi thăm sau buổi làm.
  - Lưu ý: phần "hỏi thăm sau buổi làm" theo hóa đơn thuộc giai đoạn C7, **chưa làm** (xem mục 2).
- "Thu ngân và gói liệu trình": Hóa đơn, mã QR chuyển khoản, gói trừ buổi, kho, hoa hồng.
  - Lưu ý: tính năng hoa hồng hiện **đang tắt**.
- "Số liệu mỗi ngày": Doanh thu, khách quay lại, và trợ lý mang về bao nhiêu.
- Ví dụ minh họa trên trang: khách hỏi "Gói cổ vai gáy 60 phút giá bao nhiêu em?", chú thích "Trợ lý trả lời theo bảng giá tiệm đã nạp."

### Nhận diện trong app

Theo `src/app/globals.css` và `design.md`:
- **Font:** Be Vietnam Pro cho chữ thường, Bricolage Grotesque cho tiêu đề.
- **Màu:**
  - nền trắng sứ: `--background: oklch(0.998 0.0015 250)`
  - màu chính gần đen: `--primary: oklch(0.2 0.016 262)`
  - điểm nhấn xanh chanh: `--lime: oklch(0.915 0.195 122)`
- **Kiểu giao diện:** người dùng tự chọn ở trang Tài khoản giữa "Kính" (nền gradient pastel, thẻ trong mờ; mặc định, như trong ảnh) và "Cổ điển".
- **Trên điện thoại:** có giao diện riêng với thanh tab dưới (Tổng quan, Lịch hẹn, Hộp thư, Khách hàng, Thêm).

### Stack và các phần của hệ thống

| Phần | Công nghệ | Vai trò |
| --- | --- | --- |
| Trang quản trị (`zalo-ai-portal`) | Next.js 16.3.7 (App Router), TypeScript, Tailwind 4, shadcn/ui | Giao diện web cho chủ và nhân viên. Chỉ gọi máy chủ qua `/api/*`. |
| API (`ZaloAi.Api`) | .NET 10 Minimal API | Đăng nhập, dữ liệu, webhook Zalo |
| Worker (`ZaloAi.Worker`) | .NET 10 + Hangfire | Việc chạy nền: AI trả lời, nhắc lịch, chăm sóc, làm mới token Zalo, báo cáo |
| Cầu nối Zalo cá nhân (`connectors/zalo-personal`) | Node 24 + thư viện **không chính thức** `zca-js` | Giữ phiên đăng nhập nick Zalo cá nhân, gửi/nhận tin |
| Cơ sở dữ liệu | PostgreSQL 16 + pgvector; Redis 7 | Dữ liệu, tìm kiếm theo nghĩa cho kho kiến thức, cập nhật trực tiếp (realtime) |
| AI | Groq và Google Gemini | Xem mục 4 |
| Thông báo cho chủ tiệm | Telegram | Báo khách cần người, báo cáo tuần, danh sách cần gọi |
| Theo dõi lỗi | Sentry (vùng EU) | |
| Triển khai | Docker Compose trên 1 máy chủ ảo (VPS), Caddy | |

### Tên miền / môi trường

Lấy từ `deploy/env.example` và `Caddyfile` của repo máy chủ.

- `portal.haulp.io.vn`: trang quản trị, kèm `/api/*`.
- `api.haulp.io.vn`: chỉ để Zalo gọi về (webhook, đăng nhập OA).
- Máy chạy thử trên máy dev: trang quản trị cổng 3000, API cổng 4000.

**CHƯA RÕ:**
- Tên miền chính thức của Remi. Tài liệu ghi đổi sang tên miền Remi sau này thì phải đăng ký lại với Zalo.
- Dữ liệu mẫu có dùng link `https://remi.vn/chinh-sach-bao-mat`, nhưng đó chỉ là dữ liệu giả trong `DemoSeeder.cs`.

**Trạng thái chạy thật:** máy chủ production **chưa thuê** (theo `docs/PROGRESS.md`). Gói Docker đã sẵn sàng.

**Không có trang đăng ký tự phục vụ.**
- Doanh nghiệp do quản trị viên Remi tạo, kèm mật khẩu tạm dùng một lần.
- Trang công khai duy nhất là `/login`.

---

## 2. Danh sách tính năng (theo menu)

Nguồn: `src/components/shell/nav-config.ts`. Mô tả trong ngoặc kép là chữ thật của menu trong app.
Chủ doanh nghiệp tự đổi được tên các mục menu.

**Trạng thái:**
- **Xong** = có cả giao diện lẫn máy chủ, đã qua test.
- **Đang làm** = code chưa xong hoặc chưa chạy thử thật.
- Không tìm thấy màn hình nào "mới có UI" mà thiếu máy chủ.

| Nhóm | Tên menu | Route | Làm gì | Trạng thái |
| --- | --- | --- | --- | --- |
| — | Tổng quan | `/` | "Việc hôm nay, doanh thu, kết quả của trợ lý AI." Thẻ việc cần xử lý ngay, số liệu hôm nay, lịch sắp tới, thẻ hiệu quả trợ lý AI. | Xong |
| — | Báo cáo | `/reports` | "Doanh thu, khách, lấp đầy lịch, hiệu quả trợ lý AI, công nợ." Có ô hỏi số liệu bằng tiếng Việt (ví dụ "doanh thu tháng này theo nhân viên?"). | Xong |
| Vận hành | Lịch hẹn | `/appointments` | "Lịch của từng nhân viên, đặt lịch, check-in." Xem theo ngày / tuần / danh sách, có tab hàng chờ. | Xong |
| Vận hành | Hộp thư | `/inbox` | "Tin nhắn Zalo của khách, tiếp quản khi cần người." Gom tin Zalo OA + Zalo cá nhân, cập nhật trực tiếp. | Xong |
| Vận hành | Bán hàng | `/sales` | "Hóa đơn, thu tiền, ca thu ngân, voucher." | Xong |
| Khách hàng | Khách hàng | `/customers`, `/customers/[id]`, `/customers/import` | "Hồ sơ khách, mức tiềm năng, gói đang dùng." Nhập danh sách, xuất Excel. | Xong |
| Khách hàng | Gói liệu trình | `/packages` | "Khách đang có gói: còn mấy buổi, hạn dùng, lần đến gần nhất." | Xong |
| Khách hàng | Cần chăm sóc | `/care` | "Khách nên liên hệ: bot đã nhắn hoặc cần người." | Xong |
| Kênh Zalo | Zalo OA | `/channels` | "Kết nối Zalo Official Account để bot trả lời khách nhắn vào OA 24/7." | Xong |
| Kênh Zalo | Zalo cá nhân | `/zalo-personal`, `/zalo-personal/[id]` | "Nick nào đang chạy, đang chăm sóc bao nhiêu người; dán SĐT để bot chia cho các nick tự nhắn." Tab: Văn phòng, Thêm số, Đang chăm sóc, Báo cáo. | **Xong phần chính**, nhưng chưa chạy thử với nick thật + proxy. Tab **"Văn phòng"** (cảnh văn phòng 3D) **đang làm**, chưa commit. |
| Trợ lý AI | Chat thử | `/chat-test`, `/phone-test` | "Đóng vai khách để thử câu trả lời của bot." Mỗi tin gọi AI thật và hiện chi phí. `/phone-test` là bản trong khung điện thoại. | Xong |
| Trợ lý AI | Kho kiến thức | `/knowledge`, `/knowledge/imports/[importId]` | "Dữ liệu bot dùng để trả lời: dịch vụ, giá, câu hỏi." | Xong |
| Trợ lý AI | Thiết lập trợ lý | `/assistant`, `/assistant/handoff`, `/assistant/care` | "Giọng văn, chuyển nhân viên, chăm sóc chủ động." Ba trang con: Giọng văn & xưng hô · Chuyển nhân viên · Chăm sóc chủ động. | Xong |
| Quản lý | Danh mục | `/catalog` | "Dịch vụ, gói liệu trình, sản phẩm và giá bán." Tự đồng bộ hai chiều với Kho kiến thức. | Xong |
| Quản lý | Kho hàng | `/inventory` | "Tồn kho, nhập hàng, kiểm kê, vật tư." Có chuyển kho giữa chi nhánh và định mức vật tư theo dịch vụ. | Xong |
| Quản lý | Nhân viên | `/staff`, `/staff/performance` | "Hồ sơ nhân viên, dịch vụ làm được, ca làm." + Hiệu suất. | Xong |
| Quản lý | ↳ Hoa hồng, Chấm công | `/staff/commissions`, `/staff/attendance` | Code đã có nhưng **tắt mặc định** (cấu hình `Features:Commissions` / `Features:Attendance`). | Xong nhưng đang tắt |
| — | Cài đặt | `/settings` + 6 trang con | "Doanh nghiệp, chi nhánh, tài khoản, thanh toán, thông báo." | Xong |
| — | Tài khoản | `/account` | Chọn kiểu giao diện, đổi mật khẩu. | Xong |

Sáu trang con của Cài đặt:
- `/settings/branches` Chi nhánh & giờ mở cửa
- `/settings/team` Tài khoản & phân quyền (chỉ chủ)
- `/settings/booking` Lịch hẹn & bán hàng
- `/settings/payments` Thanh toán VietQR
- `/settings/notifications` Telegram
- `/settings/quick-replies` Tin nhắn mẫu

**Màn hình nội bộ của đội Remi** (không đưa lên landing):
- `/admin` Doanh nghiệp thuê: gói, hạn thuê, hạn mức, chi phí AI.
- `/admin/proxies` Proxy Zalo cá nhân.
- `/hangfire` Hàng đợi job.

**Chưa làm** (chỉ có trong kế hoạch, không có trong code):

| Giai đoạn | Nội dung |
| --- | --- |
| C7 | Chăm sóc sau buổi theo hóa đơn, khảo sát hài lòng, báo gói sắp hết, kéo khách lâu không về, sinh nhật, giới thiệu bạn |
| C8 | Ứng dụng cài trên điện thoại (PWA) + thông báo đẩy, trang đặt lịch online cho khách, hạng thành viên, ảnh trước/sau, phiếu cam kết ký điện tử |
| Kênh khác | Zalo ZNS, Messenger, chat trên website |
| Bên thứ ba | Hóa đơn điện tử, đọc số dư ngân hàng, Zalo Mini App (chờ đối tác) |

---

## 3. Zalo

### 3a. Zalo OA (kênh chính thức)

**Kết nối:**
- Kết nối chính thức qua Zalo (OAuth): chủ tiệm đăng nhập bằng tài khoản quản trị OA. Remi **không bao giờ hỏi mật khẩu Zalo**.
- Chỉ chủ doanh nghiệp được kết nối hoặc ngắt.
- Một doanh nghiệp kết nối được **nhiều OA**; code không đặt số tối đa.
- Một OA đã gắn với doanh nghiệp khác thì bị từ chối.
- OA phải có **gói trả phí của Zalo có tính năng gửi tin** thì bot mới trả lời được. App báo lỗi khi OA chưa có gói hoặc chưa xác thực.
- Tài liệu dự án ghi giá gói OA của Zalo là Tiêu chuẩn 1.000.000đ/năm, Tăng trưởng 2.500.000đ/năm, Toàn diện 6.000.000đ/năm.
  - Đây là giá của Zalo, doanh nghiệp trả cho Zalo, không phải giá Remi.
  - Giá này lấy từ ghi chú trong tài liệu, có thể đã đổi.

**Nhận tin:**
- Tin chữ của khách.
- Khách gửi ảnh, video, file, âm thanh, vị trí: ghi nhận, trả câu giữ chân cố định rồi chuyển nhân viên.
- Sticker: AI đọc được.
- Nhân viên trả lời ngay trong ứng dụng Zalo OA thì bot **tự dừng** ở cuộc trò chuyện đó.

**Gửi tin:**
- Chỉ tin tư vấn dạng chữ, tự cắt mỗi phần 2.000 ký tự.
- Tối đa 120 tin/phút mỗi OA.
- Không gửi ảnh, không gửi tin theo mẫu.

**Quy định thời gian của Zalo:**
- Bot chỉ chủ động nhắn khách trong **7 ngày** kể từ tin cuối của khách; quá hạn thì chuyển nhân viên.
- Tin tư vấn trong 48 giờ sau tin cuối của khách là miễn phí (app chỉ hiển thị thông tin này).

**Không có trong code:**
- **ZNS** (tin thông báo theo mẫu): kế hoạch giai đoạn 2.
- Danh sách người theo dõi (follower), gửi tin hàng loạt (broadcast). Sự kiện quan tâm/bỏ quan tâm bị bỏ qua.

### 3b. Zalo cá nhân (nick Zalo thường)

Kết nối này qua thư viện **không chính thức** (`zca-js`), không phải API của Zalo.
- App có ô xác nhận rủi ro trước khi kết nối.
- Mọi hạn mức dưới đây được app ghi rõ là **"Khuyến cáo của Remi, không phải con số Zalo công bố"**.

**Cách kết nối:**
- **Quét mã QR** bằng app Zalo trên điện thoại. Mã sống 6 phút.
- Không bao giờ hỏi mật khẩu. Chỉ chủ doanh nghiệp kết nối được.
- Mỗi nick chỉ thuộc một doanh nghiệp.

**Số nick tối đa:**
- Mặc định **2 nick mỗi doanh nghiệp**. App hiện "Gói hiện tại: tối đa 2 nick".
- Đây là một cài đặt chung của hệ thống (chỉnh được từ 1 đến 20), **chưa gắn theo gói giá**.

**Hạn mức mỗi ngày, mỗi nick** (tính theo ngày giờ Việt Nam):

| Loại | Chế độ An toàn (mặc định) | Trần tối đa khi chủ tự chỉnh |
| --- | --- | --- |
| Lời mời kết bạn | 10 | 20 |
| Người mới được nhắn | 20 | 40 |
| Tổng số tin nhắn | 200 | 300 |
| Tìm số điện thoại trên Zalo | 30 (cố định) | 30 |
| Tin mỗi giờ / mỗi phút | 60 / 6 (cố định) | 60 / 6 |

Quy tắc kèm theo:
- Muốn chỉnh vượt chế độ An toàn, chủ phải xác nhận rủi ro; thao tác được ghi nhật ký.
- Nick mới có giai đoạn **làm nóng**: tuần đầu 3 lời mời kết bạn/ngày, tuần thứ hai 5/ngày.
- Bot trả lời vượt hạn mức giờ/ngày thì chuyển nhân viên.

**Giờ cho phép nhắn:**
- Nhắn **chủ động** (chăm sóc, chào số mới): mặc định 08:00–20:00. Chủ chỉnh được, nhưng chỉ trong khung 07:00–21:00.
- **Trả lời** khách nhắn đến: 24/7. Ban đêm (22:00–07:00) bot trả lời chậm hơn cho giống người.

**Cơ chế chống khóa nick:**

| Nhóm | Cơ chế |
| --- | --- |
| Danh tính | Mỗi nick một **proxy (IP) riêng**: proxy lỗi thì nick dừng, không chạy bằng IP khác. Proxy đã nhả phải chờ 7 ngày mới cấp cho nick khác. |
| | Mỗi nick một "trình duyệt" (userAgent) cố định. |
| Nhắn như người | Hiện "đang soạn tin" 3–12 giây, gom tin khách nhắn liên tiếp trong 8 giây rồi mới trả lời. |
| | Khoảng nghỉ ngẫu nhiên giữa các thao tác: lời mời kết bạn cách nhau ≥ 10 phút + ngẫu nhiên, lời chào cách nhau 3–8 phút. |
| | Hai tin chủ động cho cùng một người cách nhau ≥ 24 giờ. |
| Phanh tự động | Tính trên 7 ngày gần nhất: bị từ chối ≥ 30% thì **dừng chào số mới 72 giờ**; bị từ chối ≥ 15% hoặc tỉ lệ đồng ý < 20% thì **giảm tốc một nửa**. |
| Dọn dẹp | Lời mời kết bạn không được đồng ý thì tự rút sau 14 ngày. Một số đã dán thì 90 ngày sau mới dán lại được. |
| Phiên đăng nhập | Không giành lại phiên nếu nick đang mở ở máy khác. |

**Quy tắc liên hệ:**
- Dán số điện thoại phải chọn **nguồn** của số: khách cũ / người hỏi thăm / được giới thiệu. Tối đa 1.000 số mỗi lần.
- Tự bỏ qua: số đã từ chối, số đang chat, số đã liên hệ trong 90 ngày.
- Khách chặn hoặc từ chối thì không bao giờ nhắn lại. Khách nhắn "hủy"/"stop" thì ngừng.
- **Nhóm chat bị bỏ qua hoàn toàn.**
- Bạn bè nhắn trước thì để ở trạng thái "chờ phân loại": chỉ lưu tên và giờ, **không lưu nội dung, không cho AI đọc** cho tới khi chủ đánh dấu là khách.
- Chủ tự nhắn khách trên điện thoại thì bot nhường **30 phút** (chỉnh được).

**Quy trình chào số mới:** dán số → chia đều cho các nick → AI soạn lời chào → gửi lời mời kết bạn → theo dõi từng người.
Tab "Đang chăm sóc" cho biết ai đang ở bước nào. Số không có Zalo thì đưa vào danh sách "cần gọi điện".

---

## 4. Trợ lý AI

### Model và nhà cung cấp

Theo `appsettings.json`, thứ tự thử:
1. Groq `openai/gpt-oss-120b`
2. Google Gemini 3.5 Flash-Lite
3. Gemini 3.8 Flash

Chi tiết:
- Groq chỉ chạy khi có khóa API. File cấu hình production mặc định dùng Gemini.
  → **CHƯA RÕ** nhà cung cấp chính khi chạy thật.
- Tìm kiếm theo nghĩa trong kho kiến thức dùng Gemini `gemini-embedding-2`.
- Sticker được đọc bằng Gemini.
- Chi phí AI được ghi lại theo từng lượt và quy ra VND theo tỷ giá bán USD của Vietcombank mỗi ngày.
  - Tài liệu ước tính khoảng 0,0006 USD một lượt trả lời.
  - Ảnh Chat thử ghi "144 đ (0,0055 USD) · 2 lần gọi" cho một cuộc thử.

### Cách nạp kho kiến thức

**File mẫu chuẩn** (.xlsx hoặc .json, tối đa 5 MB):
- 6 sheet: Thông tin chung, Dịch vụ, Gói liệu trình, Câu hỏi thường gặp, Chính sách, Sản phẩm.
- Mỗi mục có **mã** (ví dụ `FAQ-…`, `TT-…`, `DV…`).
- Nhập lại file thì có bản xem trước so sánh từng trường: Thêm mới / Thay đổi / Có thể trùng (gộp hoặc giữ cả hai) / Không còn trong file.
- Lỗi báo theo sheet và dòng.
- Có sẵn câu lệnh để nhờ một AI bên ngoài điền giúp file mẫu.

**Tài liệu tham khảo tự do:**
- Định dạng PDF, Word, Excel, TXT, Markdown, tối đa 20 MB.
- Hệ thống tự cắt thành đoạn để AI tìm.

**Đồng bộ và kiểm duyệt:**
- Trang **Danh mục** (dịch vụ/gói/sản phẩm) tự đồng bộ với kho kiến thức.
- **Duyệt chuyên môn:** chủ đánh dấu mục đã duyệt. Nội dung y tế bị sửa thì tự chuyển về "cần duyệt lại"; đổi giá hoặc thời lượng thì không mất dấu duyệt.

**Chưa có:**
- Nạp từ đường link website.
- Form thêm từng câu hỏi lẻ: muốn thêm thì xuất Excel, sửa, rồi nhập lại.

Tab **"Thử tìm kiếm"** để xem bot sẽ tìm ra mục nào cho một câu hỏi.

### Prompt hệ thống (tóm tắt)

Nguồn: `PromptBuilder.cs`.

**Vai trò:**
- Trợ lý AI chăm sóc khách của doanh nghiệp trên Zalo.
- Tên bot và cách xưng hô do doanh nghiệp đặt (trong dữ liệu mẫu bot tên "An Nhiên").
- Có 4 kiểu giọng văn. Gọi khách là "mình" cho tới khi biết giới tính.

**Chỉ trả lời theo dữ liệu đã nạp:**
- Không có dữ liệu thì nói không có và chuyển người.
- **Không bịa giá**, trích số đúng nguyên văn, không hứa "100%".
- Nêu giá mà không chỉ ra được nguồn thì chuyển người.

**Không bao giờ:**
- Hỏi CCCD, số tài khoản, mã OTP.
- Bàn chính trị, tôn giáo.
- Với ngành sức khỏe: chẩn đoán hay kê đơn.

**An toàn:**
- Có dấu hiệu khẩn cấp thì chuyển gấp và khuyên gọi **115**.
- Mỗi ngành có danh sách từ cấm: viết lại một lần, vẫn vi phạm thì chuyển người.
- **Che thông tin cá nhân** (SĐT, email, CCCD, tên, địa chỉ) trước khi gửi cho AI, rồi điền lại sau.

**Đặt lịch:** AI chỉ *đề xuất*. **Hệ thống** tự kiểm tra chỗ trống rồi mới chốt; AI không tự đoán lịch trống.

**Minh bạch:** tin đầu tiên luôn nói đây là **trợ lý AI** và kèm link chính sách bảo mật của tiệm. Doanh nghiệp tắt được, có ghi nhật ký.

### Khi nào chuyển cho người thật

**Các trường hợp chuyển:**
- Khách đòi gặp người, khiếu nại, hỏi ngoài dữ liệu.
- AI không chắc chắn, khách bực bội.
- Có dấu hiệu khẩn cấp.
- Khách gửi ảnh, video, file.
- AI lỗi hoặc hết lượt: chờ khoảng 1 phút, thử lại một lần, vẫn lỗi thì chuyển.
- Hết hạn mức hội thoại của gói (chỉ với khách mới).
- Đặt lịch đặc biệt: từ 3 người, dịch vụ y tế, dịch vụ "liên hệ báo giá", trái chính sách.
- Kênh Zalo bị chặn hoặc nick cá nhân hết hạn mức.

**Báo cho nhân viên:**
- Nhóm Telegram nhận báo (chỉ loại sự kiện + link, không kèm nội dung tin).
- Hộp thư cập nhật trực tiếp, menu có số đếm, tiêu đề tab "(N) Hộp thư".
- **Nhắc lại sau 10 phút** (chỉnh 5–60 phút) cho tới khi có người trả lời.
- Chưa có thông báo đẩy trên trình duyệt.

Nhân viên bấm **"Tiếp quản"** hoặc gõ trả lời trong Hộp thư thì bot dừng ở cuộc đó; bấm "Trả lại cho bot" để bot làm tiếp.

### Ngoài giờ

- **Bot trả lời 24/7.**
- Giờ làm việc của nhân viên mặc định 08:00–21:00 mỗi ngày, chỉnh được.
- Khi bot phải chờ người, khách nhận câu giữ chân cố định, không nhắc tới "nhân viên":
  - Trong giờ: "Dạ {anh/chị} chờ em chút xíu nha, em kiểm tra lại rồi nhắn {anh/chị} ạ."
  - Ngoài giờ: "Dạ em ghi nhận rồi ạ. Em kiểm tra lại và nhắn {anh/chị} vào {giờ mở cửa tiếp theo} nha."

### Chăm sóc chủ động (đang chạy)

- **Cần chăm sóc:** cứ 15 phút, AI xem các cuộc trò chuyện im lặng từ 6 giờ trở lên. AI quyết định tự gửi, nhờ người, hoặc thôi, kèm tin nháp.
  - Mặc định bot tự gửi. Doanh nghiệp có thể chuyển sang chế độ chỉ gợi ý.
  - Tin khuyến mãi luôn chuyển cho người duyệt.
- **Nhắc lịch** trước 24 giờ và 2 giờ; khách trả lời "ok" là xác nhận.
- Có chỗ trống thì nhắn khách trong hàng chờ.
- Sau khi bot chốt lịch, nhân viên nhận một bản tóm tắt về khách do AI soạn.
- **Telegram:**
  - Báo cáo tuần sáng thứ Hai 08:00.
  - Danh sách cần gọi mỗi ngày.
  - Báo cáo từng đợt dán số Zalo cá nhân.

---

## 5. Lịch hẹn, khách hàng, bán hàng, gói liệu trình, nhân viên và phân quyền

### Lịch hẹn

- Xem theo **ngày / tuần / danh sách**. Lọc theo chi nhánh và nhân viên. Mỗi nhân viên một cột; có cả **giường/phòng**.
- **Đặt lịch:**
  - Lễ tân đặt tay. **Bot tự chốt, đổi, hủy qua chat.**
  - Chống trùng: nhân viên rảnh, giờ mở cửa, thời lượng dịch vụ, thời gian dọn giữa 2 khách.
  - **Lịch định kỳ:** đặt một chuỗi lịch cách nhau N ngày.
- **Theo dõi:**
  - Trạng thái thấy trong app: Đã đặt, Đã xác nhận, Đang làm, Hoàn thành, Không đến, Đã hủy.
  - Check-in khi khách đến. Thẻ lịch đánh dấu lịch nào do bot đặt.
  - **Hàng chờ:** khách muốn giờ đã kín; có chỗ trống thì bot báo.
- Nhắc lịch tự động: xem mục 4.

### Khách hàng

- **Mức tiềm năng:** Mới → Quan tâm → Nóng → Đã chốt → Không tiềm năng. Bot tự nâng mức, chủ đổi tay được.
- **Danh sách:**
  - Nguồn khách: Zalo OA, Zalo cá nhân, Dán SĐT, Nhân viên thêm.
  - Tìm theo tên hoặc số, lọc theo nhãn.
  - **Nhập danh sách** từ file, **xuất Excel**.
- **Hồ sơ khách:**
  - lịch tới, gói còn mấy buổi, thẻ trả trước, công nợ
  - lịch sử lịch hẹn (hoàn thành / không đến)
  - nhãn
  - cách bot gọi khách (anh/chị…)
  - công tắc "Bot được chủ động nhắn khách này"
- **Quyền dữ liệu:** chủ xuất hoặc xóa toàn bộ dữ liệu của một khách.

### Bán hàng

- **Hóa đơn:** bán dịch vụ, gói, sản phẩm.
- **Giảm giá:** vượt hạn mức thì cần quyền.
- **Thu tiền:**
  - Thanh toán nhiều cách, có **mã QR chuyển khoản VietQR**.
  - **Phiếu thu gửi cho khách qua Zalo.**
  - Hủy hóa đơn, hoàn tiền.
  - Công nợ / trả góp, đặt cọc.
- **Tiền trả trước:** thẻ trả trước, voucher.
- **Ca thu ngân:** mở ca, chốt ca.

### Gói liệu trình

- Bán gói trừ buổi. Mỗi lần khách làm thì tự trừ buổi.
- Theo dõi còn mấy buổi, hạn dùng, lần đến gần nhất.
- Gia hạn, thêm hoặc bớt buổi.
- Gói mua bằng đặt cọc hoặc trả góp vẫn dùng được ngay, app ghi phần còn nợ.

### Kho hàng

- Tồn kho theo chi nhánh.
- Nhập hàng, xuất hàng, kiểm kê, chuyển kho giữa chi nhánh.
- Định mức vật tư theo dịch vụ, cảnh báo sắp hết.

### Nhân viên và phân quyền

- **Nhân viên:** hồ sơ, dịch vụ làm được, ca làm, hiệu suất. Hoa hồng và chấm công đã có code nhưng **đang tắt**.
- **Nhiều chi nhánh** ngay từ đầu, mỗi chi nhánh có giờ mở cửa riêng.
- **Vai trò:**
  - **Chủ doanh nghiệp**: toàn quyền.
  - **Nhân viên**: chủ bật thêm từng quyền.
  - Chỉ chủ mới được: quản lý tài khoản, kết nối Zalo OA, kết nối nick Zalo cá nhân.
- **12 công tắc quyền:**
  - xem doanh thu toàn công ty
  - xem mọi chi nhánh
  - quản lý danh mục
  - quản lý nhân viên
  - quản lý chi nhánh
  - giảm giá vượt hạn mức
  - hủy hóa đơn
  - hoàn tiền
  - xuất dữ liệu
  - xóa khách
  - quản lý kho
  - xem báo cáo
- **Mặc định:** nhân viên chỉ xem doanh số của mình (theo tài liệu `CRM-FEATURES.md`).

---

## 6. Gói giá và dùng thử

Nguồn: `BillingOptions.cs`, `ConversationQuotaService.cs`, banner trong app.

**Gói trong code:** chỉ có **một gói, tên tạm "Dùng thử", giới hạn 100 hội thoại/tháng**.
- "Hội thoại" = một khách nhắn trong tháng (tính theo lịch tháng, giờ Việt Nam). Chat thử không tính.
- Quản trị viên Remi đặt được hạn mức riêng cho từng doanh nghiệp.

**Khi dùng gần hết / hết hạn mức:**
- Tới 80% thì hiện banner trong app và báo Telegram.
- Hết hạn mức thì khách **đã nhắn trong tháng** vẫn được bot trả lời; **khách mới** chuyển sang nhân viên.
- Banner đỏ ghi "Nhắn Zalo cho Remi để nâng gói".

**Hạn thuê:**
- Báo trước 7 ngày.
- Quá hạn 3 ngày thì tự khóa: bot dừng, không đăng nhập được.
- Gia hạn thì mở lại.

**CHƯA RÕ:**
- **Giá bán của Remi**: không có trong code. Code ghi giá sẽ chốt sau.
  - Tài liệu `CRM-FEATURES.md` có gợi ý 3 bậc **Cơ bản / Pro (AI) / Doanh nghiệp**, không kèm giá hay giới hạn.
- **Thời gian dùng thử**: không có trong code. Quản trị viên tự đặt ngày hết hạn cho từng doanh nghiệp.
- **Số nick Zalo cá nhân theo gói**: hiện là 2 nick cho mọi doanh nghiệp, chưa gắn với gói.

Giá gói OA của Zalo (doanh nghiệp trả cho Zalo, không phải giá Remi): xem mục 3a.

---

## 7. Bảo mật và dữ liệu

**Lưu ở đâu:**
- PostgreSQL 16 + Redis 7 trên một máy chủ đặt **tại Việt Nam** (theo kế hoạch triển khai). Máy chủ **chưa thuê**, nên **CHƯA RÕ** nhà cung cấp và vị trí cụ thể.
- Bản sao lưu được mã hóa, đẩy lên **Cloudflare R2 (ở nước ngoài)** 4 lần mỗi ngày.
- Theo dõi lỗi Sentry đặt ở **EU**; đã che SĐT/email trước khi gửi.

**Mã hóa:**
- Thuật toán: **AES-256-GCM** cho từng trường nhạy cảm.
- Các trường được mã hóa:
  - nội dung tin nhắn
  - số điện thoại khách
  - tóm tắt hội thoại
  - token Zalo OA
  - phiên đăng nhập nick cá nhân, mật khẩu proxy
  - ghi chú lịch hẹn và hóa đơn
  - số điện thoại nhân viên
  - số tài khoản ngân hàng
- Số điện thoại chỉ so khớp qua dấu vân tay một chiều (HMAC), không cần giải mã.
- Trang đăng nhập có ghi: "Dữ liệu khách được mã hóa, tách riêng từng doanh nghiệp".

**Tách dữ liệu:** mỗi truy vấn tự lọc theo doanh nghiệp, có test kiểm tra dữ liệu không lẫn giữa các doanh nghiệp.

**Gửi cho AI:**
- Che SĐT, email, CCCD, tên, địa chỉ trước khi gửi.
- Nhà cung cấp AI là Groq (máy chủ ở Mỹ) và Google.
- Thỏa thuận "không lưu dữ liệu" (Zero Data Retention) với Groq **chưa làm**. Thủ tục chuyển dữ liệu ra nước ngoài **chưa làm**.

**Đăng nhập:**
- Email + mật khẩu. Phiên lưu trong cookie an toàn (HttpOnly), 12 giờ, tự gia hạn khi đang dùng.
- Mỗi IP chỉ được thử đăng nhập 5 lần/phút.
- **Không có** đăng nhập 2 lớp, **không có** "quên mật khẩu" tự phục vụ. Chủ đặt lại mật khẩu tạm cho nhân viên được.

**Phân quyền:** xem mục 5.

**Nhật ký:** nhật ký thao tác chỉ ghi thêm, không sửa được.

**Xuất / xóa dữ liệu:**
- Chủ xuất hoặc xóa dữ liệu từng khách.
- Quản trị viên Remi xuất toàn bộ dữ liệu một doanh nghiệp (file zip) và xóa sạch khi doanh nghiệp đã bị khóa.

---

## 8. Trang pháp lý và liên hệ

Những gì code đang có:

| Hạng mục | Tình trạng |
| --- | --- |
| Điều khoản sử dụng của Remi | **Không có** trang nào |
| Chính sách bảo mật của Remi | **Không có** trang nào |
| Link chính sách riêng của từng doanh nghiệp | Mỗi doanh nghiệp tự nhập (`PrivacyUrl`); bot gắn vào tin đầu tiên |
| Thông tin công ty (tên pháp nhân, mã số thuế, địa chỉ) | Không tìm thấy. Theo `CLAUDE.md`, đăng ký kinh doanh và điều khoản do luật sư soạn là việc chủ dự án còn mở |
| Liên hệ hỗ trợ | Có, ở `src/lib/support.ts`: **Zalo 0768 838 547**, link `https://zalo.me/0768838547`. Hiện trên màn hình bị khóa và banner hết hạn / hết hạn mức |
| Hotline riêng, email hỗ trợ | Không tìm thấy |
| Zalo OA của Remi | Không tìm thấy |

---

## 9. Ảnh chụp màn hình

Thư mục: `docs/landing/shots/`.

**Cách chụp:**
- Playwright, trình duyệt Edge chạy ẩn, không có thanh trình duyệt.
- Giao diện "Kính", tiếng Việt, giờ Việt Nam. Ngày trong ảnh là 23/12/2026.
- Đăng nhập bằng tài khoản chủ của doanh nghiệp mẫu.

**Kích thước:**
- Máy tính: khung 1440×900, ảnh 1440×900 px.
- Điện thoại: khung 390×844 chụp ở tỉ lệ 2×, nên ảnh là **780×1688 px**.

**Che số điện thoại:** mọi số trên trang được đổi thành dạng `0912***678` ngay trước khi chụp. Chỉ đổi chữ hiển thị, không sửa dữ liệu.

**Lưu ý chung cho cả bộ ảnh:**
- Nick Zalo cá nhân trong ảnh là **nick giả** của bộ mô phỏng khi phát triển.
- Câu trả lời của bot là **AI thật**, trả lời theo kho kiến thức mẫu.
- Bộ ảnh chụp với một cuộc trò chuyện được chọn sẵn và vài thao tác click, theo kịch bản trong `shoot.mjs`.

### tong-quan.png — Tổng quan
![Tổng quan](shots/tong-quan.png)

Màn hình đầu tiên sau khi đăng nhập:
- Lời chào và ba nút nhanh: Đặt lịch hẹn, Tạo hóa đơn, Chat thử bot.
- **"Cần xử lý ngay"**: khách chờ nhân viên, khách cần chăm sóc, số cần gọi, hóa đơn chưa thu đủ.
- **"Hôm nay"**: doanh thu, lịch hẹn, khách mới, hóa đơn.
- **Lịch sắp tới**: nhãn "Bot chốt" đánh dấu lịch do bot đặt.
- **Thẻ tối bên phải**: kết quả trợ lý AI 30 ngày. Gồm doanh thu từ khách do bot chốt lịch, "Mỗi 1 đồng chi phí AI mang về khoảng … đồng", số lịch bot tự chốt, % hội thoại bot tự xử lý, chi phí AI tính bằng VND.

### hop-thu.png — Hộp thư, đang mở một cuộc trò chuyện AI trả lời
![Hộp thư](shots/hop-thu.png)

- **Cột trái:** hộp thư gom mọi kênh. Có nhãn kênh ("Zalo cá nhân") và tab lọc Cần bạn / Nhân viên / Bot / Của tôi / Tất cả.
- **Giữa:** khách hỏi giá bấm huyệt cổ vai gáy, bot ("Trợ lý AI") trả lời đúng giá 350.000đ theo bảng giá. Tin đầu tiên có câu tự giới thiệu là trợ lý AI và link chính sách bảo mật.
  - Link `remi.vn/chinh-sach-bao-mat` trong ảnh là dữ liệu mẫu, không phải trang thật.
- **Nút "Tiếp quản":** nhân viên giành lại cuộc trò chuyện.
- **Cột phải:** "Vì sao bot trả lời vậy?":
  - độ chắc chắn "Chắc chắn"
  - không cần chuyển nhân viên
  - cảm xúc khách "Bình thường"
  - mục dữ liệu bot đã đọc, kèm % khớp và dấu "Đã duyệt chuyên môn"

### khach-hang.png — Danh sách khách
![Khách hàng](shots/khach-hang.png)

- Thanh đếm theo mức tiềm năng: Tất cả / Mới / Quan tâm / Nóng / Đã chốt / Không tiềm năng.
- Thanh **nguồn khách** nhiều màu: Zalo OA, Zalo cá nhân, Dán SĐT, Nhân viên thêm.
- Ô tìm, lọc nhãn, nút Nhập danh sách / Xuất Excel.
- Bảng khách: nhu cầu bot ghi lại, mức độ, hoạt động gần nhất.

### khach-hang-ho-so.png — Hồ sơ một khách
![Hồ sơ khách](shots/khach-hang-ho-so.png)

- Hồ sơ "Dương Mỹ Anh" (Đã chốt, có gói liệu trình, số đã che).
- **Bốn ô trên cùng:** lịch tới, gói còn 3 buổi, thẻ trả trước, công nợ.
- **Bên trái:** lịch hẹn sắp tới và đã qua (Đã xác nhận / Đã đặt / Hoàn thành / Không đến).
- **Bên phải:** "Cách chăm sóc khách này": mức tiềm năng tự động, cách bot gọi khách ("chị"), công tắc cho bot chủ động nhắn. Bên dưới là nhãn.

### lich-hen.png — Lịch tuần
![Lịch hẹn](shots/lich-hen.png)

- Lịch tuần 21–27/12 của chi nhánh Quận 1.
- **Bốn số trên cùng:** lịch trong tuần, khách đang ở tiệm, đã làm xong, lịch do bot đặt.
- **Mỗi ngày một cột:** thẻ lịch ghi giờ, tên khách, dịch vụ, nhân viên. Biểu tượng robot nhỏ = bot đặt.
- Có tab Hàng chờ, chọn Ngày / Tuần / Danh sách.

### zalo-oa.png — Zalo OA (màn hình kết nối)
![Zalo OA](shots/zalo-oa.png)

**Lưu ý:** doanh nghiệp mẫu **chưa kết nối OA thật**, nên ảnh này chỉ là màn hình kết nối; dữ liệu mẫu không giả lập được OA. Muốn ảnh OA đang chạy phải kết nối một OA thật (xem mục 10).

Ảnh cho thấy:
- Lời hứa "Kết nối chính thức qua Zalo", "Không bao giờ hỏi mật khẩu Zalo", "Cần gói OA của Zalo có tính năng gửi tin".
- Nút "Kết nối Zalo OA".
- Lưu ý về nhân viên trả lời từ app OA, tin tự giới thiệu AI, quy định 7 ngày / 48 giờ.

### zalo-ca-nhan.png — Zalo cá nhân, tab "Văn phòng" (đang làm)
![Zalo cá nhân — Văn phòng](shots/zalo-ca-nhan.png)

- Cảnh văn phòng 3D mô tả công việc của các nick:
  - "Tủ điện thoại Zalo": 2 nick đang chạy
  - **"Bảng lượt tin"**: tin, lời mời, người mới đã dùng so với hạn mức ngày
  - các bàn Cổng nhận số → Bàn kết bạn → Bàn gửi lời chào → Bàn tư vấn → Quầy đặt lịch, kèm Góc gọi điện và Phòng nghỉ
- Robot nhỏ là các số đang được chăm sóc.
- Dòng dưới cùng là hoạt động mới nhất (số đã che).
- **Phần này chưa commit và có thể đổi** trước khi ra mắt.

### zalo-ca-nhan-cham-soc.png — Zalo cá nhân, tab "Đang chăm sóc" (ảnh thêm)
![Zalo cá nhân — Đang chăm sóc](shots/zalo-ca-nhan-cham-soc.png)

Ảnh thêm để có một màn hình Zalo cá nhân ổn định.
- Danh sách người đang được nick chăm sóc sau khi dán số: bước hiện tại (Chờ tới lượt / Đã nhắn, chờ trả lời), mức tiềm năng, người phụ trách và nick, lần gần nhất.
- Bộ lọc: Không có Zalo – gọi điện, theo nick, theo nhân viên, theo đợt.

### kho-kien-thuc.png — Kho kiến thức
![Kho kiến thức](shots/kho-kien-thuc.png)

- Số mục dữ liệu, số tài liệu tham khảo, trạng thái bot "Sẵn sàng".
- Các tab Dữ liệu / Nhập file / Lịch sử nhập / Tài liệu tham khảo / Thử tìm kiếm.
- Bộ lọc theo loại: Dịch vụ, Gói liệu trình, Sản phẩm, Câu hỏi thường gặp, Chính sách, Thông tin chung.
- Bảng mục kèm **mã** (`FAQ-…`, `TT-…`).
- Nút Xuất Excel / Xuất JSON / Nhập file.

### chat-thu.png — Chat thử, AI trả lời theo kho kiến thức
![Chat thử](shots/chat-thu.png)

- **Câu hỏi:** "Bấm huyệt cổ vai gáy 60 phút giá bao nhiêu? Bên mình có gói nhiều buổi không?"
- **Bot trả lời hai ý:** giá lẻ 350.000đ; gói 10 buổi 3.000.000đ, tiết kiệm 500.000đ, dùng trong 6 tháng ở cả 2 chi nhánh. Đúng dữ liệu mẫu.
- **Đầu khung chat:** chi phí thật của cuộc thử (đồng và USD).
- **Cột phải "Vì sao trả lời vậy?":** độ chắc chắn, các mục dữ liệu bot đã đọc với % khớp ("Gói 10 buổi cổ vai gáy 85%", "Bấm huyệt cổ vai gáy 60 phút 83%"…), dấu "Đã duyệt chuyên môn".

### bao-cao.png — Báo cáo
![Báo cáo](shots/bao-cao.png)

- Ô **hỏi số liệu bằng tiếng Việt** với các câu gợi ý.
- Tab Tổng quan / Doanh thu / Khách hàng / Lấp đầy lịch / Trợ lý AI / Công nợ.
- Bốn số 30 ngày: doanh thu (so với kỳ trước), hóa đơn, khách đến, % bot tự xử lý.
- Biểu đồ doanh thu theo ngày, khối "Hôm nay".
- Câu dưới tiêu đề: "Số do hệ thống tính từ hóa đơn và lịch hẹn, không phải AI ước đoán."

### mobile-tong-quan.png — Tổng quan trên điện thoại
![Tổng quan — điện thoại](shots/mobile-tong-quan.png)

- Nút Đặt lịch hẹn lớn, các thẻ "Cần xử lý ngay" xếp dọc.
- Thanh tab dưới: Tổng quan, Lịch hẹn, Hộp thư (có số đếm), Khách hàng, Thêm.

### mobile-hop-thu.png — Hộp thư trên điện thoại
![Hộp thư — điện thoại](shots/mobile-hop-thu.png)

- Cùng cuộc trò chuyện với ảnh hop-thu.png, dạng điện thoại.
- Có nút tiếp quản (bàn tay) và ô nhắn. Gõ "/" để chèn tin nhắn mẫu.

### mobile-lich-hen.png — Lịch hẹn trên điện thoại
![Lịch hẹn — điện thoại](shots/mobile-lich-hen.png)

- Lịch hẹn dạng danh sách: giờ, tên khách, số điện thoại đã che.
- Bên trên là các số Hoàn thành / Bot đặt.

---

## 10. Câu hỏi cho chủ sản phẩm

Những điều code không trả lời được. Cần chốt trước khi viết chữ cho landing.

### Giá và đăng ký

1. **Bảng giá:** tên các gói, giá theo tháng/năm, giới hạn từng gói (hội thoại/tháng, số nick Zalo cá nhân, số chi nhánh, số nhân viên…).
   - Code chỉ có gói tạm "Dùng thử", 100 hội thoại/tháng.
   - Tài liệu có gợi ý Cơ bản / Pro (AI) / Doanh nghiệp.
2. **Dùng thử:** bao nhiêu ngày? Có cần thẻ thanh toán không? Hết dùng thử thì sao?
3. **Nút chính trên landing dẫn đi đâu?** App không có trang tự đăng ký; doanh nghiệp do đội Remi tạo. Các lựa chọn: "Nhắn Zalo", form để lại số, hay đặt lịch demo?
4. **Số nick Zalo cá nhân theo gói:** hiện là 2 nick cho mọi doanh nghiệp.

### Thông tin công ty và pháp lý

5. **Thông tin công ty:** tên pháp nhân, mã số thuế/đăng ký kinh doanh, địa chỉ, email liên hệ.
6. **Hotline:** số Zalo 0768 838 547 trong code có phải hotline chính thức không? Có Zalo OA của Remi để gắn link không?
7. **Điều khoản sử dụng và chính sách bảo mật của Remi:** ai soạn, khi nào có, đặt ở link nào?
8. **Tên miền chính thức:** hiện cấu hình dùng `haulp.io.vn`. Remi có dùng `remi.vn` hay tên miền khác không?

### Ra mắt, dữ liệu và AI

9. **Thời điểm ra mắt:** máy chủ production chưa thuê. Landing nên viết là "đang hoạt động" hay "đăng ký dùng sớm"?
10. **Dữ liệu và AI — nói gì trên landing:**
    - Có ghi "máy chủ tại Việt Nam" không? Lưu ý: bản sao lưu ở nước ngoài (Cloudflare R2); AI do Groq (Mỹ) hoặc Google xử lý, dù đã che thông tin cá nhân.
    - Thỏa thuận không lưu dữ liệu với Groq và thủ tục chuyển dữ liệu ra nước ngoài chưa làm.
11. **Nhà cung cấp AI chính khi chạy thật:** Groq hay Gemini? Có muốn nêu tên model trên landing không?

### Nội dung landing

12. **Ngành mục tiêu:** landing chỉ nói về spa hay cả nha khoa, thẩm mỹ, salon, gym?
    - Chỉ spa có bộ mẫu AI riêng.
    - Tài liệu xếp nha khoa vào nhóm rủi ro cao, nhưng code đang dùng mẫu chung cho nha khoa.
13. **Zalo cá nhân:** có đưa lên landing không, và nói thế nào? Kết nối này không chính thức, có rủi ro bị khóa nick; các hạn mức là khuyến cáo của Remi.
14. **Tính năng chưa có:** có ghi "sắp ra mắt" không, và thời điểm dự kiến?
    - ZNS, gửi tin hàng loạt, Messenger/chat website
    - đặt lịch online cho khách, ứng dụng cài trên điện thoại
    - chăm sóc sau buổi, sinh nhật, khảo sát
15. **Hoa hồng và chấm công** đang tắt: có quảng bá không? (Trang đăng nhập đang nhắc "hoa hồng".)
16. **Tên bot mặc định và nhân vật thương hiệu:** mỗi tiệm tự đặt tên bot (mẫu là "An Nhiên"). Landing có cần một tên hoặc nhân vật bot chung không?

### Ảnh và số liệu

17. **Ảnh "Văn phòng"** (Zalo cá nhân) là phần đang làm: có muốn dùng trên landing không, hay dùng ảnh tab "Đang chăm sóc"?
18. **Ảnh Zalo OA thật:** cần một OA thật đã kết nối (có gói gửi tin của Zalo) để chụp hộp thư OA đang chạy. Có OA nào dùng được không?
19. **Số liệu và lời chứng thực:** có khách dùng thật, số liệu thật, lời nhận xét hay logo khách hàng để đưa lên landing không? Code chỉ có dữ liệu mẫu.
