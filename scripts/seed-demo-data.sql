-- =====================================================================
-- DỮ LIỆU MẪU (DEMO) CHO RentalCarsDb - chỉ dùng cho máy phát triển.
-- Chạy một lần:
--   sqlcmd -S "(localdb)\MSSQLLocalDB" -d RentalCarsDb -I -b -f 65001 -i scripts/seed-demo-data.sql
--   powershell -ExecutionPolicy Bypass -File scripts/seed-demo-files.ps1   (tạo ảnh GPLX mẫu)
-- Script tự bỏ qua nếu đã có admin@rentalcars.test. Thời gian tính theo lúc chạy.
--
-- Tài khoản mẫu (mật khẩu chung: Demo@123456):
--   admin@rentalcars.test       Admin
--   nhanvien@rentalcars.test    Employee
--   chuxe.an@rentalcars.test    Chủ xe (Mazda 3, Geely Coolray)
--   chuxe.binh@rentalcars.test  Chủ xe (VinFast Lux A2.0, Ford Everest)
--   khach.minh@rentalcars.test  Khách, GPLX đã duyệt, đang thuê Mazda 3 (GPS đang gửi)
--   khach.lan@rentalcars.test   Khách, GPLX đã duyệt, đang thuê VinFast (ra khỏi vùng + mất kết nối)
--   khach.tuan@rentalcars.test  Khách đặt rồi bỏ 4 đơn trong 40 phút (cảnh báo rủi ro)
--   khach.hung@rentalcars.test  Khách nộp GPLX trùng số/ảnh với Minh, STK hoàn tiền trùng chủ xe An
-- =====================================================================
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF EXISTS (SELECT 1 FROM Users WHERE Email = N'admin@rentalcars.test')
BEGIN
    PRINT N'Đã có dữ liệu mẫu, bỏ qua.';
    RETURN;
END

DECLARE @now datetime2 = SYSUTCDATETIME();
DECLARE @today datetime2 = CAST(CAST(DATEADD(HOUR, 7, @now) AS date) AS datetime2); -- ngày hiện tại theo giờ VN
DECLARE @pw nvarchar(100) = N'$2a$11$uT8O8w/1qNspsGUTjE9z3uplEO9gjwot3V8dqR113QtVrh7h4aGDe';

BEGIN TRAN;

INSERT INTO Users (FullName, Email, PasswordHash, Role, Address, AvatarUrl, DateOfBirth, Gender, PhoneNumber, DriverLicenseStatus, IsDriverLicenseVerified, IsActive, TokenVersion) VALUES
(N'Quản trị Demo',  N'admin@rentalcars.test',      @pw, N'Admin',    N'Hà Nội', N'', '1990-01-01', N'Nam', N'0900000001', N'Chưa nộp', 0, 1, 0),
(N'Nhân viên Hoa',  N'nhanvien@rentalcars.test',   @pw, N'Employee', N'Hà Nội', N'', '1995-03-08', N'Nữ',  N'0900000002', N'Chưa nộp', 0, 1, 0),
(N'Nguyễn Văn An',  N'chuxe.an@rentalcars.test',   @pw, N'User',     N'12 Hàng Bài, Hoàn Kiếm, Hà Nội', N'', '1985-05-20', N'Nam', N'0911000001', N'Chưa nộp', 0, 1, 0),
(N'Trần Thị Bình',  N'chuxe.binh@rentalcars.test', @pw, N'User',     N'45 Nguyễn Văn Cừ, Long Biên, Hà Nội', N'', '1988-09-12', N'Nữ', N'0911000002', N'Chưa nộp', 0, 1, 0),
(N'Lê Quang Minh',  N'khach.minh@rentalcars.test', @pw, N'User',     N'88 Xuân Thủy, Cầu Giấy, Hà Nội', N'', '1996-11-02', N'Nam', N'0922000001', N'Approved', 1, 1, 0),
(N'Phạm Ngọc Lan',  N'khach.lan@rentalcars.test',  @pw, N'User',     N'21 Ngọc Lâm, Long Biên, Hà Nội', N'', '1998-04-15', N'Nữ', N'0922000002', N'Approved', 1, 1, 0),
(N'Đỗ Văn Tuấn',    N'khach.tuan@rentalcars.test', @pw, N'User',     N'5 Giải Phóng, Hai Bà Trưng, Hà Nội', N'', '2001-07-07', N'Nam', N'0922000003', N'Chưa nộp', 0, 1, 0),
(N'Hoàng Văn Hùng', N'khach.hung@rentalcars.test', @pw, N'User',     N'9 Trần Phú, Hà Đông, Hà Nội', N'', '1999-12-30', N'Nam', N'0922000004', N'Pending', 0, 1, 0);

DECLARE @admin int = (SELECT Id FROM Users WHERE Email = N'admin@rentalcars.test');
DECLARE @staff int = (SELECT Id FROM Users WHERE Email = N'nhanvien@rentalcars.test');
DECLARE @an int    = (SELECT Id FROM Users WHERE Email = N'chuxe.an@rentalcars.test');
DECLARE @binh int  = (SELECT Id FROM Users WHERE Email = N'chuxe.binh@rentalcars.test');
DECLARE @minh int  = (SELECT Id FROM Users WHERE Email = N'khach.minh@rentalcars.test');
DECLARE @lan int   = (SELECT Id FROM Users WHERE Email = N'khach.lan@rentalcars.test');
DECLARE @tuan int  = (SELECT Id FROM Users WHERE Email = N'khach.tuan@rentalcars.test');
DECLARE @hung int  = (SELECT Id FROM Users WHERE Email = N'khach.hung@rentalcars.test');

INSERT INTO HostProfiles (UserId, DisplayName, PhoneNumber, Status, ReviewNote, BankName, BankAccount, BankAccountHolder, IdentityDocumentUrl, CreatedAt) VALUES
(@an,   N'Xe An Hoàn Kiếm', N'0911000001', N'Approved', N'Hồ sơ hợp lệ', N'Vietcombank', N'0011004455667', N'NGUYEN VAN AN', N'', DATEADD(DAY, -60, @now)),
(@binh, N'Bình Long Biên Car', N'0911000002', N'Approved', N'Hồ sơ hợp lệ', N'Techcombank', N'19033445566011', N'TRAN THI BINH', N'', DATEADD(DAY, -45, @now));

-- Giấy phép lái xe: ảnh nằm trong App_Data/licenses/{userId}/ (tạo bằng seed-demo-files.ps1).
INSERT INTO DriverLicenseVerifications (UserId, LicenseNumber, FullName, DateOfBirth, FrontImageUrl, BackImageUrl, Status, SubmittedAt, ReviewedAt, ReviewedByUserId, RejectionReason, ApprovedMaxSeats, ExpiresOn, LicenseClass) VALUES
(@minh, N'010203040506', N'LÊ QUANG MINH', '1996-11-02', CONCAT(N'/api/uploads/license/', @minh, N'/demo-front.png'), CONCAT(N'/api/uploads/license/', @minh, N'/demo-back.png'), N'Approved', DATEADD(DAY, -30, @now), DATEADD(DAY, -29, @now), @staff, N'', 9, DATEADD(YEAR, 5, @today), N'B'),
(@lan,  N'020304050607', N'PHẠM NGỌC LAN', '1998-04-15', CONCAT(N'/api/uploads/license/', @lan, N'/demo-front.png'), CONCAT(N'/api/uploads/license/', @lan, N'/demo-back.png'), N'Approved', DATEADD(DAY, -20, @now), DATEADD(DAY, -19, @now), @staff, N'', 9, DATEADD(YEAR, 6, @today), N'B'),
(@hung, N'0102 0304 0506', N'HOÀNG VĂN HÙNG', '1999-12-30', CONCAT(N'/api/uploads/license/', @hung, N'/demo-front.png'), CONCAT(N'/api/uploads/license/', @hung, N'/demo-back.png'), N'Pending', DATEADD(HOUR, -3, @now), NULL, NULL, N'', NULL, DATEADD(YEAR, 4, @today), N'B');

