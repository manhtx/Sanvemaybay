# Route Lab: ghép chặng có điểm dừng giữa, có nên làm không?

Ngày 21/12/2026. Nguồn: ảnh concept "elsewhere" (Route Lab), code `main` (`d6fa7b4`), dữ liệu production.

## 1. Kết luận ngắn

**Có giá trị, nhưng không làm như ảnh concept.** Ảnh so sánh hai thứ không cùng loại: "Direct 7.290.000 ₫" là giá khứ hồi, còn "Smart connection 5.190.000 ₫" là tổng hai vé một chiều (1.490.000 + 3.700.000). Vì vậy con số "tiết kiệm 2.100.000 ₫" không đúng. Phải so tổng chi phí thật cùng loại hành trình, kể cả hành lý và rủi ro.

## 2. Ảnh concept đang sai ở đâu

| Vấn đề | Chi tiết |
|---|---|
| So khứ hồi với một chiều | Tổng 5.190.000 là hai chiều đi, không phải khứ hồi. Phải ghép cả chiều về. |
| Chưa tính hành lý | Vé tách có thể cần mua hành lý ký gửi cho từng vé. |
| Chưa tính đi lại giữa sân bay | Bangkok có hai sân bay (BKK, DMK). |
| Thời gian | Hành trình 12h40 so với 5h35 bay thẳng: thêm 7 giờ. Concept không nói rõ. |
| Rủi ro vé tách | Hãng không bảo vệ chặng sau nếu chuyến đầu trễ. Phải tự làm thủ tục lại, có thể lỡ chuyến và mất tiền. |
| Thủ tục nhập cảnh | Có điểm dừng ở Thái Lan thì phải kiểm tra yêu cầu visa quá cảnh. Tôi chưa xác minh yêu cầu hiện hành với hộ chiếu Việt Nam. |

## 3. Dữ liệu hiện có không đủ để làm

- Toàn bộ 120 giá trong mẫu production đều là **khứ hồi**, không có giá một chiều.
- Không thể ghép chặng HAN→BKK với BKK→NRT từ dữ liệu hiện có, vì không có giá từng chặng.
- Logic ghép chặng đã có trong `src/app/domain/searchSelfTransfer.ts` và `routeOptimization.ts`, nhưng **không có màn hình nào dùng** (0 chỗ import trong UI). Code này là khung chưa có dữ liệu.
- Ngưỡng nối chuyến tối thiểu hiện là 120 phút.

## 4. Lợi ích thật (khi làm đúng)

- Có thể rẻ hơn đáng kể trên một số tuyến châu Á có hãng giá rẻ nối qua trung tâm trung chuyển. Chưa có số liệu để nói mức nào.
- Người dùng hiểu được vì sao giá "bay thẳng" cao: vì lịch bay hoặc hãng.

## 5. Điều kiện để làm

1. **Có giá một chiều** cho từng chặng, lấy từ nguồn có điều khoản cho phép. Đây là điều kiện bắt buộc.
2. **So sánh cùng loại:** tổng một chiều hoặc tổng khứ hồi, đã cộng hành lý ký gửi và chi phí đi lại giữa sân bay.
3. **Hiển thị rủi ro rõ ràng:** "Vé tách, không được bảo vệ chặng sau", kèm thời gian nối tối thiểu. Không ẩn nhãn này.
4. **Chỉ hiện khi tiết kiệm sau khi đã trừ mọi chi phí.** Ngưỡng tối thiểu do bạn quyết (ví dụ ≥ 15% và ≥ 500.000 ₫).
5. **Kiểm tra quá cảnh:** liên kết với nguồn yêu cầu nhập cảnh chính thức, không tự suy đoán.

## 6. Đề xuất thứ tự

1. Thêm thu thập giá một chiều cho các tuyến ưu tiên (HAN, SGN, DAD với BKK, SIN, KUL, ICN, NRT). Kiểm tra điều khoản nguồn trước.
2. Chạy thử ghép chặng ở chế độ nội bộ (không hiện cho người dùng). So với bay thẳng cùng ngày, ghi tỉ lệ thật sự rẻ hơn.
3. Nếu tỉ lệ đủ tốt, làm màn hình Route Lab với nhãn rủi ro như mục 5.
4. Nếu không, giữ lại dưới dạng "chuyến có điểm dừng" trong trang tuyến, không làm như một tính năng riêng.

## 7. Điều cần bạn quyết

- Ngưỡng tiết kiệm tối thiểu để hiển thị.
- Có chấp nhận vé tách trong sản phẩm không (đề xuất: có, nhưng nhãn rõ ràng và không đứng đầu danh sách).
