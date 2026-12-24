# Design — Remi

Hệ thống thiết kế khóa cho trang quản trị. Mọi trang đọc file này trước khi sửa giao diện; cần thứ hệ thống chưa cho phép
thì **sửa file này trước**, không tự chế ở từng trang. Chủ dự án giao toàn quyền thương hiệu + thiết kế (2026-11-06).

## Thương hiệu

- **Tên:** **Remi** — tên công ty và sản phẩm (chủ dự án chốt 2026-11-06). Viết thường trong logo: `remi`. Đọc "rê-mi".
  Gốc từ *remember* (nhớ khách) + *reminder* (nhắc lịch, nhắc chăm sóc) — đúng hai việc sản phẩm làm.
  Thay "Trợ lý Zalo AI" — tên cũ chứa thương hiệu Zalo (rủi ro pháp lý khi bán) và đọc như mọi công cụ AI khác.
  Tên trợ lý trả lời khách vẫn do từng doanh nghiệp đặt (ví dụ "Huyệt Đạo") — khách cuối không thấy chữ Remi.
- **Câu định vị:** *Giữ khách như người quen.*
- **Mô tả một dòng:** Sổ khách, lịch hẹn, thu ngân và trợ lý trả lời Zalo cho tiệm dịch vụ.
- **Logo:** ô vuông xanh chanh bo góc 22%, chữ `r` màu mực (Bricolage Grotesque 800) + chữ `remi` màu mực. Không dải màu, không bóng.
  Code: `LogoMark`, `Wordmark` trong `src/components/brand/logo.tsx`.
- **Giọng:** như chủ tiệm nói với nhân viên — ngắn, cụ thể, động từ trước. Không "AI-powered", không "thông minh vượt trội",
  không dấu chấm than. Trợ lý được gọi là **"trợ lý"** hoặc **"bot"** (người dùng quen chữ này), không gọi "AI" ở tiêu đề lớn.

## Thể loại

modern-minimal có phá cách — **Remi Bento** (đợt 2, 2026-11-06, chủ dự án muốn "đẹp, phá cách, theo xu hướng"):
bố cục bento (ô to nhỏ khác nhau, mỗi ô một nội dung), tô khối màu pastel, số thật to chữ hẹp, một màu chữ ký xanh chanh.
Khung app: thanh bên trắng cố định + vùng làm việc phẳng; tiêu đề trang chữ lớn bên trái, thao tác bên phải.

## Màu (OKLCH — token trong `src/app/globals.css`)

