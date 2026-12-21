# Farely: kế hoạch refactor UI/UX

Ngày 21/12/2026. Mới là kế hoạch, chưa sửa code sản phẩm nào.
Nguồn: 8 ảnh concept, code `main` trên máy (`ea391d8`), web production, log GitHub Actions.

> **Trạng thái 21/12/2026: bước 1–4 đã lên production.** Còn lại: token Travelpayouts, chạy migration và deploy functions (cần chủ dự án), email báo giá (cần tên miền), và bước 5 Ghép chặng. Phần dưới giữ nguyên làm hồ sơ quyết định; quy tắc thiết kế hiện hành ở `design.md`.

## 1. Kết luận

1. **Lấy phong cách của concept, không lấy hết màn hình.** 8 ảnh có khoảng 13 màn, gộp lại còn **5 màn chính**.
2. **Phải cứu dữ liệu trước khi làm UI.** Concept nào cũng sống bằng giá vé, mà production hiện chỉ có 7/350 giá mới hơn 48 giờ.
3. **Google đã ngừng trả giá cho máy của GitHub.** Không sửa được bằng code; cần nguồn chính thức (Travelpayouts).
4. **Hoãn 4 tính năng vì chưa có dữ liệu:** Route Lab, bảng mùa 12 tháng, chuyến đi hai nước, giá gồm khách sạn.

## 2. Hiện trạng

### 2.1 Dữ liệu (đo ngày 21/12)

| Chỉ số | Giá trị | Ý nghĩa với UI |
|---|---|---|
| Giá đang có | 350 giá, 41 tuyến | Đủ cho bản đồ và danh sách |
| Giá mới hơn 48 giờ | **7** (trung vị tuổi 123 giờ) | Gần như mọi giá đang hiển thị đều cũ |
| Số cặp ngày mỗi tuyến | **1–2** | Lịch giá và ma trận ngày đang trống |
| Giá có từ 8 ngày lịch sử | 118 | Nhận định "thấp hơn thường lệ" làm được một phần |
| Lần quét từ 03/12 | 48 lần, 18 lần fail | Khoảng 2,7 lần/ngày |
| Giá thu được mỗi lần quét | 229 (04/12) → 4 (21/12) | Nguồn suy giảm dần rồi gần như dừng |

**Vì sao pipeline hỏng (đính chính).** Bản đầu của tài liệu này nói parser trên `main` local đã sửa được lỗi. Điều đó sai: trên cùng một trang, parser cũ và mới cho kết quả như nhau. Nguyên nhân thật là Google trả trang trống cho máy GitHub: thử 8 truy vấn thì 0 trang có giá, trong khi từ mạng gia đình được 7/8.

**Lỗi biểu đồ giá.** `getPriceHistory` ([api.ts:736](../src/app/data/api.ts)) lấy 180 bản ghi **cũ nhất**. Biểu đồ HAN–BKK vì vậy dừng ở 06/10/2026. Nó cũng vẽ từng bản ghi thô thay vì giá thấp nhất mỗi ngày.

### 2.2 Code

- Typecheck, lint, 1.559 unit test và 63 test function đều pass trên `main` local. Chưa chạy e2e.
- 115 commit chưa push: 341 file, +57.000 dòng, phần lớn do "AI Factory" tự commit. PR 3–6 đã nằm trong đó.
- Phần logic dùng lại được nhiều: `routeCalendar`, `tripMatrix`, `cheapDestinations`, `watchEvaluationView`, `tet2027`, `routeOptimization`, `searchSelfTransfer`.
- Màu viết cứng 611 chỗ trong page và component, nên đổi theme không thể chỉ sửa `theme.css`.
- `DealDetailPage` 2.253 dòng, `SearchPage` 1.512 dòng: phải tách khi làm lại.

### 2.3 UX

| Vấn đề | Bằng chứng |
|---|---|
| Quá nhiều lối vào | Menu 8 mục, tràn khỏi màn hình ở 1280px; trang chủ có 6 nút ngay dưới tiêu đề |
| Nhiều trang trả lời cùng một câu hỏi | `/deals`, `/search`, `/explore`, `/advisor` đều là "đi đâu, giá bao nhiêu"; `/route` và `/calendar` đều là lịch |
| Trang trống | `/explore` từ HAN ra 0 điểm đến, `/route/HAN-BKK` trống toàn bộ |
| Thuật ngữ nội bộ lộ ra ngoài | "Hợp đồng giám sát định kỳ", "≤P25", "trung vị lịch sử" |
| Ảnh yếu | Ảnh điểm đến là hình minh hoạ khoảng 6KB, không gợi cảm giác muốn đi |

