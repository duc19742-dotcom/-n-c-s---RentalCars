# Ghi chú nếu sau này đưa lên mạng

> Đồ án chạy trên máy cá nhân, không cần tài liệu này. Cách chạy nằm ở [README](../README.md).
>
> Bản Release cần khóa bản quyền của thư viện ảnh ImageSharp (`sixlabors.lic` hoặc biến `SixLaborsLicenseKey`), nên lệnh publish và Docker bên dưới chỉ chạy được khi đã có khóa.

## 1. Chuẩn bị cấu hình thật

Dùng `.env.example` làm mẫu; không đưa `.env` hoặc appsettings.Local.json vào Git/image. Tạo JWT key ngẫu nhiên tối thiểu 32 byte. Cấu hình SQL Server có tài khoản ứng dụng quyền tối thiểu, TLS hợp lệ; không dùng TrustServerCertificate=True cho kết nối công khai.

Điền Business (đơn vị, địa chỉ, liên hệ, thông tin thuế/hóa đơn, PublicBaseUrl), BankTransferSettings và RentalPolicy. Chính sách mặc định là nháp. Để AcceptBookings=false trong lúc cấu hình. Chỉ PoliciesApproved=true và AcceptBookings=true sau khi đơn vị vận hành duyệt điều khoản và nghiệm thu.

Thông tin pháp lý, bảo hiểm, nghĩa vụ sàn thương mại điện tử, dữ liệu cá nhân và phương thức thu/chi phải được rà soát theo mô hình sàn. Không sao chép logo chứng nhận hoặc cam kết bảo hiểm từ trang khác.

## 2. Cập nhật database

Sao lưu trước, chạy trên bản sao database trước khi nâng cấp nơi đang có khách:

```powershell
dotnet ef migrations script --idempotent --project backend/RentalCars.Api --output rentalcars-migration.sql
dotnet ef database update --project backend/RentalCars.Api
```

Các migration tăng dần theo nhóm: nền tảng sàn, outbox/thu tiền thực tế, sổ ngân hàng, vận hành/chính sách. Đọc SQL trước khi áp dụng. Migration đầu tiên về dữ liệu trùng sẽ dừng để xử lý, không tự xóa bản ghi. Hồ sơ GPLX cũ thiếu điều kiện mới cần bổ sung.

Ứng dụng kiểm tra pending migrations lúc khởi động. Không bật tự migrate theo mỗi request hoặc mỗi replica.

## 3. Chạy trực tiếp hoặc Docker

```powershell
dotnet publish backend/RentalCars.Api/Rentalcars.api.csproj -c Release -o artifacts/publish
# Cấu hình environment thực tế trước khi chạy DLL trong thư mục publish.
```

Hoặc:

```powershell
Copy-Item .env.example .env
# Điền cấu hình thật trong .env; database phải cập nhật trước.
docker compose up --build -d
```

Compose chỉ triển khai app, không tự tạo SQL Server hay cấu hình TLS. Dockerfile/compose là cấu hình chuẩn bị; môi trường làm việc hiện tại không có Docker nên chưa chạy container thực tế.

Đặt reverse proxy TLS phía trước cổng 8080 nội bộ. Khai báo đúng IP proxy trong Hosting:KnownProxies. Proxy phải chuyển X-Forwarded-For/X-Forwarded-Proto; không tin mọi IP internet. Kiểm tra HTTPS redirect, HSTS và giới hạn tải ảnh tại proxy.

Hai thư mục phải lưu bền vững qua mỗi lần publish:

- `/app/App_Data`: GPLX, giấy tờ chủ xe/xe và bằng chứng giao nhận riêng tư.
- `/app/wwwroot/uploads`: ảnh xe/avatar công khai.

Gói publish không mang theo ảnh tải lên của người dùng; dữ liệu được triển khai/lưu riêng. Không thay volume bằng thư mục rỗng khi nâng cấp. Nếu chuyển dữ liệu từ bản chạy cũ, chuyển cả ảnh vào volume tương ứng trước khi khởi động. Không expose App_Data qua web server. Phân quyền thư mục cho user chạy app; kiểm soát quota và mã hóa ổ lưu theo môi trường.