| Token | Giá trị | Dùng cho |
| --- | --- | --- |
| `--canvas` | `oklch(97% 0.004 250)` xám sương mát | nền vùng làm việc |
| `--card` / `--background` | `oklch(99.8% 0.0015 250)` | thẻ, ô nhập, nút viền |
| `--foreground` = `--primary` (mực than) | `oklch(20% 0.016 262)` | chữ chính, **nút chính**, tab/viên/mục menu đang chọn |
| `--lime` (xanh chanh — chữ ký) | `oklch(91.5% 0.195 122)` + chữ `--lime-foreground` | logo, ô số liệu chính, vùng biểu đồ doanh thu, biểu tượng mục menu đang mở, số đếm trên menu |
| `--tint-sky/peach/sage/butter` | pastel L≈93% | tô khối các ô số liệu theo nhóm (chữ vẫn màu mực) |
| `--zalo` (xanh Zalo #0068FF) | `oklch(56.7% 0.239 260.5)` + chữ trắng; nhạt `--zalo-soft` | **chỉ** thứ liên quan Zalo: nút "Kết nối Zalo OA" (`<Button variant="zalo">`), ô biểu tượng OA, nhãn kênh Zalo, nút "Nhắn Zalo" cho Remi (`RemiZaloContact`, số ở `src/lib/support.ts`: màn doanh nghiệp tạm khóa, băng hết hạn, băng hết hạn mức) |
| `--ink` · `--ink-raised` · `--ink-foreground` · `--ink-muted` | mực `oklch(20% …)` (tối: 25%) | **thẻ mực** (xem dưới) — luôn tối ở cả hai chế độ |
| `--ai` (chàm) | `oklch(47% 0.14 265)` | việc trợ lý làm (nhãn "Bot chốt"...) |
| `--ring` | `oklch(47% 0.14 262)` | vòng focus (luôn thấy rõ trên nền sáng/chanh) |
| `--success` · `--warning` · `--destructive` | xanh lá · cam · đỏ | trạng thái, luôn kèm biểu tượng/chữ |

**Quy tắc chanh:** chanh luôn là **nền** đi với chữ mực — không dùng chanh làm màu chữ trên nền sáng (thiếu tương phản).
Mỗi màn chỉ **một** khối chanh lớn (ô số liệu chính hoặc khối thương hiệu); còn lại là điểm nhỏ.
Pastel: tối đa 3–4 ô một hàng, mỗi ô một màu; không đặt pastel lên pastel.

## Chữ

- **Tiêu đề / số lớn / logo:** Bricolage Grotesque (biến thiên), 600–700, `letter-spacing: -0.02em`. Chỉ dùng cho `h1`, `h2`,
  số thống kê, logo. Không nghiêng.
- **Thân:** Be Vietnam Pro 400/500/600 — dựng cho tiếng Việt (dấu không chồng ở chữ hoa).
- Số trong bảng/thống kê: `tabular-nums`.
- Thang: tiêu đề trang 26–30px · tiêu đề khối 15–16px · thân 14–15px · chú thích 12–13px (không dưới 12px).

## Hình khối

- Bo góc: thẻ/ô bento 18px (`surface`, `rounded-2xl`), ô nhập 12px, **nút và tab bo tròn hẳn (viên)**.
- Viền mảnh `--border` tách lớp; ô màu (chanh, pastel) không viền, không bóng. Bóng rõ chỉ cho lớp nổi (menu, hộp thoại).
- **Không thẻ lồng thẻ**: ô màu đặt thẳng trên nền xám sương, không bọc trong thẻ trắng.
- Số lớn: tiện ích `num-display` (Bricolage hẹp trục wdth 80, đậm 700, `whitespace-nowrap`).

## Chuyển động

- Thư viện `motion` (có sẵn). Chỉ `transform`/`opacity`. Nhịp ở `src/lib/motion.ts`.
- Giữ: viên "đang chọn" trượt giữa tab, số chạy khi đổi dữ liệu, biểu đồ vẽ vào, đánh dấu chỗ vừa nhảy tới (2026-12-01, tiện ích
  `appt-focus`: viền mực 2px + vòng chanh, quầng chanh lan 3 nhịp rồi gỡ sau ~3 giây; link `?focus=` → cuộn vào giữa màn). Bỏ: nhấp nhô (float), quầng sáng, chấm nhấp nháy trang trí.
- `prefers-reduced-motion` → chỉ mờ dần.

## Thành phần — cách dùng

- **Tên menu doanh nghiệp tự đặt (2026-12-02):** chủ DN bấm “Đổi tên menu” cuối danh sách ở thanh bên → menu thành các ô nhập (ô tên nhóm nhỏ, in hoa;
  ô mục có biểu tượng; ↺ trả từng ô về tên gốc; “Về tên gốc hết”; Esc = Hủy). Tên mới áp cho thanh bên, thanh dưới điện thoại, menu “Thêm” và
  tiêu đề trang khi tiêu đề trùng tên gốc của mục (`PageHeader` tự dùng `NavTitle`). Không đổi biểu tượng, thứ tự, đường dẫn, chữ trong trang.
  Code: `nav-config.ts` (`buildNav` gắn `label` mới + `defaultLabel`, `navTitle`), `nav-label-editor.tsx`. Trang mới: tiêu đề dùng đúng tên mục menu.

- **Nút chính:** nền mực, chữ trắng, dạng viên. **Nút phụ:** viền, nền thẻ. **Nguy hiểm:** chữ đỏ, chỉ nền đỏ trong hộp xác nhận.
- **Tab đầu trang / viên lọc đang chọn:** viên mực (trượt). Tab phụ: gạch chân.
- **Mục thanh bên đang mở:** viên mực, chữ trắng, **biểu tượng xanh chanh**.
- **Ô số:** `StatCard` — `emphasis` = khối chanh (ô quan trọng nhất), `tint="sky|peach|sage|butter"` = khối pastel; `MetricTile` cho trang làm việc.
- **Biểu đồ:** `src/components/charts/`; doanh thu dùng `tone="brand"` (đường mực, vùng chanh); thanh xếp hạng nền chanh nhạt.
- **Biểu tượng minh hoạ (`IconTile`, 2026-12-12 — chủ dự án chọn theo lưới Trang chủ/Tiện ích app Revoland):** hình "3D nhẹ" khung 48:
  gradient dọc sáng → đậm, vệt sáng mép trên, viền trắng tách lớp, bóng elip mờ dưới chân; mỗi khái niệm một hue, nhấn vàng + chi tiết trắng.
  Bảng màu minh hoạ nằm riêng trong `src/components/common/art-icons.ts`, **chỉ dùng cho hình**, không dùng cho chữ/nền. Biểu tượng Lucide
  → hình cùng nghĩa qua bảng `artGroups` (`icon-tile.tsx`); biểu tượng chưa có hình → khối bo góc màu theo `tone` + biểu tượng trắng (không
  phải đợi vẽ). Thêm hình: vẽ trong `art-icons.ts` (id gradient ngắn, `scopeIds` tự gắn tiền tố) rồi khai ở `artGroups`.
  Dùng ở: ô số liệu, tiêu đề phần/biểu đồ, dòng danh sách, trạng thái trống, mục con Cài đặt/Thiết lập trợ lý, hộp "Cần xử lý".
  **Không** dùng ở: thanh bên, thanh dưới điện thoại, trong nút, viên trạng thái, ô số `emphasis`/`tint` (những chỗ đó vẫn là biểu tượng nét
  Lucide một màu). Không đặt cạnh tiêu đề trang (H1).
- **Trạng thái trống:** khung viền đứt, căn trái, biểu tượng nhỏ + một câu vì sao trống + nút việc tiếp theo.
  **Mỗi màn chỉ một nút tạo (2026-12-01):** danh sách trống thì ẩn thanh đầu mục (đếm, lọc, nút Thêm) — nút tạo nằm trong khối trống.
  Có thể kèm một mẫu minh họa nhỏ ghi rõ "Ví dụ" (vd vé voucher) để người mới hình dung; không dùng số liệu như thật.
- **Thẻ mực (tài khoản Zalo OA đã kết nối — 2026-11-13, chủ dự án đưa mẫu; khung chung `InkCard` ở `src/components/common/ink-card.tsx`):** khối `bg-ink` chữ `ink-foreground`,
  bo 26px, không viền, không bóng. Góc trên phải có **tai** (notch) cắt vào thẻ, trong tai là viên trạng thái (chữ hoa nhỏ + chấm màu);
  hai góc lồi dùng tiện ích `notch-corner`, tai và vùng chứa cùng màu nền `--notch-bg` (mặc định `--canvas`). Trong thẻ: hàng nhận diện
  (ô chanh nhỏ + tên kênh), tên lớn `font-display`, 3 cột số ngăn bằng vạch dọc, một đoạn mô tả `ink-muted`; đáy thẻ `bg-ink-raised`
  với số lớn `num-display` + **nút chanh** (`<Button variant="lime">`, viên) là việc chính. Chanh trên thẻ mực chỉ là nút / cột hôm nay
  của biểu đồ nhỏ — không tính là "khối chanh lớn". Tối đa 2–3 thẻ mực một màn, đặt trên nền `canvas`.
  Trang Zalo OA (`/channels`) là **tường tài khoản**: các thẻ mực + một ô viền đứt "Kết nối thêm Zalo OA" trong cùng lưới (tối đa 2 cột),
  ô số tóm tắt ở trên (điện thoại thay bằng một câu để thẻ lên sớm). Ô nhận diện OA = nền xanh Zalo.
- **Thẻ nick Zalo cá nhân (trang `/zalo-personal`, 2026-11-15 — tách khỏi Zalo OA):** thẻ `surface` sáng (không phải thẻ mực: nhiều số liệu,
  lưới 1/2/3 cột, có thể > 3 nick). Từ trên xuống: ô nhận diện (nền chanh + chữ viết tắt, `NickTile`) + tên + **viên trạng thái** (`NickStatusPill`:
  chấm màu + chữ; chấm có nhịp đập `animate-ping-soft` chỉ khi nick đang gửi — đây là tín hiệu "đang chạy", không phải trang trí; tắt khi
  `prefers-reduced-motion`) → số lớn "Đang chăm sóc N người" → **thanh phễu** xếp chồng (`FunnelBar`: Chờ lượt → Đã mời/kết bạn → Đã nhắn
  là thang mực 15/40/75%, bước cuối "Đã trả lời" là chanh; luôn kèm chú thích có số) → thanh nhỏ "hôm nay" → dòng "Vừa xong" → nút.
  Màu trạng thái nick: xanh lá = đang chạy, xám = ngoài giờ gửi / đang nối, cam = phanh chậm, đỏ = tạm dừng / mất kết nối (thẻ có viền đỏ nhạt
  và nút sửa lỗi thay cho "Thêm số"). Ô viền đứt "Thêm nick" cuối lưới (chủ doanh nghiệp, còn chỗ). Điện thoại: 5 ô số đầu trang gộp thành
  một hàng số gọn. Chia số cho nick: thanh ngang mực (`AllocationBars`).
- **Điểm nhấn chữ:** cụm từ quan trọng có thể tô nền chanh như bút dạ (`bg-lime px-2 rounded-lg box-decoration-clone`) — tối đa một chỗ mỗi màn.
- **Chọn ngày (2026-12-01):** luôn dùng `DateInput` (`src/components/ui/date-input.tsx`), không dùng `<input type="date">` (trình duyệt hiện
  mm/dd/yyyy, tuần bắt đầu Chủ nhật, chữ tiếng Anh). Lịch kiểu iOS trong popover: "Tháng 12, 2026" (bấm để chọn nhanh tháng), ‹ ›, tuần
  T2 → CN, ngày chọn = vòng tròn mực, hôm nay viền nhạt, ngoài min/max mờ, nút "Hôm nay" (+ "Xóa ngày" khi `clearable`). Ô hiện "T4, 02/12/2026".
  Chỉ cần ngày thì không bắt chọn giờ phút (nghỉ phép, hạn voucher, hạn gói); giờ chỉ giữ ở chỗ giờ có nghĩa (chấm công, hẹn chăm sóc).
- **Nhập tiền (2026-12-11):** mọi ô nhập số tiền VND dùng `MoneyInput` (`src/components/common/money-input.tsx`), không dùng `type="number"`:
  gõ tới đâu chia nghìn bằng dấu chấm tới đó ("1.000.000"), chữ "đ" bên phải, chỉ nhận chữ số, dán "1,000,000 đ" được, con trỏ giữ đúng chỗ.
  Form vẫn giữ chuỗi số thô ("1000000") nên gửi API bằng `Number(...)` như cũ. Ô "Thay đổi (+/−)" thêm `allowNegative`. Ô phần trăm, số lượng,
  số buổi, phút vẫn là ô số thường.
- **Chọn trong danh sách dài (2026-12-01):** danh mục dịch vụ/gói/sản phẩm (> ~10 mục) dùng `SearchSelect` (`src/components/common/search-select.tsx`):
  ô tìm gõ không dấu, nhóm theo loại, chữ phụ canh phải, ✓ mục đang chọn. Danh sách ngắn (nhân viên, chi nhánh, trạng thái) vẫn dùng `Select`.

## Kính (Liquid Glass — 2026-12-01, chủ dự án yêu cầu cho hộp thoại)

- **Chỉ lớp nổi:** hộp thoại (`<WideDialogContent glass>`) và các tấm bên trong hộp. Kính ở đây có lý do: cho thấy đang ở một lớp trên
  trang. **Không** dùng cho trang, thẻ trên nền trang, thanh bên, chữ — chỗ đó vẫn là `surface` / ô màu như trên.
- Tiện ích (`src/app/globals.css`): `glass-dialog` (hộp, tự gắn khi có `glass`), `glass-backdrop` (thân hộp: ánh trời góc dưới trái,
  chanh góc trên phải, đào đáy — rất nhạt, để kính có cái mà làm mờ; không phải quầng sáng), `glass-sheet` (tấm kính bo 22px thay thẻ
  viền xám), `glass-pill` (ô/viên nhỏ trên tấm: ô chọn hình thức, viên khách, nút phụ ở chân hộp).
- Mép kính = vệt sáng trắng mảnh mép trên + viền trong trắng mờ; bóng đổ mềm dưới. Không viền xám, không bóng phát sáng.
- Bên trong tấm kính vẫn theo quy tắc chung: ô đang chọn = viền mực 2px + ô biểu tượng mực; nút chính = viên mực ngang tấm; số lớn `num-display`.
- Trình duyệt không làm mờ được (`backdrop-filter`) → về nền thẻ đặc. Chế độ tối có bản riêng (nền thẻ ~56–72%, viền trắng 7–12%).
- Đang dùng: hộp chi tiết hóa đơn (`sales/invoice-detail.tsx`). Mở rộng sang hộp khác → chủ dự án duyệt trước. Hộp thoại, menu, popover khác vẫn đặc kể cả khi chọn Kính trong.

### Trang bằng kính (2026-12-02, chủ dự án yêu cầu "liquid glass": Tổng quan, Báo cáo, rồi MỌI trang)

- **Đang dùng: mọi trang trong khung app** khi người dùng chọn "Kính trong" (chủ dự án 2026-12-02: "làm full tất cả các trang"). Hai lớp:
  - **Lớp chung (CSS, `globals.css` § Kính cho MỌI trang):** AppShell gắn `data-glass` lên `<main>`; trong đó `--card`, `--canvas` trong mờ
    (màu đặc gốc: `--card-base`, `--canvas-base` — Tailwind `bg-card-base`), `--muted`/`--secondary`/`--accent`/`--border`/`--input` = mực trong mờ,
    `--shadow-card` có vệt sáng mép trên, `--muted-foreground` đậm hơn (0.43) để vẫn ≥ 4.5:1. `surface` và bộ `bg-card border shadow-card` có mép trắng
    + vệt sáng; nút `outline`, ô nhập / ô chọn, thanh tab dạng viên tự thành kính. **Không** làm mờ phía sau ở lớp này (hiệu năng, không nhấp nháy).
  - **Thành phần dùng chung** gọi `useGlass()` để dùng kính đầy đủ (glass-card/tint/ink có làm mờ): ChartCard, StatCard, LinkTabs, PeriodPicker, InkCard
    (kính khói; "tai" trạng thái trong suốt vì nền cảnh nhiều màu không giả được bằng một màu).
  - Trang mới: dùng `surface` / thành phần dùng chung là tự đúng cả hai kiểu. Chỗ cần nền đặc trong vùng kính (chú thích biểu đồ, ô nổi) → `bg-card-base`.
    Khối hiện lên: `useEntrance()` (kính → chỉ trượt) thay cho `fadeUp`.
- **Mỗi người tự chọn** (2026-12-02, chủ dự án yêu cầu): "Kính trong" (mặc định) hoặc "Cổ điển" (thẻ trắng đặc như ban đầu) ở trang
  Tài khoản (thẻ chọn có ảnh xem trước) hoặc lối tắt trong menu tài khoản ở thanh bên. Lưu trên trình duyệt (`src/lib/appearance.ts`,
  localStorage `appearance:style`), áp dụng ngay. `useGlass()` = chọn Kính trong VÀ trang nằm trong danh sách → chọn Cổ điển là mọi trang về
  như cũ. Trang mới làm kính phải trông đúng ở CẢ HAI kiểu (thành phần dùng chung đã tự lo; khối viết riêng thì kiểm tra `useGlass()`).
- **Thành phần viết riêng muốn kính đầy đủ:** gọi `useGlass()`. Nút phụ / ô chọn ghép `glassControl`, thanh chứa tab `glassBar`,
  khối của trợ lý AI thêm `aiRim` (mép ánh chàm).
- **Thanh bên + thanh trên/dưới điện thoại cũng là kính** trên các trang này (2026-12-02, chủ dự án: "side bar chưa đồng bộ"): AppShell đặt
  `glassShell` lên thanh bên — đặt lại token `--shell`, `--shell-accent`, `--shell-border` thành trắng trong mờ ngay trên thanh bên, nên nền,
  ô doanh nghiệp, mục rê chuột, đường kẻ tự đổi theo; vùng nội dung bỏ nền đặc và viền trái. Bố cục, màu chữ, viên mục đang mở giữ nguyên.
  Trang thường thanh bên vẫn trắng đặc (đổi qua lại có chuyển màu 300ms).
- **Nền cảnh** `glass-scene` (AppShell đặt qua `GlassBackdrop`): cố định cả màn hình (`fixed inset-0`, sau thanh bên và vùng nội dung),
  **đứng yên** khi cuộn, không nằm trong trang → không bị hiệu ứng vào trang kéo lệch, không co giãn khi số liệu tải xong. Các mảng pastel thương
  hiệu rất rộng, mềm (chanh trên, trời trái, xanh mát phải sau thẻ trợ lý, đào giữa, xô thơm và bơ ở đáy) — kính cần màu phía sau mới thấy
  là kính. Đây là ngoại lệ có chủ đích của luật "không quầng sáng": mảng màu nhạt, phủ rộng, không phát sáng, không nằm sau chữ trần.
- **Chuyển động trên trang kính — không làm mờ dần (opacity) khối cha của tấm kính.** Khối cha đang mờ là "backdrop root": kính bên trong mất
  hiệu ứng làm mờ cho tới khi hết hiệu ứng rồi mới bật lại (nhìn như kính nhảy). Thay bằng: khối hiện lần lượt `riseIn` (chỉ trượt,
  `src/lib/motion.ts`), hiệu ứng vào trang chỉ trượt (template.tsx tự làm), đang tải lại số liệu `glass-stale` (làm nhạt từng tấm, không làm nhạt khối cha).
  Ô số liệu đang tải phải có khung giữ chỗ cùng cỡ để khối dưới không bị đẩy.
- **Hiệu năng:** làm mờ 12–16px là đủ (nền là dải màu mềm, mờ hơn không khác mà tốn GPU mỗi khung hình khi cuộn); nút/thanh kính `backdrop-blur-md`.
- **Tấm kính trắng** `glass-card` (bo 22px, thay `surface`/thẻ viền) · bấm được thêm `glass-lift` (rê chuột kính đặc lại, không nhảy) ·
  **kính pha màu** `glass-tint` + `[--glass-tint:var(--tint-sky)]` cho ô số liệu (chanh `[--glass-tint-mix:90%]` để chữ ký vẫn đậm) ·
  **kính khói** `glass-ink` cho thẻ mực (thẻ trợ lý) — mực 90%, chữ trắng.
- **Mép kính** `glass-rim` (tự có trong ba tiện ích trên): viền 1px dải trắng sáng góc trên trái → mờ → sáng nhẹ góc dưới phải; đổi màu viền
  bằng biến `--glass-rim` (vd thẻ "Cần xử lý ngay" còn việc: mép ánh cam thay viền cam).
- **Bên trong tấm:** ô/viên nhỏ dùng `glass-pill`; nút phụ = viên kính (`glassControl`); nút chính vẫn viên mực.
- Không làm mờ được hoặc người dùng bật **giảm trong suốt** (`prefers-reduced-transparency`) → nền thẻ đặc. Chữ vẫn mực trên kính ≥ 4.5:1.
- Chọn "Cổ điển" → luật "Chỉ lớp nổi" ở trên áp cho mọi trang (thẻ trắng đặc).

## Cấm (dấu hiệu "giao diện AI")

Dải màu xanh→tím, chữ dải màu, quầng sáng/blob mờ, lưới chấm trang trí, bóng phát sáng, kính mờ trang trí (ngoài lớp nổi và giao diện Kính trong ở mục Kính), ô biểu tượng dải màu
tự chế kiểu khác cạnh mọi tiêu đề (bộ minh hoạ `IconTile` ở mục Thành phần là ngoại lệ đã duyệt), biểu tượng lấp lánh cho mọi thứ "AI", nhấp nhô vô cớ, số liệu bịa.

## Cho phép khác nhau giữa các trang

Bố cục bên trong vùng làm việc (lịch, hộp thư, bảng, biểu đồ). **Phải giống nhau:** logo, màu, chữ, nút, thanh bên, tiêu đề trang.

### Văn phòng Zalo cá nhân (giao diện 2, 2026-12-23 — bản thiết kế `docs/office/HANDOFF.md` ở repo BE)

Tab **Văn phòng** của `/zalo-personal` là ngoại lệ đã duyệt, chỉ trong trang này (code: `src/app/(dashboard)/zalo-personal/office/`,
`src/lib/office/`):

- **Nền chấm 22px** dưới sân khấu (như mặt bàn làm việc), **robot nhấp nhô** (`of-float`), chớp mắt, gõ phím, đóng dấu… — chuyển động ở
  đây là thông tin (robot ở quầy nào, đang làm gì), không phải trang trí. Mọi keyframe tiền tố `of-` trong `office/office.css`.
  `prefers-reduced-motion` → tắt hết hoạt cảnh và đường đi (robot nhảy thẳng tới chỗ).
- Trang **chiếm trọn tấm nội dung** (không lề, không đầu trang) trên máy tính; tên trang nằm trong viên tab trên trái. Điện thoại vẫn có
  đầu trang như mọi trang.
- Máy tính: **nền chấm cuộn được như một trang dài** (chủ dự án chốt 2026-12-23). Văn phòng cao đúng một màn; bấm tab khác (Thêm số /
  Đang chăm sóc / Báo cáo) thì **thẻ lớn** của tab đó (bo 24px, `IconTile` + tiêu đề + một dòng ngắn + X; ôm vừa nội dung, nền chấm lộ
  ra bên dưới — khung bọc của thẻ cuối cao ít nhất một màn để vẫn lướt tới được) hiện DƯỚI văn phòng và trang
  lướt tới; thẻ đã mở ở lại theo thứ tự tab, cách nhau đúng chiều cao thanh trên. Thanh tab đứng yên, tô sáng theo khu đang xem; nội
  dung mờ dần khi chạy dưới thanh. Thẻ thông tin bên phải giữ nguyên khi cuộn (thẻ lớn chừa chỗ cho nó). Thứ gì dính (`sticky`) trong
  thẻ lớn phải nằm dưới thanh (≥ 88px).
- **Theo giao diện Kính trong / Cổ điển** (`useGlass()`), như phần Kính ở trên: viên trên thanh và chip trạng thái = `glassBar`, viên
  bấm được = `glassControl`, thẻ lớn và thẻ bên phải = `glass-card`; Cổ điển thì nền trắng đặc + `shadow-float`. Hoạt cảnh mở thẻ chỉ
  trượt (`of-panel`), không làm mờ, vì kính nằm trong.
- **Bên trong thẻ lớn — thẻ đã là khung, không lồng khung nữa** (prop `embedded`; 2026-12-23 chủ dự án: "UI đẹp hơn"). Bố cục theo
  bề rộng THẺ (container query `@container`, vì thẻ bên phải làm thẻ hẹp lại), không theo màn hình:
  - *Thêm số* = **bàn soạn**: dải kính xanh trời "Bot sẽ làm gì" 4 bước chạy ngang nối một đường (hẹp: dọc) → hai cột: dán số (đếm dòng ở
    góc ô) + Xem trước ngay dưới | giao cho nick, nguồn, ghi chú, người giới thiệu → chân thẻ: ô xác nhận + nút chính cùng hàng.
  - *Đang chăm sóc* = bộ lọc thành **một hàng viên** trên đầu (trạng thái có số đếm; ô chọn nhân viên / đợt / nick dạng viên bên phải),
    bảng dùng hết bề ngang (cột Bước và Tiềm năng riêng), dòng ngăn bằng vạch mảnh. Ngoài văn phòng (trang chi tiết nick, điện thoại)
    vẫn là cột bộ lọc `FilterLayout` như mọi trang danh sách.
  - *Báo cáo* = **bento 3 ô không đều** bằng `StatCard` (chanh `emphasis` "Đã trả lời" rộng nhất; "Liên lạc được x/y"; "Cần gọi điện"
    tô đào khi > 0 kèm link danh sách gọi) → "Các đợt" mỗi đợt MỘT dòng (đợt nào | thanh phễu + chú thích | % trả lời | nút).
- **Chữ ít**: mỗi gợi ý một dòng; chú thích dài chuyển vào `title` (rê chuột) + `sr-only`; nhóm số bằng 0 và bộ lọc không có người thì
  ẩn (trừ nhóm chính và mục đang chọn).
- **Chanh** chỉ ở Quầy đặt lịch (ô lịch, thanh "Thành khách") và logo; **xanh Zalo** chỉ cho thứ thuộc Zalo (nút kết nối nick, bong bóng
  tin). Màu cảnh viết OKLCH, chữ ≥ 12px, nhãn một dòng (cắt bằng dấu …), tiền ghi đủ "4.350 đ".
- Thẻ thông tin bên phải (384px) chỉ mở khi bấm khu / robot / điện thoại; đóng bằng X, bấm chỗ trống hoặc Esc. Mở thẻ chỉ thu nhỏ + dịch
  sân khấu bằng `transform`, không đổi kích thước thật (robot không chạy lại). Màn hẹp (< 960px vùng nội dung) thẻ phủ lên, không thu,
  và bắt đầu dưới thanh tab để tab luôn bấm được.
- Thanh trên gọn dần theo chỗ trống: bỏ tên trang → bỏ viên số liệu → bỏ biểu tượng tab → "Chăm sóc" → nút "Thêm số" chỉ còn dấu +.
