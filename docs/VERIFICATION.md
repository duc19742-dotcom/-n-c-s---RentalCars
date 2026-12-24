# Kết quả kiểm tra ngày 24/12/2026

## Kiểm tra tự động

| Bộ kiểm tra | Kết quả | Nội dung |
| --- | --- | --- |
| `dotnet test backend/RentalCars.Tests` | 103/103 đạt | Tính tiền, trạng thái chuyến, phân quyền qua HTTP, phí hủy, phí trễ, ngày lễ, GPS, cảnh báo rủi ro |
| `node --test scripts/test-frontend.cjs` | 19/19 đạt | Chặn chèn mã HTML, menu theo vai trò, bản nháp đặt xe, mọi lời gọi API khớp với server, mọi liên kết và tệp có thật |
| `npm run test:browser` | Đạt | Mở 35 trang ở cỡ điện thoại, không lỗi JavaScript, không tràn ngang; đặt thử một chuyến ba bước |

Bộ kiểm tra HTTP dùng cơ sở dữ liệu trong bộ nhớ, bộ kiểm tra trình duyệt dùng API giả lập.

## Đã chạy thật trên trình duyệt với SQL Server LocalDB

- Khách chưa đăng nhập chọn xe → đặt ba bước → đăng nhập giữa chừng → gửi giấy phép → thanh toán giả lập → chuyến được xác nhận.
- Nhân viên duyệt giấy phép → chủ xe giao xe → khách xác nhận → gia hạn 4 giờ → trả trễ 2 giờ 39 phút, phí tính sẵn 210.000 ₫ → khách trả thêm và đánh giá → quản trị chi tiền, số tiền khớp.
- Hủy trong 60 phút, hủy trước 22 ngày, chủ xe hủy: tiền hoàn đúng theo bảng phí.
- Trả sớm, giao xe tận nơi tính theo km, nhắn tin hai chiều, xe yêu thích, mã ưu đãi, tự gia hạn phiên đăng nhập.
- Đăng ký chủ xe → bị từ chối → sửa và gửi lại → được duyệt; quản trị tạo xe hộ chủ xe; gửi và trả lời yêu cầu hỗ trợ.
- Khách không xem được hoa hồng, biển số, địa chỉ chính xác trước khi chuyến được xác nhận; người ngoài không mở được chuyến của người khác.
- Tạo database trống, chạy toàn bộ migration rồi nạp dữ liệu mẫu: 28 xe đang mở thuê, đều có ảnh.

## Chưa kiểm tra

- Nhiều người đặt cùng một xe cùng lúc với tải lớn. Hệ thống có khóa dòng để chống đặt trùng nhưng chưa thử tải.
- Gửi thư qua SMTP thật sau lần sửa này, và nhận báo có từ ngân hàng thật.
- GPS trên điện thoại thật.
- Bản Release: thư viện ảnh ImageSharp 4 yêu cầu khóa bản quyền khi build Release. Chạy bằng `dotnet run` và chạy kiểm thử không cần khóa.
