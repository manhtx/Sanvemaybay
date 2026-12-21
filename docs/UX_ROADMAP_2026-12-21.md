# Farely: việc còn lại để sản phẩm có giá trị cho người dùng

Ngày 21/12/2026. Dựa trên production và các ảnh chụp bạn gửi.

## Đã xử lý trong đợt này
- Giá Tết: lỗi thật nằm ở worker, chỉ hỏi 3 tháng đầu nên bỏ qua tháng Tết. Đã sửa; SGN→HAN có 9 giá trong khoảng Tết.
- Biểu đồ giá: gộp dữ liệu snapshot mới nhất.
- Thông báo email: đã gửi được tới chủ tài khoản Resend.
- Điểm đến toàn thế giới: 96 tuyến mới; một số điểm đã có giá, nhiều điểm đang chờ các lượt quét.

## Nguyên nhân còn thiếu giá
1. **Chỉ một nguồn giá (Travelpayouts).** Nguồn Google đã chết với máy GitHub. Không có kế hoạch dự phòng.
2. **Lưới quét mỏng.** Mỗi lượt quét chỉ 40 tuyến trên 174 tuyến, nên một tuyến chỉ được cập nhật vài lượt mỗi ngày.
3. **Một số tuyến không có dữ liệu trong cache của Travelpayouts.** Tuyến ít khách sẽ luôn trống. Trang phải nói rõ "chưa có giá", không làm như thể đã kiểm tra.

## Việc nên làm theo thứ tự
### Ưu tiên cao (ảnh hưởng trực tiếp đến người dùng)
- **Tăng độ phủ giá:** đưa mọi tuyến đang bật vào lượt quét định kỳ (ví dụ mỗi 2 giờ thay vì 40 tuyến mỗi lượt); theo dõi tỉ lệ tuyến có giá mỗi ngày.
- **Trang tuyến trống:** thay "Chưa có giá" bằng gợi ý cụ thể: đặt cảnh báo, hoặc xem tuyến tương tự có giá.
- **Tài khoản và cảnh báo:** kiểm tra toàn bộ luồng với tài khoản thật (đăng ký, xác nhận email, tạo cảnh báo, nhận tin). Cần bạn đăng nhập một lần; tôi không có mật khẩu.
- **Tên miền gửi mail:** cần để gửi tới người dùng khác (xem mục dưới).

### Ưu tiên trung bình (giá trị cho người dùng)
- **Trang chủ:** thêm tuyến đang rẻ nhất từ sân bay gần người dùng, dựa trên vị trí hoặc lựa chọn đã lưu.
- **Khám phá:** lưu bộ lọc yêu thích, sắp xếp theo "gần nhất với ngày tôi muốn đi".
- **Theo dõi giá:** gợi ý mức giá mục tiêu dựa trên lịch sử thật, không chỉ bằng phần trăm cố định.
- **Chia sẻ:** nút chia sẻ một tuyến hoặc một ngày kèm giá và thời điểm cập nhật.
- **Ảnh cho 32 thành phố mới:** hiện chỉ có mã sân bay trên nền xanh.

### Ưu tiên thấp (sau khi có người dùng)
- Tài khoản bằng Google, đồng bộ danh sách theo dõi giữa thiết bị.
- Lịch sử giá theo tháng cho 30 ngày gần nhất trên thiết bị di động.
- Đa tiền tệ đầy đủ (đã có quy đổi tham khảo).
- Route Lab (đã nghiên cứu, xem docs/ROUTE_LAB_RESEARCH.md).

## Việc cần bạn quyết hoặc làm
1. **Đăng nhập một lần** trên farely-mh.vercel.app bằng tài khoản thật để tôi kiểm thử luồng cảnh báo đầy đủ.
2. **Tên miền** để gửi email tới người dùng (ví dụ `alerts.tên-miền.com`), sau đó xác minh trong Resend.
3. **Nguồn giá dự phòng:** có muốn đăng ký thêm một nguồn không, dù có chi phí?
4. **Xác thực hai lớp Vercel** (đang nhắc).
