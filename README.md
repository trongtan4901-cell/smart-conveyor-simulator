# Smart Conveyor PLC Lab V3.0

Bản V3 viết lại mô hình điều khiển để tránh lỗi motor băng tải tắt ngay sau khi sản phẩm rời cảm biến đầu vào. Giao diện và mô hình dùng chung một trạng thái PLC; Ladder, đèn motor và I/O đều được render từ trạng thái đó.

## Cài đặt lên GitHub Pages

1. Giải nén ZIP.
2. Trong repo GitHub, thay thế bốn file ở thư mục gốc: `index.html`, `style.css`, `app.js`, `README.md`.
3. Commit lên nhánh `main`.
4. Trong Settings → Pages, nguồn deploy phải là `Deploy from a branch`, branch `main`, folder `/(root)`.
5. Chờ workflow `pages-build-deployment` hoàn tất màu xanh, sau đó tải lại website.

## Điều khiển

- **START SYSTEM**: bật bit chạy M0.0 nếu không có E-Stop/lỗi đang chốt.
- **STOP SYSTEM**: dừng bình thường, tắt tất cả output và yêu cầu jog thủ công.
- **EMERGENCY STOP**: chốt E-Stop, dừng ngay toàn bộ output.
- **RESET**: xóa E-Stop/lỗi, sản phẩm và bộ đếm; hệ thống trở về STOPPED/AUTO.
- **MODE**: chuyển AUTO/MANUAL khi hệ thống đang STOPPED và không có safety latch.
- **ADD PRODUCT**: đưa sản phẩm vào đầu BT1; tối đa 8 sản phẩm, có kiểm tra khoảng cách đầu vào.
- **AUTO**: L1–L3 tự kích hoạt theo vị trí sản phẩm. BT2–BT4 được khởi động bởi cảm biến upstream và tự duy trì khi băng tải tương ứng còn sản phẩm.
- **MANUAL**: cho phép bật/tắt I0.0–I0.2 và jog riêng Q0.0–Q0.3. Phải START trước khi jog motor.

## Mô hình điều khiển

Một chu kỳ quét theo thứ tự: lấy mẫu input → tính logic → cập nhật output → mô phỏng chuyển động sản phẩm → cập nhật HMI.

Trong AUTO:

- `Q0.0 = M0.0` (BT1 là băng tải cấp liệu).
- `Q0.1 = M0.0 AND (L1 OR BT2_OCCUPIED)`.
- `Q0.2 = M0.0 AND (L2 OR BT3_OCCUPIED)`.
- `Q0.3 = M0.0 AND (L3 OR BT4_OCCUPIED)`.

Điều kiện `BTx_OCCUPIED` tạo mạch tự duy trì mô phỏng: motor không tắt khi sản phẩm vừa rời cảm biến L1/L2/L3 để đi vào băng tải nhận. Việc chuyển băng còn yêu cầu motor băng tải nhận đang ON và vùng đầu vào băng tải nhận đủ khoảng trống.

Mỗi sản phẩm có vị trí chuẩn hóa 0–1 trên một trong bốn băng tải. Mô hình giữ khoảng cách tối thiểu giữa các sản phẩm, chặn chuyển băng nếu đầu vào bị chiếm, và phát hiện kẹt nếu một sản phẩm chờ chuyển băng quá 10 giây. BT4 đưa sản phẩm ra khỏi dây chuyền và tăng bộ đếm hoàn thành.

## Kiểm thử đã thực hiện

Bản phát hành được kiểm tra cú pháp JavaScript và kiểm thử mô hình bằng Node.js cho các tình huống: khởi động/dừng, chạy sản phẩm qua đủ bốn băng tải, tự duy trì output sau khi rời cảm biến, chặn E-Stop, RESET, chuyển MANUAL và jog motor. Đây là kiểm thử mô hình logic, không thay thế kiểm thử đầy đủ trên mọi trình duyệt/thiết bị.

## Giới hạn an toàn

Đây là mô phỏng giáo dục chạy trong trình duyệt, không phải PLC công nghiệp, không có mạch E-Stop an toàn được chứng nhận và không được dùng để điều khiển máy móc thật. Chu kỳ quét phụ thuộc lịch chạy của trình duyệt; các thông số tốc độ/khoảng cách chỉ là mô hình minh họa.
