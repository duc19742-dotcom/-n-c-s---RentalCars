# Chức năng và giới hạn

## Vai trò

Một tài khoản khách có thể đăng ký thêm làm chủ xe. Chủ xe chỉ quản lý xe và đơn của mình. Nhân viên duyệt giấy phép lái xe, đối soát tiền và trả lời hỗ trợ. Quản trị làm được mọi việc của nhân viên, thêm duyệt chủ xe, duyệt xe, chi tiền cho chủ xe, quản lý tài khoản.

## Khách thuê

- **Tìm xe**: theo thành phố và ngày giờ, lọc theo hãng, số chỗ, giá, hộp số, nhiên liệu; sắp xếp theo giá, sao, số chuyến; xem trên bản đồ; lưu xe yêu thích.
- **Trang xe**: ảnh, lịch trống, phụ phí, giấy tờ cần có, chính sách hủy, đánh giá, trang riêng của chủ xe, xe tương tự.
- **Đặt xe ba bước**: lịch và nơi nhận, giấy tờ, thanh toán. Tự đến lấy hoặc giao tận nơi tính theo km. Đăng nhập giữa chừng không mất thông tin.
- **Thanh toán**: quét mã VietQR, trả trước 30% hoặc trả hết. Có nút giả lập tiền về khi trình diễn.
- **Trong chuyến**: nhắn tin với chủ xe, xem liên hệ sau khi xác nhận, xác nhận biên bản, xin gia hạn, hủy và biết ngay số tiền được hoàn, in hợp đồng, đánh giá.

## Chủ xe

- Đăng ký, đăng xe kèm giấy tờ và vị trí trên bản đồ, đặt giá thường, cuối tuần, ngày lễ.
- Nhận hoặc từ chối đơn, bật đặt nhanh, chặn ngày trên lịch, tạo mã ưu đãi.
- Lập biên bản giao và nhận xe có ảnh; phí trễ và phí vượt km tính sẵn.
- Xem thu nhập, khoản đang chờ và lịch sử chi trả.

## Nhân viên và quản trị

- Việc hôm nay: xe cần giao, cần nhận, hàng chờ cần xử lý.
- Duyệt giấy phép, chủ xe, xe; đối soát tiền vào, hoàn tiền, chi tiền cho chủ xe theo từng khoản hoặc nhiều khoản một lần.
- Trả lời hỗ trợ và khiếu nại; xem hợp đồng; quản lý xe, khách hàng, nhân viên.
- Cảnh báo giao dịch bất thường và giấy tờ dùng lại.
- Bản đồ xe đang chạy, vùng theo dõi, hành trình GPS từ điện thoại.

## Mức phí đang áp dụng

| Khoản | Mức |
| --- | --- |
| Trả trước để giữ xe | 30% tiền thuê, hoặc trả hết |
| Hoa hồng của sàn | 10% tiền thuê, trừ khi chi cho chủ xe |
| Giao xe tận nơi | 15.000 ₫/km, tối thiểu 50.000 ₫, tối đa 20 km |
| Trả trễ | Dưới 30 phút miễn phí; sau đó 70.000 ₫/giờ; từ 5 giờ tính một ngày |
| Hủy trong 60 phút sau khi thanh toán | Hoàn đủ |
| Hủy trước 7 ngày | Giữ 10% tiền giữ chỗ |
| Hủy trước 2 đến 7 ngày | Giữ 50% tiền giữ chỗ |
| Hủy dưới 2 ngày, hoặc không đến nhận | Giữ toàn bộ tiền giữ chỗ |
| Chủ xe hủy | Khách được hoàn đủ |

Chủ xe có thể đặt mức phí giao xe và phí trễ riêng cho từng xe. Mức chung sửa ở `RentalPolicy` trong `appsettings.json`.

## Giới hạn

- Chỉ có xe tự lái, tối đa 9 chỗ. Một chuyến tối đa 90 ngày.
- Tiền chưa tự về từ ngân hàng thật: hệ thống có sẵn đường nhận báo có, nhưng chưa nối với tài khoản nào. Khi trình diễn dùng nút giả lập hoặc nhân viên đối soát tay.
- Hoàn tiền và chi tiền là chuyển khoản tay rồi ghi mã giao dịch vào web.
- Điện thoại chỉ gửi được GPS khi trang mở bằng HTTPS hoặc trên chính máy chạy web, và cần giữ màn hình bật.
- Một số danh sách quản trị hiện tối đa 100 đến 200 bản ghi gần nhất.
- Thư có thể gửi lặp khi mất mạng đúng lúc gửi; thông báo trên web luôn đúng.