## 3. Chốt các điểm xung đột

| Xung đột | Các bản | Chọn | Lý do |
|---|---|---|---|
| Tên | `elsewhere.` / `airfare discovery.` | **`farely.`** với dấu chấm lime | Giữ domain và nhận diện hiện có |
| Header | Trắng (ảnh 1, 2, 4, 5, 6, 8) / xanh đậm (3, 7) | **Trắng** | Để ảnh và giá nổi; xanh đậm dành cho nút và khối nhận định |
| Menu | 3, 4 hoặc 5 mục | **Khám phá · Lịch giá · Theo dõi** | Thêm "Ghép chặng" khi có dữ liệu. Bỏ "My trips" vì Farely không bán vé, không có dữ liệu chuyến đi |
| Trang chủ | Ảnh 1 / 3 / 8 | **Ảnh 3 (trên)** | Rõ thông điệp nhất, 3 ảnh lớn kèm giá, chỉ 3 bộ lọc |
| Khám phá | Bản đồ (1) / ngân sách (7 trên) / cuối tuần (7 dưới) / mùa (8 trên) / sự kiện (8 dưới) | **Ảnh 1** làm khung; ngân sách và cuối tuần thành bộ lọc | Cùng một câu hỏi, không cần 5 trang |
| Chọn ngày | Dải 7 ngày (3 dưới) / ma trận (5 trên) | **Lịch tháng** mặc định, dải 7 ngày khi xem một ngày | Ma trận tốn quá nhiều lượt quét (mục 5) |
| Kết quả bay | Trang riêng (3 dưới) | **Gộp vào trang tuyến** | Chọn ngày và xem chuyến là một luồng |
| Nhận định giá | Popup (1) / cột phải (3) / trang riêng (4 trên) | **Khối xanh đậm của ảnh 4**, một component ba kích cỡ | Trả lời thẳng "nên mua chưa", có lý do |
| Dự báo giá | Có đường dự báo (4) | **Chưa làm** | Chưa kiểm chứng độ đúng; hiện chỉ nói điều đã quan sát |
| Theo dõi | Bảng (4 dưới) / form (5 dưới) / trung tâm thông báo (6 trên) | **Bảng** làm trang chính, form thành ngăn kéo, thông báo thành cột phải | Ba màn là ba phần của một việc |
| Sở thích | Form kèm thẻ tóm tắt (6 dưới) | **Chỉ giữ form** | Thẻ tóm tắt lặp lại đúng nội dung form |
| Cách viết giá | `7,290,000 đ` / `4.29m VND` | **`7.290.000 ₫`**, chỗ hẹp dùng `7,29 tr` | Đúng thói quen người Việt |

## 4. Năm màn chính

### 4.1 Trang chủ `/` (ảnh 3, trên)
- Tiêu đề serif lớn, từ khoá tô nền lime. Ba bộ lọc: từ đâu, khi nào, ngân sách.
- Ba thẻ ảnh lớn: thành phố, giá, ngày. Nhãn "thấp hơn thường lệ X%" chỉ hiện khi đủ 8 ngày lịch sử.
- Dải dưới: thay "Two countries, one trip" bằng **vé Tết 2027** (đang vào mùa và đã có logic).

### 4.2 Khám phá `/explore` (ảnh 1)
- Trái là danh sách thẻ ảnh, phải là bản đồ có giá. Rê vào thẻ thì ghim sáng lên và ngược lại.
- Lọc: điểm đi, tháng, ngân sách, bay thẳng, cuối tuần. Bộ lọc nằm trên URL để chia sẻ được.
- Mobile: danh sách trước, bản đồ mở bằng nút.
- **Bản đồ dùng SVG tự vẽ.** Concept đang ghi "South China Sea". Bản cho người Việt cần ghi **Biển Đông** và thể hiện Hoàng Sa, Trường Sa; đây là điểm nhạy cảm pháp lý, nên rà soát trước khi ra mắt.

