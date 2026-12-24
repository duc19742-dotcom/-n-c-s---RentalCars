# Rental Cars — web thuê xe tự lái

Đồ án nhóm 6. Khách tìm xe, đặt xe và thanh toán trên web; chủ xe đăng xe, nhận đơn, giao nhận xe; nhân viên duyệt giấy tờ và đối soát tiền; quản trị duyệt xe, chi tiền cho chủ xe.

ASP.NET Core 10, EF Core, SQL Server (LocalDB) và HTML/CSS/JavaScript thuần. Kiến trúc Controller → Service → Repository.

## Chạy trên máy của bạn

Cần .NET SDK 10 và SQL Server LocalDB (có sẵn khi cài Visual Studio).

**1. Tạo tệp cấu hình riêng** `backend/RentalCars.Api/appsettings.Local.json`. Tệp này không đưa lên Git, mỗi máy tự tạo. Mẫu tối thiểu:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=(localdb)\\MSSQLLocalDB;Database=RentalCarsDb;Trusted_Connection=True;TrustServerCertificate=True"
  },
  "Jwt": { "Key": "thay-bang-mot-chuoi-bat-ky-dai-it-nhat-32-ky-tu" }
}
```

**2. Tạo database** (chạy ở thư mục gốc; cũng dùng lệnh này mỗi khi kéo code mới có thay đổi database):

```powershell
dotnet tool install --global dotnet-ef --version 10.0.5
dotnet ef database update --project backend/RentalCars.Api
```

**3. Nạp dữ liệu mẫu.** Lệnh đầu chỉ cần cho database mới, lệnh cuối chạy lại nhiều lần cũng không bị trùng:

```powershell
sqlcmd -S "(localdb)\MSSQLLocalDB" -d RentalCarsDb -I -b -f 65001 -i scripts/seed-demo-data.sql
powershell -ExecutionPolicy Bypass -File scripts/seed-demo-files.ps1
cd backend/RentalCars.Api
dotnet run -- --seed-demo
```

**4. Chạy web**, vẫn ở thư mục `backend/RentalCars.Api`:

```powershell
dotnet run --launch-profile http
```

Mở <http://localhost:5046>. Sau khi kéo code mới, bấm Ctrl+F5 để trình duyệt tải lại giao diện.

## Tài khoản mẫu

Mật khẩu chung: `123456`

| Vai trò | Tên đăng nhập |
| --- | --- |
| Quản trị | `admin` |
| Nhân viên | `nhanvien` |
| Chủ xe | `chuxe.an`, `chuxe.binh`, `chuxe.hai`, `chuxe.linh`, `chuxe.phuc`, `chuxe.nam`, `chuxe.thao`, `chuxe.khanh`, `chuxe.vy` |
| Khách đã duyệt giấy phép lái xe | `khach.minh`, `khach.lan`, `khach.duy`, `khach.mai`, `khach.long`, `khach.thu`, `khach.quan`, `khach.ngan`, `khach.bao`, `khach.trang`, `khach.kiet`, `khach.ha` |
| Khách chưa gửi giấy phép | `khach.tuan` |
| Khách bị từ chối giấy phép | `khach.hung` |

Muốn xem đủ một chuyến: đăng nhập `khach.duy` đặt một xe có nhãn đặt nhanh → bấm "Giả lập tiền về" ở màn thanh toán → đăng nhập chủ của xe đó để giao xe → khách xác nhận → chủ xe nhận lại xe → khách xác nhận và đánh giá → `admin` chi tiền cho chủ xe ở mục Tiền.

## Cấu hình

Đặt trong `appsettings.json`, hoặc ghi đè ở `appsettings.Local.json`.

| Mục | Dùng để |
| --- | --- |
| `RentalPolicy` | Tiền trả trước 30%, hoa hồng 10%, phí giao xe theo km, phí trả trễ theo giờ, bậc phí hủy, thời gian giữ chỗ |
| `RentalPolicy:HandoverOpenHours` | Mở biên bản giao xe trước giờ hẹn bao nhiêu giờ. Mặc định 6; khi trình diễn đặt `8760` để giao xe lúc nào cũng được |
| `BankTransferSettings` | Tài khoản nhận tiền hiện trong mã QR |
| `BankWebhook:AllowSimulation` | Bật nút "Giả lập tiền về". Máy chạy ở chế độ Development đã bật sẵn |
| `EmailSettings` | Tài khoản gửi thư. `EnableOutbox=true` thì gửi thư thật cho người dùng đăng ký bằng email; tài khoản mẫu không có email nên chỉ nhận thông báo trên web |

## Kiểm tra

```powershell
dotnet test backend/RentalCars.Tests
node --test scripts/test-frontend.cjs
npm ci
npx playwright install chromium
npm run test:browser
```

Nếu máy đã có Edge, bỏ qua bước cài Chromium và đặt `$env:BROWSER_EXECUTABLE = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`.

GitHub tự chạy ba bộ kiểm tra này mỗi lần đẩy code.

## Tài liệu

- [Cách đọc code, theo từng chức năng](docs/CODE_GUIDE.md)
- [Danh sách chức năng và giới hạn](docs/IMPLEMENTATION.md)
- [Đã kiểm tra những gì](docs/VERIFICATION.md)
- [Ghi chú nếu sau này đưa lên mạng](docs/DEPLOYMENT.md)

Nguồn và giấy phép của ảnh xe, ảnh thành phố nằm ở trang `/credits.html`.