Health: `/health/live` báo tiến trình; `/health/ready` kiểm tra kết nối DB. Các endpoint không trả connection string.

## 4. Email và nhân sự vận hành

Bật EmailSettings:EnableOutbox khi SMTP đã được kiểm tra. Outbox gửi thông báo/nhắc lịch sau khi nghiệp vụ lưu thành công, retry tối đa 8 lần. Theo dõi EmailOutboxes có Status=Failed; không log nội dung giấy tờ hoặc thông tin ngân hàng vào hệ thống công khai.

Sàn cần nhân viên đối soát tài khoản ngân hàng thật. Nút xác nhận chỉ ghi sổ sau khi đã kiểm tra; không gọi ngân hàng chuyển tiền. Mã ngân hàng phải bao gồm đủ thông tin phân biệt nguồn, không dùng lại biên lai. Chủ xe không có quyền xác nhận thu hoặc tự chi hoa hồng.

Trước khi chi chủ xe, xem snapshot tài khoản trên quyết toán. Đổi ngân hàng theo ticket không tự sửa khoản quyết toán đã lập. Nếu có thay đổi tài khoản trong lúc khoản chờ chi tồn tại, Admin đối chiếu ticket rồi dùng nút Cập nhật nơi nhận khoản chưa chi trên trang chuyến. Snapshot cũ/mới lưu trong audit; không được sửa khoản đã trả.

## 5. Sao lưu và phục hồi

Sao lưu SQL Server và hai vùng file cùng một mốc nghiệp vụ. Ví dụ DBA có thể dùng BACKUP DATABASE ... WITH CHECKSUM theo đường dẫn/quyền thực tế; không gắn cứng ổ đĩa của máy phát triển. Đưa bản sao lưu tới nơi riêng có kiểm soát truy cập, đặt thời gian lưu phù hợp.

Phải thử RESTORE lên một database thử và khôi phục các file ảnh; kiểm tra liên kết giấy tờ/biên bản, tổng thu–hoàn–chi và tài khoản quản trị. Có bản backup nhưng chưa thử restore chưa đủ để nghiệm thu.

## 6. Các kịch bản phải chạy trên SQL Server thật

1. Hai khách đặt cùng xe/cùng lịch; chủ xe chặn lịch đồng thời với khách đặt.
2. Hai nhân viên đối soát cùng khoản; tái sử dụng cùng mã ngân hàng ở khoản thu/hoàn/chi khác.
3. Khách báo chuyển sát hạn; xác nhận nhận thiếu/thừa; worker hết hạn trong lúc đối soát.
4. Chủ xe/khách hủy; no-show có tranh chấp; hoàn tiền không vượt số đã thu.
5. Gia hạn trùng lịch/giấy tờ hết hạn; trả sớm và khoản hoàn được hai bên chấp nhận.
6. Giao nhận, ảnh và đồng hồ km; khách không xác nhận thay người khác; phụ phí phải có bằng chứng.
7. Chủ xe A không đọc/sửa xe, lịch, đơn, giấy tờ, thu nhập của B. Không xem ticket/bank của khách khác.
8. Thu nhập không bao gồm bảo đảm/chuyển thừa; tranh chấp/hoàn đang chờ chặn chi; không chi lặp.
9. Migration từ bản sao dữ liệu cũ; khôi phục backup; ảnh không mất sau publish; email lỗi rồi retry.
10. Dùng điện thoại thật thử đăng ký → GPLX → đăng ký chủ xe/đăng xe → duyệt → đặt → nhận đơn → chuyển tiền → nhận/trả → hoàn bảo đảm → chi chủ xe.

## 7. Những gì đã kiểm tra trong môi trường hiện tại

Xem [VERIFICATION.md](VERIFICATION.md). Chưa thử Docker và chưa đưa lên máy chủ nào.