INSERT INTO Cars (Brand, Model, PricePerDay, Status, ImageUrl, Amenities, Characteristics, Description, Policies, RentalLocation, LicensePlate, City, DailyKmLimit, ExtraKmPrice, FuelType, InspectionDocumentUrl, InspectionExpiresOn, InsuranceDocumentUrl, InsuranceExpiresOn, ListingReviewNote, ListingStatus, OwnerUserId, RegistrationDocumentUrl, Seats, SecurityDeposit, Transmission, WeekendPrice, Year) VALUES
(N'Mazda', N'3 1.5 Luxury', 850000, N'Available', N'/uploads/08084bed-f5aa-4e2b-b570-4fb44b3aa52b.jpg',
 N'Bluetooth
Camera lùi
Cảm biến lùi
Định vị GPS', N'Sedan 5 chỗ
Số tự động
Tiết kiệm xăng 6L/100km',
 N'Mazda 3 màu xanh, nội thất sạch, phù hợp đi trong phố và đi tỉnh gần.', N'Không hút thuốc trong xe
Trả xe đúng giờ, đổ lại xăng như lúc nhận',
 N'12 Hàng Bài, Hoàn Kiếm, Hà Nội', N'30G-868.61', N'Hà Nội', 300, 5000, N'Petrol', N'', DATEADD(MONTH, 8, @today), N'', DATEADD(MONTH, 10, @today), N'', N'Approved', @an, N'', 5, 5000000, N'Automatic', 950000, 2019),
(N'VinFast', N'Lux A2.0', 1100000, N'Available', N'/uploads/4ea34686-7fe4-4951-8b32-e9a1f3ec5f98.jpg',
 N'Bluetooth
Camera 360
Cửa sổ trời
Định vị GPS', N'Sedan 5 chỗ
Số tự động
Động cơ 2.0 Turbo',
 N'VinFast Lux A2.0 màu trắng, máy êm, rộng rãi cho gia đình.', N'Không chở hàng cồng kềnh
Không dùng xe cho mục đích kinh doanh',
 N'45 Nguyễn Văn Cừ, Long Biên, Hà Nội', N'30K-166.03', N'Hà Nội', 300, 6000, N'Petrol', N'', DATEADD(MONTH, 6, @today), N'', DATEADD(MONTH, 9, @today), N'', N'Approved', @binh, N'', 5, 7000000, N'Automatic', 1250000, 2020),
(N'Geely', N'Coolray Flagship', 900000, N'Available', N'/uploads/227a2856-f84e-4d96-b5cb-4ac222f6eee6.jpg',
 N'Bluetooth
Camera lùi
Apple CarPlay', N'SUV đô thị 5 chỗ
Số tự động
Gầm cao',
 N'Geely Coolray màu trắng nóc đen, gầm cao dễ đi đường xấu.', N'Không hút thuốc trong xe',
 N'12 Hàng Bài, Hoàn Kiếm, Hà Nội', N'30M-029.90', N'Hà Nội', 250, 5000, N'Petrol', N'', DATEADD(MONTH, 11, @today), N'', DATEADD(MONTH, 7, @today), N'', N'Approved', @an, N'', 5, 5000000, N'Automatic', 1000000, 2022),
(N'Ford', N'Everest Titanium', 1600000, N'Available', N'/uploads/05ecac23-c819-40ff-b0f1-ee908a28c705.webp',
 N'Bluetooth
Camera 360
3 hàng ghế
Cốp điện', N'SUV 7 chỗ
Số tự động
Máy dầu 2.0',
 N'Ford Everest màu nâu, 7 chỗ, phù hợp đi xa cùng gia đình.', N'Không chở quá số người cho phép
Vệ sinh xe trước khi trả',
 N'45 Nguyễn Văn Cừ, Long Biên, Hà Nội', N'30H-555.77', N'Hà Nội', 350, 7000, N'Diesel', N'', DATEADD(MONTH, 9, @today), N'', DATEADD(MONTH, 12, @today), N'', N'Approved', @binh, N'', 7, 10000000, N'Automatic', 1800000, 2023);

DECLARE @mazda int   = (SELECT Id FROM Cars WHERE LicensePlate = N'30G-868.61');
DECLARE @vinfast int = (SELECT Id FROM Cars WHERE LicensePlate = N'30K-166.03');
DECLARE @geely int   = (SELECT Id FROM Cars WHERE LicensePlate = N'30M-029.90');
DECLARE @ford int    = (SELECT Id FROM Cars WHERE LicensePlate = N'30H-555.77');

INSERT INTO CarImages (CarId, ImageUrl, IsCover, SortOrder) VALUES
(@mazda, N'/uploads/08084bed-f5aa-4e2b-b570-4fb44b3aa52b.jpg', 1, 0),
(@mazda, N'/uploads/4a8590f1-58d6-4dfc-8585-a1ccc4c2fcd5.jpg', 0, 1),
(@vinfast, N'/uploads/4ea34686-7fe4-4951-8b32-e9a1f3ec5f98.jpg', 1, 0),
(@geely, N'/uploads/227a2856-f84e-4d96-b5cb-4ac222f6eee6.jpg', 1, 0),
(@ford, N'/uploads/05ecac23-c819-40ff-b0f1-ee908a28c705.webp', 1, 0),
(@ford, N'/uploads/1564d7b1-e1d9-4a0e-93ec-3854cc0bb592.webp', 0, 1);

INSERT INTO CarGeofences (CarId, CenterLatitude, CenterLongitude, RadiusMeters, IsEnabled, UpdatedByUserId, UpdatedAt) VALUES
(@mazda,   21.0285, 105.8542, 30000, 1, @an,   DATEADD(DAY, -10, @now)),
(@vinfast, 21.0285, 105.8542, 25000, 1, @binh, DATEADD(DAY, -10, @now)),
(@geely,   21.0285, 105.8542, 30000, 1, @an,   DATEADD(DAY, -10, @now)),
(@ford,    21.0285, 105.8542, 50000, 1, @binh, DATEADD(DAY, -10, @now));

-- ---------------- Đơn thuê ----------------
DECLARE @b1 int, @b2 int, @b3 int, @b4 int, @s1 int, @s2 int, @s3 int;

-- Đơn 1: Minh thuê Mazda 3 ngày, đang chạy.
INSERT INTO Bookings (UserId, CarId, StartDate, EndDate, TotalPrice, Status, DeliveryAddress, DeliveryFee, PickupMethod, CommissionAmount, CommissionPercent, CreatedAt, DepositRequired, ExtraFees, HoldExpiresAt, HostUserId, PromotionCode, QuoteSnapshot, RefundAccountHolder, RefundBankAccount, RefundBankName, RentalSubtotal, SecurityDepositRequired)
VALUES (@minh, @mazda, DATEADD(HOUR, -1, @today), DATEADD(DAY, 2, DATEADD(HOUR, 1, @today)), 2650000, N'InProgress', NULL, 0, N'AtLocation', 265000, 10, DATEADD(DAY, -3, @now), 795000, 0, NULL, @an, N'', N'', N'LE QUANG MINH', N'0501000123456', N'MB Bank', 2650000, 5000000);
SET @b1 = SCOPE_IDENTITY();

-- Đơn 2: Lan thuê VinFast, đang chạy.
INSERT INTO Bookings (UserId, CarId, StartDate, EndDate, TotalPrice, Status, DeliveryAddress, DeliveryFee, PickupMethod, CommissionAmount, CommissionPercent, CreatedAt, DepositRequired, ExtraFees, HoldExpiresAt, HostUserId, PromotionCode, QuoteSnapshot, RefundAccountHolder, RefundBankAccount, RefundBankName, RentalSubtotal, SecurityDepositRequired)
VALUES (@lan, @vinfast, DATEADD(HOUR, -1, @today), DATEADD(DAY, 1, DATEADD(HOUR, 1, @today)), 2200000, N'InProgress', NULL, 0, N'AtLocation', 220000, 10, DATEADD(DAY, -2, @now), 660000, 0, NULL, @binh, N'', N'', N'PHAM NGOC LAN', N'1903777888999', N'Techcombank', 2200000, 7000000);
SET @b2 = SCOPE_IDENTITY();