### 4.3 Trang tuyến `/route/HAN-NRT` (ảnh 3 dưới + 4 trên)
Màn quan trọng nhất, đọc từ trên xuống:
1. Ảnh điểm đến, tuyến, giá thấp nhất, cập nhật lúc nào.
2. Khối nhận định: *Giá tốt / Bình thường / Đang cao / Chưa đủ dữ liệu*, kèm lý do.
3. Lịch giá 90 ngày. Ngày chưa quét ghi rõ "chưa có giá".
4. Các chuyến của ngày đã chọn, có ô tính thêm hành lý 20kg.
5. Lịch sử giá, nút "Theo dõi giá này".

### 4.4 Theo dõi `/watch` (ảnh 4 dưới + 5 dưới + 6 trên)
- Bảng: tuyến, giá hiện tại, giá mục tiêu, xu hướng, trạng thái. Cột phải là thông báo gần đây.
- Tạo cảnh báo trong ngăn kéo: tuyến, khoảng ngày, giá mục tiêu (gợi ý sẵn theo giá đã thấy), kênh nhận.
- "Đã lưu" thành một tab ở đây.

### 4.5 Tài khoản `/account` (ảnh 6, dưới)
- Sân bay nhà, số điểm dừng, vùng yêu thích, ngân sách, chấp nhận tự nối chuyến: database đã có cột.
- Sân bay lân cận, hành lý mặc định, thời gian nối tối thiểu: cần thêm cột.
- Bỏ chọn hạng ghế, vì hệ thống chỉ quét phổ thông. Tiền tệ và ngôn ngữ chuyển từ menu vào đây.

### 4.6 Trang cũ đi đâu

| Trang | Xử lý |
|---|---|
| `/deals`, `/search` | Chuyển hướng sang `/explore`, giữ bộ lọc |
| `/calendar` | Chuyển hướng sang `/route` |
| `/advisor` | Phần ngân sách vào `/explore`, phần chi phí lưu trú vào trang chi tiết |
| `/deals/:id` | Giữ URL, dùng lại các khối của trang tuyến |
| `/saved` | Thành tab trong `/watch` |
| `/tet-2027` | Giữ, dùng bố cục "trước / cao điểm / sau" của ảnh 8 dưới |
| `/metrics` | Giữ làm trang nội bộ, bỏ khỏi menu |

## 5. Tính năng: làm ngay hay hoãn

| Tính năng | Quyết định | Điều kiện |
|---|---|---|
| Bản đồ giá, lọc ngân sách, cuối tuần | Làm ngay | Pipeline chạy lại |
| Nhận định giá | Làm ngay | Từ 8 ngày lịch sử, thiếu thì nói thiếu |
| Lịch giá 90 ngày | Làm, dữ liệu thưa | Khoảng 26 ngày đi mỗi tuyến |
| Cảnh báo giá | Làm ngay | Xác nhận khoá gửi mail/Telegram; không thấy trong GitHub secrets hồi 03/12 |
| Ma trận ngày đi × ngày về | Hoãn | Xem phép tính bên dưới |
| **Route Lab** (ảnh 2) | Hoãn, làm sau cùng | Hệ thống không quét chặng xuất phát từ nước ngoài như BKK→NRT |
| Dự báo giá | Hoãn | Phải thắng mốc so sánh đơn giản khi kiểm thử ngược |
| Bảng giá 12 tháng theo mùa | Hoãn | Lịch sử mới có từ tháng 10/2026 |
| Chuyến hai nước, giá gồm khách sạn | Bỏ khỏi đợt này | Không có giá chặng ghép; giá khách sạn chỉ là giả định |

**Phép tính quét.** Công suất hiện tại khoảng 216 lượt/ngày (80 lượt × 2,7 lần).
- Lịch 26 ngày cho 24 tuyến, làm mới mỗi 48 giờ: khoảng 312 lượt/ngày. Cần tăng nhẹ, hoặc bắt đầu với 16 tuyến (208 lượt/ngày).
- Ma trận 14 × 9 cho 24 tuyến: khoảng 1.500 lượt/ngày, gấp 7 lần công suất.

