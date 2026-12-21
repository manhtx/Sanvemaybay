# Farely: những gì chưa sẵn sàng để dùng thật

Ngày 21/12/2026. Đo trên production (`farely-mh.vercel.app`, project `yefbpmqfsstcaeqfrmyn`) và trạng thái repo `main` (`4ca281b`).

## 1. Số liệu hiện tại

| Hạng mục | Giá trị | Nhận xét |
|---|---|---|
| Giá quan sát | 864 | Mẫu 120 giá đầu: 25 tuyến, tuổi 23–43 phút |
| Nguồn | 100% Travelpayouts (Aviasales) | Không còn nguồn dự phòng |
| Hãng trong mẫu | VJ 54, AK 18, 9G 10, VU 10, OD 5, IT 4 | Vietnam Airlines, Bamboo chưa thấy trong mẫu |
| Bay thẳng | 114 / 120 | Phần lớn là hãng giá rẻ, phí hành lý thường là ước tính |
| Tuyến HAN–BKK | 32 giá | Tuyến có nhu cầu cao, mẫu còn mỏng |
| Số tuyến xuất hiện | 25 trong mẫu | Chưa đủ tuyến cho trang Khám phá và Tết |
| Database | CPU 3%, RAM 51%, đĩa 22% | Ổn về tài nguyên |
| Backup database | **Không có** ("No backups") | Rủi ro lớn nhất |

## 2. Vấn đề, xếp theo mức độ

### P0: chặn việc đưa cho người dùng thật

1. **Không có backup database.** Project đang ở gói Free, trang project báo "No backups". Mất dữ liệu sẽ mất toàn bộ lịch sử giá, vì app dựa vào lịch sử để kết luận. Cần bật backup, hoặc xuất định kỳ và kiểm tra khôi phục được.
2. **Nhận định "giảm X% so với thường lệ" chưa được kiểm chứng.** Lịch sử giá trộn dữ liệu Google (quét cũ, lúc parser đang hỏng) với Travelpayouts. Ví dụ đang hiện "giảm 33%" cho một vé SGN–MEL 14,5 triệu. Đây là lời hứa cốt lõi của sản phẩm, và chưa có bằng chứng nó đúng. Cần backtest: với mỗi tuyến, nhận định hôm nay có đoán đúng giá vài ngày sau không.
3. **Cảnh báo email chưa bật.** `VITE_ALERT_EMAILS=off`, và chưa xác nhận `RESEND_API_KEY`, `UNSUBSCRIBE_SECRET`. Người theo dõi giá chỉ thấy tin khi mở web, nên giá trị "báo khi giá giảm" chưa tồn tại thật.
4. **Phụ thuộc một nguồn, và nguồn đó là dữ liệu cache.** Travelpayouts trả giá đã cache, không phải giá đặt chỗ thời gian thực. Trang đã ghi "kiểm tra khi đặt", nhưng cần kiểm tra thực tế xem giá mở trên Aviasales có khớp giá trên Farely không, và tỉ lệ lệch.
5. **Marker liên kết đối tác chưa kiểm chứng.** `TRAVELPAYOUTS_MARKER` chưa có trong danh sách biến GitHub, nên liên kết có thể không được ghi nhận hoa hồng. Cần xác nhận trước khi nói với người dùng về "liên kết đối tác".
6. **Quyền và tên dự án.** Project production đặt tên `flycheap-staging` và thuộc tài khoản `manhgiaythethao@gmail.com`. Project `Sanvemaybay` cùng tài khoản đang bị tạm dừng. Cần thống nhất: ai là chủ, tên gì, cái nào là production, và ai có quyền khôi phục.
7. **AI Factory vẫn commit thẳng vào `main`** (ví dụ commit `ea391d8` ngày 18/12). Mỗi commit tự động có thể ghi đè hoặc phá giao diện đã kiểm thử. Cần dừng hoặc chuyển sang nhánh riêng.

### P1: làm được nhưng sản phẩm sẽ kém