-- Đơn 3: Minh thuê Geely tuần trước, đã hoàn tất.
INSERT INTO Bookings (UserId, CarId, StartDate, EndDate, TotalPrice, Status, DeliveryAddress, DeliveryFee, PickupMethod, CommissionAmount, CommissionPercent, CreatedAt, DepositRequired, ExtraFees, HoldExpiresAt, HostUserId, PromotionCode, QuoteSnapshot, RefundAccountHolder, RefundBankAccount, RefundBankName, RentalSubtotal, SecurityDepositRequired)
VALUES (@minh, @geely, DATEADD(DAY, -7, @today), DATEADD(DAY, -5, @today), 1800000, N'Completed', NULL, 0, N'AtLocation', 180000, 10, DATEADD(DAY, -10, @now), 540000, 0, NULL, @an, N'', N'', N'LE QUANG MINH', N'0501000123456', N'MB Bank', 1800000, 5000000);
SET @b3 = SCOPE_IDENTITY();

-- Đơn 4: Lan đặt Ford Everest tuần sau, đã xác nhận.
INSERT INTO Bookings (UserId, CarId, StartDate, EndDate, TotalPrice, Status, DeliveryAddress, DeliveryFee, PickupMethod, CommissionAmount, CommissionPercent, CreatedAt, DepositRequired, ExtraFees, HoldExpiresAt, HostUserId, PromotionCode, QuoteSnapshot, RefundAccountHolder, RefundBankAccount, RefundBankName, RentalSubtotal, SecurityDepositRequired)
VALUES (@lan, @ford, DATEADD(HOUR, 1, DATEADD(DAY, 5, @today)), DATEADD(HOUR, 1, DATEADD(DAY, 7, @today)), 3200000, N'Confirmed', NULL, 0, N'AtLocation', 320000, 10, DATEADD(DAY, -1, @now), 960000, 0, NULL, @binh, N'', N'', N'PHAM NGOC LAN', N'1903777888999', N'Techcombank', 3200000, 10000000);
SET @b4 = SCOPE_IDENTITY();

-- Tuấn: 4 đơn tạo trong 40 phút rồi để hết hạn giữ chỗ (đặt rồi bỏ + đặt dồn dập).
INSERT INTO Bookings (UserId, CarId, StartDate, EndDate, TotalPrice, Status, DeliveryAddress, DeliveryFee, PickupMethod, CommissionAmount, CommissionPercent, CreatedAt, DepositRequired, ExtraFees, HoldExpiresAt, HostUserId, PromotionCode, QuoteSnapshot, RefundAccountHolder, RefundBankAccount, RefundBankName, RentalSubtotal, SecurityDepositRequired) VALUES
(@tuan, @mazda,   DATEADD(DAY, 9, @today),  DATEADD(DAY, 11, @today), 1700000, N'Expired', NULL, 0, N'AtLocation', 170000, 10, DATEADD(MINUTE, -40, DATEADD(DAY, -4, @now)), 510000, 0, DATEADD(MINUTE, -25, DATEADD(DAY, -4, @now)), @an,   N'', N'', N'', N'', N'', 1700000, 5000000),
(@tuan, @geely,   DATEADD(DAY, 9, @today),  DATEADD(DAY, 11, @today), 1800000, N'Expired', NULL, 0, N'AtLocation', 180000, 10, DATEADD(MINUTE, -28, DATEADD(DAY, -4, @now)), 540000, 0, DATEADD(MINUTE, -13, DATEADD(DAY, -4, @now)), @an,   N'', N'', N'', N'', N'', 1800000, 5000000),
(@tuan, @vinfast, DATEADD(DAY, 9, @today),  DATEADD(DAY, 11, @today), 2200000, N'Expired', NULL, 0, N'AtLocation', 220000, 10, DATEADD(MINUTE, -15, DATEADD(DAY, -4, @now)), 660000, 0, DATEADD(MINUTE, 0, DATEADD(DAY, -4, @now)),  @binh, N'', N'', N'', N'', N'', 2200000, 7000000),
(@tuan, @ford,    DATEADD(DAY, 12, @today), DATEADD(DAY, 14, @today), 3200000, N'Expired', NULL, 0, N'AtLocation', 320000, 10, DATEADD(MINUTE, -1, DATEADD(DAY, -4, @now)),  960000, 0, DATEADD(MINUTE, 14, DATEADD(DAY, -4, @now)), @binh, N'', N'', N'', N'', N'', 3200000, 10000000);

-- Hùng: đơn đã hủy nhưng khai STK nhận hoàn tiền trùng với tài khoản chủ xe An.
INSERT INTO Bookings (UserId, CarId, StartDate, EndDate, TotalPrice, Status, DeliveryAddress, DeliveryFee, PickupMethod, CommissionAmount, CommissionPercent, CreatedAt, DepositRequired, ExtraFees, HoldExpiresAt, HostUserId, PromotionCode, QuoteSnapshot, RefundAccountHolder, RefundBankAccount, RefundBankName, RentalSubtotal, SecurityDepositRequired)
VALUES (@hung, @mazda, DATEADD(DAY, 15, @today), DATEADD(DAY, 16, @today), 850000, N'Expired', NULL, 0, N'AtLocation', 85000, 10, DATEADD(HOUR, -5, @now), 255000, 0, DATEADD(HOUR, -4, @now), @an, N'', N'', N'NGUYEN VAN AN', N'0011 0044 55667', N'Vietcombank', 850000, 5000000);

-- Thanh toán đã xác nhận cho các đơn hợp lệ.
INSERT INTO BookingTransactions (BookingId, Kind, Amount, Status, TransferContent, RefundAccountSnapshot, BankReference, Note, CreatedAt, ConfirmedAt, ConfirmedByUserId, ExpectedAmount, ParentTransactionId) VALUES
(@b1, N'Rental', 2650000, N'Paid', CONCAT(N'RC-', @b1, N'-DEMO1'), N'', N'FT26DEMO001', N'Dữ liệu mẫu', DATEADD(DAY, -3, @now), DATEADD(DAY, -3, @now), @staff, 2650000, NULL),
(@b1, N'SecurityDeposit', 5000000, N'Paid', CONCAT(N'RC-', @b1, N'-DEMO2'), N'', N'FT26DEMO002', N'Dữ liệu mẫu', DATEADD(DAY, -1, @now), DATEADD(DAY, -1, @now), @staff, 5000000, NULL),
(@b2, N'Rental', 2200000, N'Paid', CONCAT(N'RC-', @b2, N'-DEMO1'), N'', N'FT26DEMO003', N'Dữ liệu mẫu', DATEADD(DAY, -2, @now), DATEADD(DAY, -2, @now), @staff, 2200000, NULL),
(@b2, N'SecurityDeposit', 7000000, N'Paid', CONCAT(N'RC-', @b2, N'-DEMO2'), N'', N'FT26DEMO004', N'Dữ liệu mẫu', DATEADD(DAY, -1, @now), DATEADD(DAY, -1, @now), @staff, 7000000, NULL),
(@b3, N'Rental', 1800000, N'Paid', CONCAT(N'RC-', @b3, N'-DEMO1'), N'', N'FT26DEMO005', N'Dữ liệu mẫu', DATEADD(DAY, -10, @now), DATEADD(DAY, -10, @now), @staff, 1800000, NULL),
(@b4, N'Rental', 3200000, N'Paid', CONCAT(N'RC-', @b4, N'-DEMO1'), N'', N'FT26DEMO006', N'Dữ liệu mẫu', DATEADD(DAY, -1, @now), DATEADD(DAY, -1, @now), @staff, 3200000, NULL);