**Lưu ý về Route Lab.** Concept ghi tiết kiệm 2.100.000 ₫, nhưng con số này chưa trừ hành lý mua hai lần và rủi ro lỡ chuyến. Nó còn ghi "round trip" trong khi chỉ cộng hai chặng một chiều. Khi làm phải so tổng chi phí cùng loại hành trình.

## 6. Hệ thống thiết kế

| Token | Giá trị | Dùng cho |
|---|---|---|
| `canvas` | `#F8F8F4` | Nền trang |
| `surface` | `#FFFFFF` | Thẻ, ô nhập |
| `forest` | `#083C34` | Nút chính, khối nhận định, tiêu đề |
| `lime` | `#D0F864` | Nền của giá tốt, ngày rẻ nhất, mục đang chọn |

- **Không dùng lime làm chữ trên nền sáng.** Tương phản chỉ khoảng 1,15:1. Chữ xanh đậm trên nền lime đạt khoảng 9,6:1.
- **Lime chỉ mang một nghĩa: "giá tốt" hoặc "đang chọn".** Concept rải lime cả ở giá thường, làm mất tín hiệu.
- **Tiêu đề dùng Newsreader, nội dung dùng Be Vietnam Pro.** Cả hai có bộ chữ tiếng Việt; DM Serif Display và Instrument Serif thì không. Font phải tự host vì CSP đang chặn Google Fonts.
- **Ảnh:** cần khoảng 25 ảnh thật có giấy phép, tự host. Đây là yếu tố quyết định lớn nhất về "đẹp".
- **Component lõi:** `PriceTag`, `DestinationCard`, `PriceVerdict`, `FareCalendar`, `FlightRow`, `RouteMap`, `FilterBar`, `WatchRow`, `Freshness`.

## 7. Thứ tự thực hiện

| Bước | Nội dung | Xong khi |
|---|---|---|
| **0. Cứu production** | Push `main` (kèm sửa `getPriceHistory`, xử lý mất nguồn, gộp cảnh báo); thêm `TRAVELPAYOUTS_TOKEN`; sau đó mới chạy migration `20261207000100` và deploy functions; tạm dừng AI Factory trên repo này | 3 lần quét liên tiếp ≥ 150 giá, smoke xanh, biểu đồ có dữ liệu tháng 12 |
| **1. Nền thiết kế** | Token, font, header, component lõi, ảnh | Không còn màu viết cứng trong component mới; đạt WCAG AA |
| **2. Trang tuyến** | Mục 4.3 | Một người mới trả lời được "nên mua chưa" trong 10 giây |
| **3. Trang chủ và Khám phá** | Mục 4.1, 4.2, chuyển hướng trang cũ | Không trang nào trống khi có dữ liệu; link cũ vẫn chạy |
| **4. Theo dõi và Tài khoản** | Mục 4.4, 4.5 | Tạo, nhận và huỷ được cảnh báo thật trên production |
| **5. Ghép chặng** | Quét thêm chặng BKK, SIN, TPE → Nhật, Hàn | Có giá thật cho cả hai chặng, đã cộng hành lý |

Mỗi bước một nhánh, một PR. Trang tuyến làm trước trang chủ vì đó là nơi người dùng ra quyết định, và nó tạo ra phần lớn component mà hai trang kia dùng lại.

**Rủi ro chính**
- Google đổi định dạng lần nữa. Cần test bằng trang mẫu và cảnh báo khi số giá giảm mạnh. Lần này nguồn hỏng nhiều ngày mà vẫn có lượt báo "success" với 3–4 giá.
- Google không còn phục vụ máy chủ GitHub. Travelpayouts phải là nguồn chính, không phải nguồn phụ.
- Deploy functions mới khi chưa có nguồn sẽ làm web trống, vì bản mới ẩn mọi giá cũ hơn 48 giờ.
- AI Factory commit song song sẽ gây xung đột lớn khi đang refactor.

## 8. Cần bạn quyết

1. **Push 115 commit?** Đề xuất: có, sau khi review phần migration và functions.
2. **Tên:** giữ `farely` (đề xuất) hay đổi sang `elsewhere`?
3. **Ảnh:** dùng ảnh trong concept (nếu bạn có quyền), hay tìm ảnh miễn phí có giấy phép?
4. **Ai làm:** tôi hay Codex? Đề xuất tôi làm bước 0–2 để chốt khuôn mẫu, Codex làm theo ở bước 3–4.