8. **Lịch giá thưa.** Trang tuyến và lịch tháng có nhiều ô trống vì mỗi tuyến chỉ có vài ngày được quét. Người dùng sẽ thấy trang "trống" và rời đi. Cần lưới quét dày hơn cho các tuyến ưu tiên, và ghi rõ ngày nào chưa có giá.
9. **Trang Tết và tuyến nội địa mỏng.** Nhiều tuyến Tết chưa có giá trong khoảng 25/01–20/02/2027. Cần kiểm tra từng tuyến trước khi quảng bá trang này.
10. **Tiếng Anh chưa đồng đều.** Các trang mới đã có song ngữ, nhưng trang Metrics và một số thông báo lỗi vẫn chủ yếu tiếng Việt. Không ảnh hưởng người dùng Việt, nhưng cần một lượt rà.
11. **Pháp lý chưa cập nhật.** Trang Quyền riêng tư và Điều khoản viết cho bản cũ (có Telegram, có "deal", có "tặng"). Cần rà lại theo tính năng hiện tại và `docs/factory/LEGAL_REVIEW.md`.
12. **Bản đồ.** Bản đồ chỉ vẽ Đông Nam Á và Đông Bắc Á. Các điểm châu Âu, Mỹ, Úc đi vào danh sách "Xa hơn". Cần quyết định có mở rộng bản đồ không hay bỏ hẳn.
13. **Kiểm thử thị giác chưa đầy đủ.** Đã có e2e không tràn ngang ở 6 độ rộng, nhưng chưa rà từng trang trên màn hình thật, chưa chạy axe để kiểm tra truy cập.
14. **Kho tài liệu quá lớn.** `docs/` và `.flycheap/` còn hơn 50.000 dòng. Phần lớn không còn đúng và làm người mới khó vào.

### P2: nên làm sau khi ra mắt

15. Dự báo giá, Route Lab, ghép chặng, giá khách sạn: đã hoãn có chủ đích.
16. Đo lường người dùng thật: trang `/metrics` có, nhưng chưa có mục tiêu để đánh giá.
17. Uptime monitor bên ngoài, không chỉ smoke trong GitHub Actions.

## 3. Kế hoạch

### Giai đoạn A: an toàn dữ liệu và quyền (1–2 ngày)
- Bật backup cho project production, hoặc xuất định kỳ và thử khôi phục một lần. (Cần chủ tài khoản thao tác.)
- Chốt project nào là production, đổi tên `flycheap-staging` cho đúng, ghi vào `.flycheap/` một nguồn sự thật duy nhất.
- Dừng AI Factory trên `main`.
- Xác nhận `TRAVELPAYOUTS_MARKER`, và kiểm tra một liên kết đặt vé thật.

### Giai đoạn B: kiểm chứng lời hứa (3–5 ngày)
- Backtest nhận định "giá tốt / bình thường / cao": với mỗi tuyến, dự đoán hôm nay rồi đối chiếu sau 3, 7 ngày. Đặt ngưỡng: chỉ hiện nhận định khi độ đúng vượt mốc so với "luôn bình thường". Nếu không vượt, bỏ nhãn "giảm X%" và chỉ hiện giá kèm khoảng thường thấy.
- So giá Farely với giá mở trên Aviasales ở 20 điểm ngẫu nhiên. Ghi tỉ lệ lệch.
- Đưa Vietnam Airlines và Bamboo vào mẫu, hoặc ghi rõ hiện không có.

### Giai đoạn C: đủ dữ liệu để người dùng tin (3–5 ngày)
- Tăng lưới quét cho ~15 tuyến ưu tiên (xem `docs/UI_REFACTOR_PLAN.md` mục 5: 208 lượt/ngày là ngân sách hiện tại).
- Kiểm tra từng tuyến Tết; tuyến không có giá thì ẩn khỏi trang Tết, không để trống.
- Hiển thị rõ ngày nào chưa có giá.

### Giai đoạn D: bật thông báo và pháp lý (2–3 ngày)
- Cấu hình Resend, đặt `VITE_ALERT_EMAILS=on`, và thử một vòng: đăng ký, nhận mail xác nhận, nhận tin khi giá chạm mức, huỷ đăng ký.
- Rà Quyền riêng tư và Điều khoản theo tính năng thật.

### Giai đoạn E: rà soát trước khi mở (2 ngày)
- Chụp và xem tay từng trang ở 375, 768, 1280 px, cả tiếng Việt và tiếng Anh.
- Chạy axe trên 8 trang chính, sửa lỗi nghiêm trọng.
- Giữ bộ kiểm thử hiện tại xanh, thêm kiểm thử cho backtest và luồng thông báo.

### Tiêu chí "sẵn sàng dùng thật"
1. Có backup đã thử khôi phục.
2. Nhận định giá có bằng chứng đúng hơn mốc đơn giản, hoặc đã bị gỡ.
3. Thông báo email gửi và huỷ được, đã thử với tài khoản thật.
4. Tuyến chính (HAN, SGN, DAD với BKK, SIN, ICN, KUL) có giá mới trong 48 giờ.
5. Smoke production xanh, không issue incident nào mở trong 7 ngày.
6. Tài liệu trỏ đúng production và đúng tên project.

## 4. Việc cần bạn quyết
- Chấp nhận bỏ nhãn "giảm X%" nếu backtest không đạt, hay giữ và chấp nhận rủi ro?
- Ai sở hữu project production, và có tiếp tục dùng tài khoản `manhgiaythethao@gmail.com` không?
- Bản đồ mở rộng ra toàn thế giới, hay giữ Đông Á?