-- Biên bản giao/nhận xe (số km dùng để so với quãng đường GPS).
INSERT INTO HandoverReports (BookingId, FuelLevel, CarCondition, Note, CreatedAt, Accessories, ActualAt, CustomerConfirmedAt, FuelPercent, Odometer, PhotoUrlsJson, SubmittedByUserId) VALUES
(@b1, N'Đầy', N'Xe sạch, không trầy xước', N'', DATEADD(HOUR, -1, @today), N'Áo mưa, bơm lốp', DATEADD(HOUR, -1, @today), DATEADD(HOUR, -1, @today), 100, 45210, N'[]', @an),
(@b2, N'Đầy', N'Xe sạch, có vết xước nhỏ cản sau', N'', DATEADD(HOUR, -1, @today), N'Bộ sơ cứu', DATEADD(HOUR, -1, @today), DATEADD(HOUR, -1, @today), 100, 30120, N'[]', @binh),
(@b3, N'Đầy', N'Xe sạch', N'', DATEADD(DAY, -7, @today), N'', DATEADD(DAY, -7, @today), DATEADD(DAY, -7, @today), 100, 12000, N'[]', @an);
INSERT INTO ReturnReports (BookingId, FuelLevel, CarCondition, LateFee, DamageFee, Note, CreatedAt, Accessories, ActualAt, CustomerConfirmedAt, FuelPercent, Odometer, PhotoUrlsJson, SubmittedByUserId, ExtraKilometers, ExtraKmFee) VALUES
(@b3, N'3/4', N'Bình thường', 0, 0, N'', DATEADD(DAY, -5, @today), N'', DATEADD(DAY, -5, @today), DATEADD(DAY, -5, @today), 80, 12035, N'[]', @an, 0, 0);

INSERT INTO BookingEvents (BookingId, ActorUserId, Action, Description, CreatedAt) VALUES
(@b1, @an, N'HandoverSubmitted', N'Chủ xe giao xe, ODO 45.210 km', DATEADD(HOUR, -1, @today)),
(@b1, @minh, N'TrackingStarted', N'Khách bật chia sẻ vị trí GPS', DATEADD(SECOND, -1890, @now)),
(@b2, @binh, N'HandoverSubmitted', N'Chủ xe giao xe, ODO 30.120 km', DATEADD(HOUR, -1, @today)),
(@b2, @lan, N'TrackingStarted', N'Khách bật chia sẻ vị trí GPS', DATEADD(SECOND, -5890, @now)),
(@b3, @an, N'ReturnSubmitted', N'Nhận lại xe, ODO 12.035 km', DATEADD(DAY, -5, @today)),
(@b4, @binh, N'Confirmed', N'Chủ xe xác nhận đơn', DATEADD(DAY, -1, @now));

-- ---------------- GPS ----------------
-- Phiên 1: đang gửi vị trí, 92 điểm, ~16.3 km.
INSERT INTO TrackingSessions (BookingId, CarId, DeviceUserId, DeviceLabel, Status, StopReason, ConsentAt, StartedAt, EndedAt, LastSeenAt, LastPointAt, LastLatitude, LastLongitude, LastAccuracyMeters, LastSpeedKmh, DistanceMeters, PointCount, IsOutOfZone, IsConnectionLost)
VALUES (@b1, @mazda, @minh, N'Điện thoại của Minh (Android)', N'Active', N'', DATEADD(SECOND, -1890, @now), DATEADD(SECOND, -1890, @now), NULL,
        DATEADD(SECOND, -40, @now), DATEADD(SECOND, -40, @now), 21.058700, 105.819000, 11, 31.8, 16253, 92, 0, 0);
SET @s1 = SCOPE_IDENTITY();
INSERT INTO TrackingPoints (SessionId, BookingId, Latitude, Longitude, AccuracyMeters, SpeedKmh, Heading, RecordedAt, ReceivedAt)
SELECT @s1, @b1, v.Lat, v.Lng, v.Acc, v.Spd, v.Hdg, DATEADD(SECOND, -v.Sec, @now), DATEADD(SECOND, -v.Sec + 2, @now)
FROM (VALUES
(21.028500,105.854200,14,0,NULL,1860),
(21.028036,105.852589,13,31.5,253,1840),
(21.027447,105.850865,8,34.3,250,1820),
(21.026967,105.849294,11,30.9,252,1800),
(21.026442,105.847608,12,33.2,252,1780),
(21.025974,105.845976,8,31.9,253,1760),
(21.025513,105.844269,11,33.2,254,1740),
(21.025006,105.842667,10,31.6,251,1720),
(21.024534,105.841076,12,31.2,252,1700),
(21.024869,105.839297,11,33.9,281,1680),
(21.025201,105.837653,10,31.4,282,1660),
(21.025535,105.835914,10,33.2,282,1640),
(21.025760,105.834191,10,32.5,278,1620),
(21.026153,105.832517,16,32.2,284,1600),
(21.026451,105.830885,10,31.1,281,1580),
(21.026789,105.829164,10,32.9,282,1560),
(21.027086,105.827413,9,33.2,280,1540),
(21.027408,105.825786,6,31.1,282,1520),
(21.027694,105.824027,14,33.3,280,1500),
(21.028035,105.822393,9,31.3,283,1480),
(21.028400,105.820634,12,33.7,283,1460),
(21.028672,105.818976,9,31.4,280,1440),
(21.029047,105.817268,16,32.8,283,1420),
(21.029360,105.815588,5,32,281,1400),
(21.029619,105.813876,11,32.4,279,1380),
(21.029949,105.812195,7,32.1,282,1360),
(21.030325,105.810512,10,32.3,283,1340),
(21.030646,105.808753,11,33.5,281,1320),
(21.030953,105.807128,13,31,281,1300),
(21.031296,105.805354,8,33.8,282,1280),
(21.031594,105.803685,6,31.8,281,1260),
(21.031876,105.801931,11,33.2,280,1240),
(21.032212,105.800271,10,31.7,282,1220),
(21.032528,105.798564,11,32.5,281,1200),
(21.032859,105.796828,9,33.1,282,1180),
(21.033170,105.795142,15,32.1,281,1160),
(21.033178,105.793537,7,30,270,1140),
(21.032922,105.791726,15,34.2,261,1120),
(21.032589,105.790098,7,31.1,258,1100),
(21.032345,105.788419,9,31.7,261,1080),
(21.032027,105.786687,14,33,259,1060),
(21.031735,105.784947,14,33,260,1040),
(21.031460,105.783281,15,31.6,260,1020),
(21.031172,105.781574,7,32.4,260,1000),
(21.030908,105.779835,13,32.9,261,980),
(21.030702,105.778075,14,33.1,263,960),
(21.030324,105.776377,7,32.6,257,940),
(21.030113,105.774701,16,31.6,262,920),
(21.029796,105.773050,16,31.5,258,900),
(21.029546,105.771321,9,32.7,261,880),
(21.029235,105.769602,8,32.7,259,860),
(21.028983,105.767844,12,33.2,261,840),
(21.028740,105.766177,7,31.5,261,820),
(21.028944,105.765350,8,16,285,800),
(21.030190,105.766382,10,31.5,38,780),
(21.031488,105.767302,5,31.1,33,760),
(21.032885,105.768383,11,34.5,36,740),
(21.034195,105.769363,7,32,35,720),
(21.035464,105.770418,11,32.2,38,700),
(21.036763,105.771343,13,31.2,34,680),
(21.038125,105.772350,8,33.1,35,660),
(21.039417,105.773438,12,32.9,38,640),
(21.040697,105.774456,11,31.9,37,620),
(21.042051,105.775379,9,32.1,32,600),
(21.043392,105.776402,8,32.9,35,580),
(21.044639,105.777398,13,31.1,37,560),
(21.045982,105.778443,15,33.2,36,540),
(21.047264,105.779451,16,31.8,36,520),
(21.048156,105.780733,8,29.9,53,500),
(21.048672,105.782382,16,32.5,71,480),
(21.049108,105.784149,12,34.1,75,460),
(21.049607,105.785743,10,31.4,71,440),
(21.050014,105.787372,16,31.5,75,420),
(21.050469,105.789031,17,32.3,74,400),
(21.050969,105.790726,8,33.2,72,380),
(21.051377,105.792376,14,31.9,75,360),
(21.051898,105.794038,7,32.7,71,340),
(21.052290,105.795703,13,32.1,76,320),
(21.052827,105.797399,12,33.5,71,300),
(21.053224,105.799061,7,32,76,280),
(21.053714,105.800749,9,33,73,260),
(21.054184,105.802329,16,31,72,240),
(21.054651,105.804069,15,33.8,74,220),
(21.055060,105.805664,17,30.9,75,200),
(21.055529,105.807406,8,33.9,74,180),
(21.055983,105.808991,11,31,73,160),
(21.056362,105.810657,8,32,76,140),
(21.056901,105.812312,6,32.7,71,120),
(21.057297,105.814057,15,33.6,76,100),
(21.057810,105.815712,5,32.6,72,80),
(21.058252,105.817365,11,32.1,74,60),
(21.058700,105.819000,11,31.8,74,40)
) v(Lat, Lng, Acc, Spd, Hdg, Sec);

