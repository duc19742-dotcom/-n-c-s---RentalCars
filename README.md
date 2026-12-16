# Rental Cars — sàn thuê xe nhiều chủ xe

ASP.NET Core 10 + EF Core SQL Server + HTML/CSS/JavaScript. Giữ kiến trúc Controller → Service → Repository của dự án ban đầu.
Khách đăng ký thuê; chủ xe đăng ký hồ sơ, tự quản lý xe/lịch/đơn của mình; sàn kiểm duyệt, đối soát tiền và thu hoa hồng.

## Tài liệu

- [Hướng dẫn đọc code và luồng từng chức năng](docs/CODE_GUIDE.md)
- [Lộ trình và phạm vi đã triển khai](docs/IMPLEMENTATION.md)
- [Triển khai, cấu hình, sao lưu và nghiệm thu](docs/DEPLOYMENT.md)
- [Kết quả kiểm tra và giới hạn xác nhận](docs/VERIFICATION.md)

## Chạy trên máy phát triển

Cần .NET SDK 10 và SQL Server/SQL Express/LocalDB. Cấu hình `backend/RentalCars.Api/appsettings.Local.json` hoặc biến môi trường. File local đã có trên máy, được Git bỏ qua và không publish.

```powershell
dotnet tool install --global dotnet-ef --version 10.0.5
# Bỏ qua lệnh cài nếu đã có dotnet-ef.
dotnet ef database update --project backend/RentalCars.Api
dotnet run --project backend/RentalCars.Api
```

Mở `http://localhost:5046/` theo profile hiện tại. Trang gốc là trang chủ công khai; đăng nhập tại `/login.html`.
Không có mật khẩu Admin mặc định. Giữ tài khoản quản trị hiện có; database mới cần cấp quyền Admin cho một tài khoản được chỉ định trong môi trường phát triển.

Các trang chính: `/cars.html`, `/host.html`, `/trips.html`, `/trip.html?id=...`, `/admin-marketplace.html`, `/support.html`, `/policies.html`.
Chức năng nâng cao: `/risk-alerts.html` (cảnh báo giao dịch bất thường), `/fleet-map.html` (bản đồ xe, vùng theo dõi), `/tracking.html?bookingId=...` (hành trình), `/tracker.html?bookingId=...` (điện thoại chia sẻ GPS — cần HTTPS). Cấu hình ở mục `FraudDetection` và `Tracking` trong appsettings; xem [CODE_GUIDE](docs/CODE_GUIDE.md) mục 9–10.

## Cập nhật dữ liệu cũ

`dotnet ef database update` áp dụng lần lượt các migration. Không chạy xóa database để cập nhật.

- Email/biển số trùng hoặc quá dài được báo lỗi để xử lý, không tự gộp/xóa.
- Xe cũ chưa có chủ giữ trạng thái Pending. Admin vào Quản lý sàn → Gán xe cũ, chọn chủ đã được duyệt. Chủ xe bổ sung thông số/giấy tờ rồi gửi duyệt lại. Không tự gán xe cho người dùng bất kỳ.
- Hồ sơ GPLX cũ thiếu hạn sử dụng hoặc điều kiện đã đối chiếu phải bổ sung và được duyệt lại trước chuyến mới. Chuyến cũ đang vận hành được giữ lại.
- Sau triển khai thay đổi xác thực, người dùng cần đăng nhập lại; token cũ không có phiên bản sẽ hết hiệu lực.
- Booking cũ có QuoteSnapshot rỗng vẫn dùng API thanh toán/biên bản cũ. Các nút mới không tạo sổ tiền thứ hai cho đơn cũ. Đơn mới dùng chi tiết chuyến và sổ giao dịch mới.
- Lần khởi động sau migration chuyển ảnh GPLX cũ từ thư mục công khai vào App_Data, cập nhật đường dẫn rồi loại bỏ bản công khai. Sao lưu cả database và ảnh trước khi nâng cấp.

## Cấu hình kinh doanh

`RentalPolicy`: hạn giữ chỗ, thời gian vệ sinh, tiền trả trước, hoa hồng, phí giao nhận, phí hủy/no-show và phiên bản chính sách.
`Business`: danh tính đơn vị, liên hệ, tên miền, thông tin thuế/hóa đơn và thời hạn lưu dữ liệu dự kiến.
`BankTransferSettings`: tài khoản thực nhận tiền của sàn.
`EmailSettings`: SMTP; bật `EnableOutbox=true` khi đã kiểm tra tài khoản gửi.

Các mức 30% giữ chỗ, 10% hoa hồng, 100.000đ giao xe và phí hủy 0% là **cấu hình nháp phục vụ thử nghiệm**, không phải chính sách đã được duyệt. Sửa và tăng Version khi đổi chính sách. Production sẽ không mở nhận booking nếu thiếu danh tính, thông tin thuế, tài khoản thu hoặc PoliciesApproved.

Hiện dùng chuyển khoản và đối soát thủ công. Không tự nhận tiền, hoàn tiền hoặc chuyển tiền cho chủ xe khi chỉ bấm nút trên giao diện. Nhân viên phải kiểm tra giao dịch ngân hàng và nhập mã thực tế. Chưa tích hợp API ngân hàng/ví, SMS, VNeID, dịch vụ ký số hay hóa đơn điện tử; không giả lập các dịch vụ này.

## Kiểm tra

```powershell
dotnet test Rentalcars.slnx
node --test scripts/test-frontend.cjs
dotnet ef migrations has-pending-model-changes --project backend/RentalCars.Api
npm ci
npx playwright install chromium
npm run test:browser
```

Kiểm thử HTTP dùng EF InMemory để kiểm tra auth/role/response; kiểm thử nghiệp vụ dùng mock. Browser smoke dùng API fixture để kiểm tra 17 trang, báo giá và gửi booking trên màn hình điện thoại. Chúng **không thay thế** kiểm thử transaction, khóa lịch, unique index và migration trên SQL Server thật.

Chưa tự xuất bản website hoặc áp dụng migration vào database của bạn trong môi trường này vì chưa có SQL Server. Xem hướng dẫn triển khai để hoàn tất nghiệm thu trước khi nhận khách thật.
