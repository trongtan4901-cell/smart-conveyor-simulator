# Smart Conveyor PLC Lab V3.3

Mô phỏng giáo dục PLC điều khiển dây chuyền bốn băng tải BT1–BT4, ba cảm biến L1–L3, ngõ vào/ngõ ra, Ladder Monitor và lịch sử sự kiện. Chạy trực tiếp trong trình duyệt, không cần cài thư viện.

## Cập nhật V3.3

- Vẽ điều kiện OR của BT2–BT4 thành hai nhánh Ladder song song thực tế hơn; các điều kiện AND vẫn thể hiện nối tiếp.
- Thêm chỉnh tốc độ mô phỏng 0.5× / 1.0× / 1.5× / 2.0×. Tốc độ chu kỳ quét PLC vẫn giữ 100 ms; chỉ tốc độ di chuyển sản phẩm thay đổi.
- Đồng bộ lựa chọn tốc độ với trạng thái mô hình và API kiểm thử `PLC_LAB.setSpeed()`.
- Giữ nguyên logic an toàn mô phỏng, chặn chuyển băng khi vùng nhận không trống, giới hạn 8 sản phẩm và phát hiện kẹt.
- Cải thiện bố cục công cụ điều khiển trên màn hình điện thoại.
- Thêm hướng dẫn thao tác MANUAL ngay trên Operator Panel: START chỉ bật RUN memory; người vận hành cần dùng các nút JOG Q0.x để bật motor riêng.
- Nới vùng chạm của cảm biến trên mobile, hỗ trợ touch-action và trạng thái focus rõ hơn.

## Triển khai GitHub Pages

1. Giải nén ZIP.
2. Tải lên và ghi đè bốn file `index.html`, `style.css`, `app.js`, `README.md` ở thư mục gốc repository (không tải nguyên ZIP thay cho các file nguồn).
3. Commit lên nhánh `main`.
4. Trong Settings → Pages, chọn `Deploy from a branch`, branch `main`, folder `/(root)`.
5. Đợi workflow Pages hoàn tất, sau đó tải lại website. Nếu trình duyệt giữ bản cũ, tải lại mạnh hoặc mở tab ẩn danh.

## Điều khiển

- **START SYSTEM**: bật bit chạy M0.0 khi không có E-Stop/lỗi đang chốt.
- **STOP SYSTEM**: dừng bình thường, tắt output; sản phẩm còn trên băng tải và có thể chạy tiếp sau START.
- **EMERGENCY STOP**: chốt E-Stop và ép toàn bộ output OFF.
- **RESET**: xóa E-Stop/lỗi, sản phẩm và bộ đếm phiên; hệ thống về STOPPED/AUTO. Tốc độ mô phỏng được giữ nguyên.
- **MODE**: chuyển AUTO/MANUAL khi STOPPED và không có safety latch.
- **ADD PRODUCT**: nạp sản phẩm vào đầu BT1; tối đa 8 sản phẩm và có kiểm tra khoảng trống đầu vào.
- **SIM SPEED**: điều chỉnh tốc độ di chuyển sản phẩm; không thay đổi chu kỳ quét PLC 100 ms.
- **MANUAL**: bật/tắt I0.0–I0.2 bằng thẻ cảm biến; START bật RUN memory nhưng không tự chạy motor; sau START dùng nút JOG Q0.0–Q0.3 để bật/tắt từng motor.

## Mô hình điều khiển AUTO

- `Q0.0 = M0.0`
- `Q0.1 = M0.0 AND (L1 OR BT2_OCCUPIED)`
- `Q0.2 = M0.0 AND (L2 OR BT3_OCCUPIED)`
- `Q0.3 = M0.0 AND (L3 OR BT4_OCCUPIED)`

`BTx_OCCUPIED` mô phỏng mạch tự duy trì: motor tiếp tục chạy khi sản phẩm đã rời cảm biến upstream nhưng vẫn còn trên băng tải nhận. Sản phẩm chỉ chuyển băng khi băng nhận đang chạy và vùng đầu vào đủ trống. BT4 đưa sản phẩm ra khỏi dây chuyền và tăng bộ đếm hoàn thành.

Chu kỳ quét: lấy mẫu input → tính logic → cập nhật output → mô phỏng chuyển động → cập nhật HMI. Mỗi sản phẩm có vị trí chuẩn hóa 0–1 trên từng băng tải. Bộ điều khiển duy trì khoảng cách tối thiểu, giới hạn số sản phẩm và phát hiện kẹt chuyển băng sau 10 giây.

## Kiểm thử

Chạy kiểm thử mô hình bằng Node.js:

```bash
node tests/model.test.js
```

Bộ kiểm thử bao gồm: hoàn thành một sản phẩm qua đủ bốn băng tải, tốc độ mô phỏng, nhánh OR trong Ladder, E-Stop/RESET, MANUAL jog và phát hiện kẹt khi băng nhận không chạy.

## Giới hạn an toàn

Đây là mô phỏng giáo dục chạy trong trình duyệt, không phải PLC công nghiệp. E-Stop ở đây chỉ là logic phần mềm, không phải mạch dừng khẩn cấp được chứng nhận và tuyệt đối không dùng để điều khiển máy móc thật. Chu kỳ quét phụ thuộc lịch chạy của trình duyệt.