-- Phiên 2: ra khỏi vùng 25 km rồi mất tín hiệu 20 phút, 234 điểm, ~41.9 km.
INSERT INTO TrackingSessions (BookingId, CarId, DeviceUserId, DeviceLabel, Status, StopReason, ConsentAt, StartedAt, EndedAt, LastSeenAt, LastPointAt, LastLatitude, LastLongitude, LastAccuracyMeters, LastSpeedKmh, DistanceMeters, PointCount, IsOutOfZone, IsConnectionLost)
VALUES (@b2, @vinfast, @lan, N'iPhone của Lan', N'Active', N'', DATEADD(SECOND, -5890, @now), DATEADD(SECOND, -5890, @now), NULL,
        DATEADD(SECOND, -1200, @now), DATEADD(SECOND, -1200, @now), 21.273100, 106.194600, 6, 32.4, 41877, 234, 1, 1);
SET @s2 = SCOPE_IDENTITY();
INSERT INTO TrackingPoints (SessionId, BookingId, Latitude, Longitude, AccuracyMeters, SpeedKmh, Heading, RecordedAt, ReceivedAt)
SELECT @s2, @b2, v.Lat, v.Lng, v.Acc, v.Spd, v.Hdg, DATEADD(SECOND, -v.Sec, @now), DATEADD(SECOND, -v.Sec + 2, @now)
FROM (VALUES
(21.044000,105.879000,8,0,NULL,5860),
(21.044675,105.880507,12,31.2,64,5840),
(21.045460,105.882092,6,33.5,62,5820),
(21.046153,105.883619,8,31.7,64,5800),
(21.046817,105.885156,8,31.6,65,5780),
(21.047599,105.886790,7,34.3,63,5760),
(21.048302,105.888372,16,32.7,65,5740),
(21.049013,105.889912,10,32.1,64,5720),
(21.049669,105.891459,9,31.8,66,5700),
(21.050452,105.892961,14,32.1,61,5680),
(21.051145,105.894475,16,31.5,64,5660),
(21.051825,105.896127,15,33.7,66,5640),
(21.052601,105.897649,7,32.4,61,5620),
(21.053222,105.899199,9,31.5,67,5600),
(21.053949,105.900762,12,32.6,63,5580),
(21.054655,105.902351,13,32.9,65,5560),
(21.055456,105.903845,15,32.2,60,5540),
(21.056152,105.905366,7,31.6,64,5520),
(21.056834,105.906948,14,32.5,65,5500),
(21.057545,105.908480,16,32,64,5480),
(21.058242,105.910068,17,32.8,65,5460),
(21.059016,105.911608,8,32.7,62,5440),
(21.059639,105.913158,17,31.5,67,5420),
(21.060453,105.914672,15,32.6,60,5400),
(21.061067,105.916319,16,33.1,68,5380),
(21.061862,105.917798,12,31.9,60,5360),
(21.062563,105.919397,7,33,65,5340),
(21.063215,105.920997,16,32.6,66,5320),
(21.064010,105.922461,10,31.6,60,5300),
(21.064679,105.924102,10,33.4,66,5280),
(21.065418,105.925551,13,30.8,61,5260),
(21.066122,105.927129,9,32.7,64,5240),
(21.066848,105.928762,14,33.8,65,5220),
(21.067556,105.930224,15,30.8,63,5200),
(21.068232,105.931846,17,33.2,66,5180),
(21.069008,105.933344,12,32,61,5160),
(21.069648,105.934878,10,31.4,66,5140),
(21.070354,105.936428,13,32.2,64,5120),
(21.071098,105.938086,16,34.4,64,5100),
(21.071764,105.939611,11,31.5,65,5080),
(21.072876,105.940830,16,31.8,46,5060),
(21.074207,105.941886,7,33.2,37,5040),
(21.075440,105.942949,12,31.7,39,5020),
(21.076699,105.944031,12,32.3,39,5000),
(21.077955,105.945140,10,32.6,39,4980),
(21.079216,105.946165,14,31.7,37,4960),
(21.080453,105.947303,12,32.6,41,4940),
(21.081783,105.948383,8,33.4,37,4920),
(21.082988,105.949488,13,31.7,41,4900),
(21.084260,105.950565,10,32.4,38,4880),
(21.085525,105.951664,8,32.6,39,4860),
(21.086793,105.952750,7,32.5,39,4840),
(21.088010,105.953764,8,30.8,38,4820),
(21.089315,105.954901,12,33.7,39,4800),
(21.090505,105.955956,7,30.9,40,4780),
(21.091795,105.957117,6,33.7,40,4760),
(21.093027,105.958118,8,30.9,37,4740),
(21.094334,105.959299,7,34.2,40,4720),
(21.095611,105.960344,10,32.2,37,4700),
(21.096815,105.961431,6,31.5,40,4680),
(21.098127,105.962495,7,32.9,37,4660),
(21.099368,105.963592,13,32.2,39,4640),
(21.100598,105.964699,9,32.1,40,4620),
(21.101844,105.965726,10,31.5,38,4600),
(21.103137,105.966817,9,32.9,38,4580),
(21.104383,105.967926,7,32.4,40,4560),
(21.105653,105.969003,12,32.4,38,4540),
(21.106957,105.970093,8,33.1,38,4520),
(21.108170,105.971216,5,32.1,41,4500),
(21.109432,105.972258,9,31.9,38,4480),
(21.110732,105.973395,7,33.6,39,4460),
(21.111915,105.974457,7,30.9,40,4440),
(21.113208,105.975575,16,33.3,39,4420),
(21.114420,105.976577,7,30.6,38,4400),
(21.115785,105.977661,8,34,37,4380),
(21.116968,105.978828,16,32.2,43,4360),
(21.118209,105.979841,15,31.2,37,4340),
(21.119469,105.980973,14,32.9,40,4320),
(21.120758,105.982053,7,32.7,38,4300),
(21.122070,105.983181,10,33.7,39,4280),
(21.123234,105.984203,6,30.1,39,4260),
(21.124562,105.985236,8,32.8,36,4240),
(21.125739,105.986343,10,31.4,41,4220),
(21.127107,105.987443,9,34.2,37,4200),
(21.128299,105.988526,8,31.3,40,4180),
(21.129541,105.989673,12,32.8,41,4160),
(21.130630,105.990945,14,32.2,47,4140),
(21.131523,105.992337,5,31.5,55,4120),
(21.132407,105.993725,8,31.4,56,4100),
(21.133443,105.995245,9,35.1,54,4080),
(21.134263,105.996606,15,30.2,57,4060),
(21.135249,105.998047,12,33.4,54,4040),
(21.136199,105.999450,5,32.4,54,4020),
(21.137041,106.000872,10,31.5,58,4000),
(21.137959,106.002306,13,32.5,56,3980),
(21.138948,106.003780,11,33.9,54,3960),
(21.139883,106.005213,17,32.6,55,3940),
(21.140827,106.006530,7,31,52,3920),
(21.141676,106.008028,15,32.7,59,3900),
(21.142613,106.009422,16,32.1,54,3880),
(21.143578,106.010809,14,32.3,53,3860),
(21.144427,106.012266,8,32.1,58,3840),
(21.145388,106.013644,14,32.1,53,3820),
(21.146352,106.015062,6,32.8,54,3800),
(21.147286,106.016544,10,33.4,56,3780),
(21.148116,106.017924,6,30.7,57,3760),
(21.149065,106.019392,12,33.3,55,3740),
(21.150047,106.020790,5,32.7,53,3720),
(21.150945,106.022259,6,32.8,57,3700),
(21.151858,106.023637,13,31.6,55,3680),
(21.152844,106.025042,9,32.8,53,3660),
(21.153742,106.026500,10,32.6,57,3640),
(21.154635,106.027875,14,31.3,55,3620),
(21.155530,106.029370,16,33.2,57,3600),
(21.156517,106.030750,13,32.4,53,3580),
(21.157421,106.032113,17,31.2,55,3560),
(21.158362,106.033600,7,33.5,56,3540),
(21.159278,106.034951,8,31.2,54,3520),
(21.160224,106.036415,6,33.2,55,3500),
(21.161053,106.037838,6,31.3,58,3480),
(21.162013,106.039271,11,32.9,54,3460),
(21.162965,106.040741,5,33.4,55,3440),
(21.163893,106.042161,5,32.4,55,3420),
(21.164840,106.043511,12,31.5,53,3400),
(21.165731,106.044892,17,31.3,55,3380),
(21.166634,106.046359,7,32.8,57,3360),
(21.167622,106.047788,6,33.2,53,3340),
(21.168524,106.049195,8,31.9,55,3320),
(21.169385,106.050688,16,32.8,58,3300),
(21.170351,106.052096,11,32.6,54,3280),
(21.171322,106.053515,15,32.8,54,3260),
(21.172171,106.054874,8,30.5,56,3240),
(21.173166,106.056259,8,32.6,52,3220),
(21.173998,106.057686,14,31.4,58,3200),
(21.174945,106.059214,9,34.2,56,3180),
(21.175882,106.060588,5,31.8,54,3160),
(21.176752,106.062056,5,32.5,58,3140),
(21.177768,106.063476,11,33.4,52,3120),
(21.178615,106.064837,8,30.5,56,3100),
(21.179631,106.066228,7,33,52,3080),
(21.180457,106.067743,10,32.8,60,3060),
(21.181392,106.069150,14,32.2,55,3040),
(21.182369,106.070502,8,31.9,52,3020),
(21.183256,106.071982,15,32.8,57,3000),
(21.184254,106.073412,6,33.3,53,2980),
(21.185103,106.074751,14,30.2,56,2960),
(21.185988,106.076215,10,32.6,57,2940),
(21.187087,106.077632,16,34.4,50,2920),
(21.188081,106.078914,17,31.1,50,2900),
(21.188978,106.080263,14,30.9,55,2880),
(21.190045,106.081713,16,34.5,52,2860),
(21.191067,106.083048,13,32.2,51,2840),
(21.191984,106.084455,10,32,55,2820),
(21.193079,106.085719,7,32.2,47,2800),
(21.194011,106.087185,13,33.1,56,2780),
(21.195008,106.088489,7,31.5,51,2760),
(21.195991,106.089881,16,32.6,53,2740),
(21.197052,106.091264,6,33.4,51,2720),
(21.197979,106.092612,16,31.2,54,2700),
(21.199012,106.093966,15,32.6,51,2680),
(21.200049,106.095268,6,32,50,2660),
(21.201021,106.096720,8,33.4,54,2640),
(21.201969,106.098050,8,31.2,53,2620),
(21.202951,106.099353,15,31.3,51,2600),
(21.204033,106.100816,10,34.8,52,2580),
(21.205010,106.102096,8,30.9,51,2560),
(21.206002,106.103539,7,33.4,54,2540),
(21.206989,106.104797,10,30.7,50,2520),
(21.207931,106.106265,16,33.3,55,2500),
(21.208987,106.107558,10,32.1,49,2480),
(21.209953,106.108982,12,32.8,54,2460),
(21.210982,106.110246,16,31.3,49,2440),
(21.211947,106.111618,17,32.1,53,2420),
(21.212944,106.113083,8,33.8,54,2400),
(21.213909,106.114409,8,31.4,52,2380),
(21.214981,106.115817,5,33.9,51,2360),
(21.215955,106.117132,8,31.3,52,2340),
(21.216991,106.118467,11,32.4,50,2320),
(21.217902,106.119852,14,31.6,55,2300),
(21.218960,106.121207,15,33,50,2280),
(21.219938,106.122546,11,31.7,52,2260),
(21.220895,106.123933,7,32.2,54,2240),
(21.221983,106.125245,11,32.8,48,2220),
(21.222973,106.126691,15,33.5,54,2200),
(21.223926,106.127996,13,30.9,52,2180),
(21.224977,106.129368,8,33.1,51,2160),
(21.225929,106.130735,13,31.8,53,2140),
(21.226939,106.132154,8,33.3,53,2120),
(21.227888,106.133439,17,30.6,52,2100),
(21.228928,106.134903,10,34.3,53,2080),
(21.229879,106.136243,15,31.4,53,2060),
(21.230963,106.137533,9,32.4,48,2040),
(21.231884,106.138904,17,31.5,54,2020),
(21.232933,106.140324,10,33.8,52,2000),
(21.233900,106.141620,17,31,51,1980),
(21.234912,106.142997,13,32.7,52,1960),
(21.235892,106.144380,12,32.4,53,1940),
(21.236868,106.145771,13,32.5,53,1920),
(21.237843,106.147087,9,31.4,51,1900),
(21.238847,106.148502,15,33.2,53,1880),
(21.239886,106.149843,7,32.5,50,1860),
(21.240950,106.151166,13,32.6,49,1840),
(21.241879,106.152614,7,32.8,55,1820),
(21.242887,106.153897,11,31.3,50,1800),
(21.243946,106.155228,5,32.6,49,1780),
(21.244977,106.156638,6,33.4,52,1760),
(21.245907,106.157927,7,30.4,52,1740),
(21.246908,106.159282,14,32.3,52,1720),
(21.247942,106.160670,14,33.1,51,1700),
(21.249001,106.162015,6,32.8,50,1680),
(21.249941,106.163463,13,32.9,55,1660),
(21.250904,106.164743,16,30.7,51,1640),
(21.252012,106.166088,14,33.5,49,1620),
(21.253024,106.167437,16,32.3,51,1600),
(21.253980,106.168797,13,31.8,53,1580),
(21.255038,106.170223,8,34,51,1560),
(21.256044,106.171581,9,32.4,52,1540),
(21.256989,106.172954,10,31.8,54,1520),
(21.258013,106.174264,7,31.9,50,1500),
(21.258951,106.175616,8,31.4,53,1480),
(21.259998,106.176928,11,32.2,49,1460),
(21.261081,106.178271,13,33.1,49,1440),
(21.262071,106.179654,12,32.5,52,1420),
(21.262987,106.181094,9,32.5,56,1400),
(21.264071,106.182420,8,32.9,49,1380),
(21.265001,106.183728,16,30.7,53,1360),
(21.266083,106.185072,10,33.1,49,1340),
(21.267003,106.186444,12,31.5,54,1320),
(21.268017,106.187847,11,33.1,52,1300),
(21.269017,106.189142,17,31.4,50,1280),
(21.270069,106.190558,17,33.8,51,1260),
(21.271132,106.191942,15,33.5,50,1240),
(21.272052,106.193277,8,31,54,1220),
(21.273100,106.194600,6,32.4,50,1200)
) v(Lat, Lng, Acc, Spd, Hdg, Sec);

-- Phiên 3: chuyến đã xong (2 ngày), 186 điểm, ~32.9 km; ODO ghi nhận 35 km.
INSERT INTO TrackingSessions (BookingId, CarId, DeviceUserId, DeviceLabel, Status, StopReason, ConsentAt, StartedAt, EndedAt, LastSeenAt, LastPointAt, LastLatitude, LastLongitude, LastAccuracyMeters, LastSpeedKmh, DistanceMeters, PointCount, IsOutOfZone, IsConnectionLost)
VALUES (@b3, @geely, @minh, N'Điện thoại của Minh (Android)', N'Stopped', N'Chuyến đã kết thúc', DATEADD(SECOND, -592740, @now), DATEADD(SECOND, -592740, @now), DATEADD(SECOND, -507540, @now),
        DATEADD(SECOND, -507600, @now), DATEADD(SECOND, -507600, @now), 21.028500, 105.854200, 16, 0, 32915, 186, 0, 0);
SET @s3 = SCOPE_IDENTITY();
INSERT INTO TrackingPoints (SessionId, BookingId, Latitude, Longitude, AccuracyMeters, SpeedKmh, Heading, RecordedAt, ReceivedAt)
SELECT @s3, @b3, v.Lat, v.Lng, v.Acc, v.Spd, v.Hdg, DATEADD(SECOND, -v.Sec, @now), DATEADD(SECOND, -v.Sec + 2, @now)
FROM (VALUES
(21.028500,105.854200,10,0,NULL,592680),
(21.027896,105.852633,17,31.7,248,592660),
(21.027374,105.851026,5,31.8,251,592640),
(21.026700,105.849355,12,34,247,592620),
(21.026075,105.847754,13,32.4,247,592600),
(21.025583,105.846200,6,30.7,251,592580),
(21.024931,105.844588,8,32.8,247,592560),
(21.024382,105.842906,8,33.3,251,592540),
(21.023771,105.841314,7,32.2,248,592520),
(21.023212,105.839744,11,31.4,249,592500),
(21.022614,105.838145,7,32.2,248,592480),
(21.021951,105.836495,17,33.6,247,592460),
(21.021385,105.834928,16,31.4,249,592440),
(21.020757,105.833366,9,31.8,247,592420),
(21.020198,105.831684,16,33.4,250,592400),
(21.019579,105.830151,12,31.2,247,592380),
(21.019053,105.828488,6,32.8,251,592360),
(21.018427,105.826925,14,31.8,247,592340),
(21.017790,105.825233,17,34.1,248,592320),
(21.017215,105.823609,13,32.4,249,592300),
(21.016385,105.822233,13,30.6,237,592280),
(21.015232,105.821009,15,32.5,225,592260),
(21.014099,105.819782,17,32.2,225,592240),
(21.013020,105.818522,9,31.9,227,592220),
(21.011863,105.817369,16,31.6,223,592200),
(21.010787,105.816070,11,32.4,228,592180),
(21.009616,105.814794,7,33.4,225,592160),
(21.008454,105.813572,9,32.6,224,592140),
(21.007307,105.812334,7,32.6,225,592120),
(21.006233,105.811164,6,30.6,225,592100),
(21.005174,105.809838,12,32.6,229,592080),
(21.003948,105.808639,6,33.2,222,592060),
(21.002933,105.807380,10,31.1,229,592040),
(21.001797,105.806098,11,33,226,592020),
(21.000577,105.804950,8,32.5,221,592000),
(20.999480,105.803724,15,31.7,226,591980),
(20.998359,105.802425,9,33.1,227,591960),
(20.997237,105.801328,8,30.4,222,591940),
(20.995940,105.800195,16,33.5,219,591920),
(20.994699,105.799134,11,31.8,219,591900),
(20.993386,105.798057,10,33.1,217,591880),
(20.992192,105.796883,14,32.4,223,591860),
(20.990928,105.795855,6,31.8,217,591840),
(20.989692,105.794708,8,32.7,221,591820),
(20.988444,105.793653,8,31.8,218,591800),
(20.987185,105.792584,11,32.2,218,591780),
(20.985922,105.791527,10,32.1,218,591760),
(20.984631,105.790402,16,33.3,219,591740),
(20.983399,105.789292,14,32.2,220,591720),
(20.982127,105.788163,8,33.1,220,591700),
(20.980972,105.787068,15,30.9,222,591680),
(20.979663,105.786072,8,32.1,215,591660),
(20.978467,105.784977,5,31.5,221,591640),
(20.977193,105.783873,11,32.8,219,591620),
(20.975961,105.782763,8,32.2,220,591600),
(20.974636,105.781661,14,33.6,218,591580),
(20.973468,105.780527,16,31.6,222,591560),
(20.972226,105.779436,5,32.1,219,591540),
(20.971848,105.779246,10,8.4,205,591520),
(20.973029,105.780458,13,32.8,44,591500),
(20.974240,105.781549,10,31.7,40,591480),
(20.975444,105.782783,6,33.4,44,591460),
(20.976609,105.783894,6,31.2,42,591440),
(20.977868,105.785050,11,33.2,41,591420),
(20.979026,105.786159,5,31.1,42,591400),
(20.980241,105.787409,15,33.7,44,591380),
(20.981350,105.788572,5,31,44,591360),
(20.982549,105.789720,13,32.2,42,591340),
(20.983835,105.790875,7,33.6,40,591320),
(20.985028,105.792024,9,32.1,42,591300),
(20.986179,105.793205,15,31.9,44,591280),
(20.987107,105.794608,7,32.1,55,591260),
(20.988066,105.795926,12,31.2,52,591240),
(20.989041,105.797378,8,33.4,54,591220),
(20.989979,105.798722,14,31.3,53,591200),
(20.991005,105.800171,15,34,53,591180),
(20.992005,105.801533,5,32.4,52,591160),
(20.992894,105.802923,15,31.5,56,591140),
(20.993872,105.804255,11,31.7,52,591120),
(20.994877,105.805584,17,32,51,591100),
(20.995885,105.807005,12,33.3,53,591080),
(20.996774,105.808343,17,30.7,55,591060),
(20.997840,105.809748,14,33.8,51,591040),
(20.998811,105.811106,15,32,53,591020),
(20.999685,105.812560,15,32.3,57,591000),
(21.000676,105.813895,12,31.9,52,590980),
(21.001671,105.815337,12,33.5,54,590960),
(21.002610,105.816710,15,31.8,54,590940),
(21.003618,105.818024,10,31.8,51,590920),
(21.004625,105.819393,12,32.6,52,590900),
(21.005587,105.820796,6,32.5,54,590880),
(21.006524,105.822159,16,31.6,54,590860),
(21.007437,105.823565,8,32,55,590840),
(21.008488,105.824942,6,33.2,51,590820),
(21.009475,105.826311,7,32.3,52,590800),
(21.010367,105.827710,10,31.6,56,590780),
(21.011354,105.829078,17,32.3,52,590760),
(21.012311,105.830477,13,32.4,54,590740),
(21.013293,105.831886,6,32.8,53,590720),
(21.014254,105.833264,12,32.1,53,590700),
(21.015168,105.834721,7,32.8,56,590680),
(21.016154,105.836031,10,31.4,51,590660),
(21.017082,105.837405,11,31.7,54,590640),
(21.018043,105.838821,16,32.7,54,590620),
(21.019014,105.840294,13,33.7,55,590600),
(21.019884,105.841604,11,30,55,590580),
(21.020843,105.843096,12,33.8,55,590560),
(21.021805,105.844422,10,31.4,52,590540),
(21.022816,105.845872,13,33.8,53,590520),
(21.023781,105.847269,11,32.5,53,590500),
(21.024716,105.848660,13,32,54,590480),
(21.025637,105.849961,16,30.5,53,590460),
(21.026563,105.851402,9,32.7,55,590440),
(21.027531,105.852776,11,32.2,53,590420),
(21.028500,105.854200,13,32.9,54,590400),
(21.028500,105.854200,7,0,NULL,509000),
(21.029683,105.855332,10,31.7,42,508980),
(21.030892,105.856489,8,32.4,42,508960),
(21.032152,105.857654,10,33.3,41,508940),
(21.033348,105.858829,9,32.5,43,508920),
(21.034657,105.860005,14,34.2,40,508900),
(21.035883,105.861068,7,31.6,39,508880),
(21.037106,105.862193,11,32.3,41,508860),
(21.038340,105.863453,13,34.1,44,508840),
(21.039504,105.864532,16,30.8,41,508820),
(21.040306,105.865983,10,31.5,59,508800),
(21.040753,105.867652,15,32.4,74,508780),
(21.041260,105.869302,14,32.5,72,508760),
(21.041773,105.871031,13,33.9,72,508740),
(21.042140,105.872685,10,31.8,77,508720),
(21.042679,105.874307,9,32.2,70,508700),
(21.043177,105.875984,15,32.9,72,508680),
(21.043648,105.877651,12,32.5,73,508660),
(21.044026,105.879387,9,33.3,77,508640),
(21.044093,105.881070,15,31.5,88,508620),
(21.044166,105.882874,14,33.7,88,508600),
(21.044335,105.884624,7,32.9,84,508580),
(21.044399,105.886313,6,31.6,88,508560),
(21.044525,105.888052,12,32.6,86,508540),
(21.044566,105.889840,9,33.4,89,508520),
(21.044704,105.891558,8,32.2,85,508500),
(21.044786,105.893316,11,32.9,87,508480),
(21.044847,105.895000,6,31.5,88,508460),
(21.044985,105.896808,16,33.9,85,508440),
(21.044138,105.898157,11,30.4,124,508420),
(21.043059,105.899503,16,33.2,131,508400),
(21.042000,105.900898,8,33.6,129,508380),
(21.040990,105.902254,16,32.4,129,508360),
(21.039992,105.903608,6,32.2,128,508340),
(21.038846,105.904962,6,34.1,132,508320),
(21.037850,105.906237,9,31.1,130,508300),
(21.036859,105.907630,9,32.7,127,508280),
(21.035749,105.908907,13,32.6,133,508260),
(21.034973,105.909601,11,20.2,140,508240),
(21.034789,105.907813,9,33.6,264,508220),
(21.034498,105.906156,16,31.5,259,508200),
(21.034345,105.904381,12,33.3,265,508180),
(21.034101,105.902625,16,33.2,262,508160),
(21.033910,105.900956,14,31.4,263,508140),
(21.033611,105.899256,15,32.3,259,508120),
(21.033470,105.897440,14,34,265,508100),
(21.033231,105.895806,15,30.9,261,508080),
(21.032979,105.894061,15,33,261,508060),
(21.032743,105.892303,11,33.2,262,508040),
(21.032586,105.890572,15,32.5,264,508020),
(21.032386,105.888811,17,33.1,263,508000),
(21.032175,105.887071,5,32.8,263,507980),
(21.031936,105.885363,8,32.2,261,507960),
(21.031710,105.883679,5,31.8,262,507940),
(21.031456,105.881888,5,33.9,261,507920),
(21.031303,105.880143,6,32.7,265,507900),
(21.031092,105.878498,11,31,262,507880),
(21.030877,105.876750,14,32.9,262,507860),
(21.030594,105.875067,11,32,260,507840),
(21.030372,105.873243,16,34.4,263,507820),
(21.030240,105.871515,10,32.4,265,507800),
(21.030024,105.869867,16,31.1,262,507780),
(21.029799,105.868097,10,33.4,262,507760),
(21.029620,105.866292,9,33.9,264,507740),
(21.029548,105.864569,9,32.2,267,507720),
(21.029302,105.862925,12,31.1,261,507700),
(21.029143,105.861128,12,33.7,265,507680),
(21.028974,105.859374,17,32.9,264,507660),
(21.028874,105.857623,6,32.8,266,507640),
(21.028636,105.855968,10,31.3,261,507620),
(21.028500,105.854200,16,33.1,265,507600)
) v(Lat, Lng, Acc, Spd, Hdg, Sec);

INSERT INTO TrackingAlerts (BookingId, SessionId, CarId, Kind, Message, Latitude, Longitude, CreatedAt, AcknowledgedByUserId, AcknowledgedAt) VALUES
(@b2, @s2, @vinfast, N'OutOfZone', N'Xe 30K-166.03 đã ra khỏi vùng theo dõi (bán kính 25 km)', 21.166634, 106.046359, DATEADD(SECOND, -3360, @now), NULL, NULL),
(@b2, @s2, @vinfast, N'ConnectionLost', N'Mất tín hiệu GPS của xe 30K-166.03 hơn 5 phút', 21.273100, 106.194600, DATEADD(SECOND, -900, @now), NULL, NULL);


-- Đơn demo là đơn trên sàn: cần QuoteSnapshot (điều kiện thuê đã chốt, dạng QuoteDto) để backend không coi là đơn cũ.
UPDATE b SET QuoteSnapshot = (
    SELECT N'Giá đã gồm VAT (dữ liệu mẫu)' AS TaxNote,
           c.Brand + N' ' + c.Model AS CarName, c.LicensePlate, c.Policies AS CarPolicies,
           COALESCE(b.DeliveryAddress, c.RentalLocation) AS PickupLocation,
           b.CarId, b.StartDate, b.EndDate, c.DailyKmLimit, c.ExtraKmPrice,
           CEILING(DATEDIFF(MINUTE, b.StartDate, b.EndDate) / 1440.0) AS RentalDays,
           JSON_QUERY(N'[]') AS DailyPrices,
           b.CommissionPercent, b.CommissionAmount, b.RentalSubtotal, b.DeliveryFee,
           CAST(30 AS decimal(5,2)) AS DepositPercent, CAST(0 AS decimal(18,2)) AS DiscountAmount, b.PromotionCode,
           b.TotalPrice, b.DepositRequired, b.SecurityDepositRequired,
           CAST(0 AS decimal(5,2)) AS NoShowFeePercent, CAST(0 AS decimal(5,2)) AS CancellationFeePercent,
           N'demo' AS Fingerprint, N'draft-v1' AS PolicyVersion, b.StartDate AS ValidUntil
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)
FROM Bookings b
JOIN Cars c ON c.Id = b.CarId
JOIN Users u ON u.Id = b.UserId
WHERE (b.QuoteSnapshot IS NULL OR b.QuoteSnapshot = N'') AND u.Email LIKE N'%@rentalcars.test';

-- Quy trình mới: xe đặt nhanh và cách giữ cọc (giao trực tiếp chủ xe).
UPDATE Cars SET InstantBook = 1, DepositMethod = N'CashAtPickup' WHERE Brand = N'Mazda' AND Model = N'3 1.5 Luxury';
UPDATE Cars SET InstantBook = 1, DepositMethod = N'CashAtPickup' WHERE Brand = N'VinFast' AND Model = N'Lux A2.0';
UPDATE Cars SET InstantBook = 0, DepositMethod = N'None' WHERE Brand = N'Geely' AND Model = N'Coolray Flagship';
UPDATE Cars SET InstantBook = 0, DepositMethod = N'Motorbike' WHERE Brand = N'Ford' AND Model = N'Everest Titanium';
-- Đơn mẫu đã chuyển tiền bảo đảm qua sàn giữ quy trình cũ.
UPDATE b SET DepositMethod = N'Platform' FROM Bookings b
WHERE EXISTS (SELECT 1 FROM BookingTransactions t WHERE t.BookingId = b.Id AND t.Kind = N'SecurityDeposit' AND t.Status IN (N'Paid', N'PendingConfirmation'));

COMMIT;
PRINT N'Đã thêm dữ liệu mẫu.';
