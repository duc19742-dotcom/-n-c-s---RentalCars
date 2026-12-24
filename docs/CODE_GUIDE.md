# Cách đọc code của web thuê xe

## Kiến trúc

`HTML + JavaScript → Controller → Service → Repository → AppDbContext → SQL Server`.

- **Controller** đọc HTTP, JWT và vai trò rồi gọi Service. Không tin userId hay chủ xe do trình duyệt gửi lên.
- **DTO** mô tả dữ liệu nhận/trả, có kiểm tra hợp lệ. Mỗi DTO một file.
- **Service** kiểm tra quyền, trạng thái, tính tiền và quyết định chuyển bước.
- **Repository** đọc/ghi dữ liệu. Thao tác tiền và lịch chạy trong transaction, có khóa dòng.
- **Model** là bảng dữ liệu. `JsonIgnore` chặn lộ dữ liệu nội bộ.
- **BackgroundServices** chạy định kỳ: hết hạn giữ chỗ, tự xác nhận biên bản, gửi thư, quét rủi ro, theo dõi GPS.
- **Options** chứa chính sách (tiền trả trước, phí trễ, bậc phí hủy…), đọc từ `appsettings.json`.
- **Extensions/MarketplaceServiceExtensions.cs** đăng ký các service; `Program.cs` gọi một lần.

Giao diện không dùng framework. Các file dùng chung:

| File | Việc |
| --- | --- |
| `js/common.js` | Phiên đăng nhập (tự gia hạn), `escapeText`, hộp thoại `UI.form / UI.confirm / UI.toast` |
| `js/marketplace-api.js` | `Market`: gọi API, định dạng tiền, ngày, trạng thái |
| `js/site.js` | Thanh menu, menu bên theo vai trò, chuông thông báo, tìm nhanh |
| `js/enhance.js` | Tự thêm tìm kiếm, phân trang cho bảng; lịch chọn ngày; thanh lưu dính đáy |
| `js/car-ui.js` | Thẻ xe, nút yêu thích, bảng tính tiền, bảng phí hủy |
| `css/site.css` | Trang cho khách. `css/app.css`: trang chủ xe, nhân viên, quản trị |

Sửa JS hoặc CSS thì tăng số `?v=` ở mọi trang (kiểm thử bắt buộc cả web dùng chung một số), nếu không người dùng còn thấy bản cũ.

## Thứ tự nên đọc

### 1. Tìm xe

`cars.html → js/cars.js → CarSearchController → CarSearchService → CarSearchRepository`.

Server lọc xe đã duyệt, chủ xe đã duyệt, giấy tờ còn hạn và lịch trống; có sắp xếp, phân trang. `CarListing` gộp xe với số sao, số chuyến. `PublicCar` quyết định khách được thấy gì: không có biển số, không có địa chỉ chính xác (chỉ khu vực và vị trí làm tròn từ `GeoArea`), không có hoa hồng.

`car-details.html → js/car-details.js` hiện ảnh, lịch trống (`car-calendar.js`), phụ phí, chính sách hủy, đánh giá, xe tương tự. Yêu thích: `FavoritesController`; chưa đăng nhập thì lưu trên máy, đăng nhập rồi thì theo tài khoản.

Ảnh xe đi qua `/thumb/{480|960|1600}/…` (`ThumbnailsController`, `ImageOptimizer`): server thu nhỏ một lần, lưu ở `App_Data/thumbs`.

### 2. Báo giá và đặt xe

`booking.html → js/booking.js → POST /api/car-search/quote → QuoteService`.

Ba bước: lịch và nơi nhận → giấy tờ → thanh toán. `BookingDraft` giữ lựa chọn trong phiên trình duyệt nên đăng nhập giữa chừng không mất.

`QuoteService` tính theo khối 24 giờ, mỗi ngày lấy giá thường, cuối tuần hoặc ngày lễ (`HolidayCalendar`: lễ dương lịch, Tết và Giỗ Tổ theo âm lịch). Giờ lẻ tính theo `OvertimeRule`. Giao xe tính theo km từ vị trí xe đến điểm khách chọn (`GeoMath` × `RoadFactor`), có mức tối thiểu và quãng đường tối đa. `PublicQuote` bỏ hoa hồng trước khi trả về trình duyệt.

`POST /api/bookings → BookingsController → BookingService → BookingRepository.AddAsync`.

Repository khóa xe, kiểm tra lại giấy phép, lịch, giấy tờ, tính lại báo giá rồi so với `QuoteFingerprint`. Khớp mới lưu booking kèm `QuoteSnapshot`. Giá xe đổi sau đó không sửa đơn cũ.

Giấy phép lái xe **đang chờ duyệt vẫn đặt được**; phải được duyệt trước lúc giao xe (`InspectionService` kiểm tra lại).

### 3. Đăng ký chủ xe và đăng xe

`host.html → js/host.js → HostsController → HostService → HostRepository`.

Tài khoản khách đăng ký thêm hồ sơ chủ xe. Bị từ chối thì sửa trên thông tin cũ rồi gửi lại.

`host-cars.html` liệt kê xe, `host-car.html → js/host-car.js → /api/hosts/cars` thêm và sửa. Đổi giá, cọc, giao xe thì xe vẫn hiển thị; đổi thông tin xe, ảnh, giấy tờ thì sàn duyệt lại (`HostService.SameListing`). `rowversion` chặn lưu đè từ tab cũ. Xe thiếu giấy tờ thì không duyệt được.

`admin-marketplace.html` duyệt chủ xe và xe. `admin-cars.html` xem toàn bộ xe, tạm ẩn, mở lại, tạo xe hộ chủ xe. Thao tác của quản trị được ghi vào `PlatformAudit`.

Giấy tờ xe chỉ lấy được qua `/api/hosts/cars/{id}/documents`. `PrivateDocumentValidator` kiểm tra file thuộc đúng tài khoản đã tải lên.

### 4. Lịch xe

`host-calendar.html → HostCalendarController → HostCalendarService → HostCalendarRepository`. `host-month.js` vẽ lịch tháng.

Chủ xe chặn ngày bảo trì hoặc tự dùng. Chặn lịch và đặt xe cùng khóa dòng xe nên không ghi trùng. Trả xe xong, hệ thống tự chặn thêm `TurnaroundMinutes` để vệ sinh.

### 5. Trang chuyến và thanh toán

`trips.html → js/trips.js`; `trip.html → js/trip.js`.

Trang chuyến tách theo việc: `trip-pay.js` (mã VietQR), `trip-payments.js` (đối soát), `trip-chat.js` (tin nhắn), `trip-inspections.js` và `trip-checklist.js` (biên bản), `trip-cancellations.js`, `trip-changes.js` (gia hạn), `trip-payouts.js`, `trip-documents.js`, `trip-host-decision.js`, `trip-reviews.js`. `trip-actions.js` điều phối, `trip-forms.js` gửi form, `trip.js` dựng trang.

Xe đặt nhanh vào thẳng `AwaitingDeposit`; xe thường chờ chủ xe đồng ý (`RentalBookingService.DecideAsync`).

`POST /api/rental-bookings/{id}/pay → BookingTransactionService.PayAsync` mở khoản cần trả: 30% hoặc toàn bộ. Tiền được xác nhận bằng một trong ba cách: ngân hàng báo về (`BankPaymentsController`), nút giả lập khi trình diễn, hoặc nhân viên đối soát ở `admin-reconcile.html`.

- Chuyển thiếu: ghi đúng số đã nhận, còn lại vẫn phải trả.
- Chuyển thừa: tách `Overpayment` và khoản chờ hoàn, không tính vào thu nhập chủ xe.
- Đủ tiền giữ chỗ: chuyến thành `Confirmed`, lập hợp đồng.

`BookingBalance` là nơi duy nhất cộng số dư, chỉ từ giao dịch `Paid`. Mã ngân hàng trong `BankMovement` là duy nhất nên không dùng lại được biên lai.

Sau khi xác nhận, hai bên mới thấy số điện thoại, địa chỉ và biển số (`RentalAccess.ContactVisible`). Trước đó `BookingMessageService` che số điện thoại và email viết trong tin nhắn.

### 6. Hủy, gia hạn, không đến nhận, trả sớm

- **Hủy** (`CancellationService`, `CancellationPolicy`): khách xem trước số tiền hoàn rồi mới bấm hủy, hệ thống tự tính và hủy ngay. Miễn phí trong 60 phút sau khi thanh toán; sau đó giữ 10%, 50% hoặc 100% tiền giữ chỗ tùy còn cách giờ nhận bao lâu. Chủ xe hủy thì khách được hoàn đủ. Chỉ khi còn khoản chuyển chưa đối soát mới cần nhân viên xử lý.
- **Hoàn tiền**: nhân viên chuyển khoản thật rồi ghi mã giao dịch; màn hình hiện sẵn tài khoản nhận của khách.
- **Gia hạn** (`BookingChangeService`): khách xem giá, gửi yêu cầu; chủ xe duyệt sau khi hệ thống kiểm tra lịch.
- **Không đến nhận**: chủ xe báo sau giờ hẹn ít nhất 1 giờ, nhân viên xác minh.
- **Trả sớm** (`EarlyReturnRefundService`): chủ xe đề xuất khoản giảm, khách đồng ý mới hoàn.

`BookingExpiryWorker` chỉ hủy đơn quá hạn khi chưa nhận đồng nào.

### 7. Giao và nhận lại xe

`RentalInspectionsController → InspectionService`:

1. Chủ xe lập biên bản: ảnh, đồng hồ km, nhiên liệu, phụ kiện. Mở trước giờ hẹn `HandoverOpenHours` giờ.
2. Khách xem và xác nhận thì chuyến bắt đầu. Quá 2 giờ không phản hồi thì hệ thống tự xác nhận.
3. Trả xe: phí vượt km và phí trễ được tính sẵn. Trễ dưới 30 phút không tính; sau đó 70.000 ₫/giờ; từ 5 giờ tính một ngày.
4. Khách xác nhận thì chuyến hoàn tất. Quá 24 giờ thì tự xác nhận. Đang có khiếu nại thì dừng.

Mức phí lấy từ báo giá đã chốt lúc đặt, không lấy theo giá hiện tại.

`BookingDocumentService` tạo hợp đồng HTML để in hoặc lưu PDF. `admin-contracts.html` liệt kê hợp đồng.

### 8. Hoa hồng và chi tiền cho chủ xe

`HostPayoutsController → HostPayoutService`.

Chủ xe nhận = tiền thuê sau giảm giá + phụ phí − hoa hồng 10% trên tiền thuê − tiền mặt chủ xe đã thu tại chỗ. Chuyến hoàn tất và đủ điều kiện thì khoản chi tự được lập. Quản trị chuyển khoản rồi ghi nhận từng khoản hoặc nhiều khoản một lần ở `host-payouts.html`.

`RevenueReportService` chỉ tính thu nhập từ khoản đã chi, tách riêng khoản đang chờ. Chủ xe chỉ thấy số của mình.

### 9. Thông báo, hỗ trợ, đánh giá, ưu đãi

- **Thông báo**: gọi `INotifier.ToUser` hoặc `ToStaff`. Một lần gọi tạo cả thông báo trên web và thư chờ gửi trong `EmailOutbox`; `EmailOutboxWorker` gửi sau và thử lại khi lỗi. Tài khoản không có email thì chỉ có thông báo trên web.
- **Hỗ trợ**: `support.html → SupportTicketsController → SupportService`. Khiếu nại gắn với một chuyến sẽ chặn chi tiền đến khi giải quyết xong.
- **Đánh giá**: chỉ khách của chuyến đã hoàn tất, mỗi chuyến một lần. Quản trị ẩn phải ghi lý do.
- **Mã ưu đãi**: do chủ xe tạo, chỉ áp dụng cho xe của mình.

### 10. Phát hiện giao dịch bất thường

`risk-alerts.html → js/risk-alerts.js → RiskAlertsController → FraudDetectionService → FraudRepository`.

- **Luật hành vi** nằm trong `FraudRules` (hàm thuần, có test): đặt rồi hủy/để hết hạn giữ chỗ nhiều lần (chỉ đếm hủy do khách gửi, không đếm chủ xe từ chối), đặt dồn dập, giữ nhiều xe trùng giờ, giá trị đơn lệch mẫu so với trung vị lịch sử của chính khách (hoặc khách mới đặt đơn giá trị cao), chuyển thừa nhiều lần.
- **Giấy tờ dùng lại**: `ImageFingerprint` tính SHA-256 (trùng file) và dHash 256 bit (ảnh nén/đổi cỡ lại) cho GPLX, giấy tờ chủ xe, giấy tờ xe; so sánh giữa các tài khoản khác nhau. Thêm luật số GPLX trùng và tài khoản ngân hàng dùng chung.
- **Kích hoạt**: ngay sau khi nộp GPLX / đăng ký chủ xe / lưu xe (lỗi quét không chặn người dùng), và `FraudScanWorker` mỗi `FraudDetection:ScanIntervalMinutes` (quét bù ảnh cũ). Nhân viên bấm "Quét ngay" được.
- **Chống trùng**: `RiskAlert.DedupeKey` unique theo luật + bằng chứng. Bằng chứng đã kết luận không cảnh báo lại, trừ khi có đơn mới.
- **Kiểm tra**: Admin/Employee nhận kiểm tra → xác nhận bất thường / không vi phạm (bắt buộc ghi căn cứ, ghi PlatformAudit). Chỉ Admin được khóa tài khoản khi xác nhận (tăng TokenVersion để thu hồi phiên). Người bị cảnh báo không nhận thông báo.
- Huy hiệu rủi ro hiện cạnh hồ sơ ở màn duyệt GPLX và duyệt chủ xe (`risk-labels.js`).

### 11. Theo dõi vị trí xe bằng GPS điện thoại

`tracker.html` (điện thoại) → `POST /api/tracking/...` → `TrackingService → TrackingRepository`; xem tại `tracking.html?bookingId=` và `fleet-map.html`.

- Chỉ khách thuê hoặc chủ xe của chuyến được bật chia sẻ, phải tick đồng ý, và chỉ khi booking ở `AwaitingHandoverConfirmation`, `InProgress`, `AwaitingReturnConfirmation`. Bên còn lại nhận thông báo khi bắt đầu theo dõi. Chuyến kết thúc → worker tự dừng phiên.
- Điện thoại dùng `watchPosition`, gom điểm vào hàng đợi localStorage khi mất mạng, gửi lô mỗi `Tracking:SendIntervalSeconds`; khi đứng yên gửi lại điểm cuối làm nhịp kết nối (server bỏ trùng theo thời điểm đo). Xin Wake Lock để giữ màn hình.
- `GeoMath`: Haversine; điểm sai số > `MaxAccuracyMeters` hoặc dịch < `MinSegmentMeters` hoặc nhảy > `MaxSpeedKmh` không cộng quãng đường. Phiên lưu quãng đường cộng dồn cho bản đồ trực tiếp; trang hành trình tính lại đầy đủ (theo ngày, thời gian chạy, tốc độ, so với đồng hồ km của biên bản giao/nhận). Hai điện thoại cùng chia sẻ thì khoảng trùng giờ chỉ dùng thiết bị nhiều điểm hơn.
- Vùng theo dõi `CarGeofence` (hình tròn, chủ xe/nhân viên đặt): ra khỏi vùng (đã trừ sai số) → `TrackingAlert` OutOfZone + thông báo chủ xe; quay lại dưới 95% bán kính → BackInZone.
- `TrackingMonitorWorker` mỗi phút: không nhận dữ liệu quá `ConnectionLostMinutes` → ConnectionLost (báo chủ xe và điện thoại đang chia sẻ); có dữ liệu lại → Reconnected. Mỗi ngày xóa điểm GPS của phiên đã dừng quá `PointRetentionDays`.
- Giới hạn: trình duyệt chỉ cho định vị trên HTTPS; web không chạy nền ổn định khi khóa máy — cần app native nếu muốn theo dõi liên tục. Bản đồ dùng Leaflet với nền Esri (`map-common.js`); không dùng nền OpenStreetMap vì ghi tên Hoàng Sa, Trường Sa bằng tiếng Trung.

## Trạng thái của một chuyến

`Pending → AwaitingDeposit → Confirmed → AwaitingHandoverConfirmation → InProgress → AwaitingReturnConfirmation → Completed`.

Nhánh kết thúc sớm: `Cancelled`, `Expired`. Giao dịch, yêu cầu hủy, gia hạn và khoản chi có trạng thái riêng.

## Dữ liệu mẫu

- `scripts/seed-demo-data.sql`: tài khoản chính, 4 xe đầu, các tình huống GPS và cảnh báo rủi ro.
- `Data/Demo/DemoSeeder.cs` và `demo-data.json`: thêm chủ xe, khách, 24 xe và các chuyến đã hoàn tất kèm đánh giá. Chạy bằng `dotnet run -- --seed-demo`; chạy lại không tạo trùng, không sửa dữ liệu người dùng.
- Thêm xe mẫu: thêm một mục vào `demo-data.json`, đặt ảnh ở `wwwroot/media/cars/<key>-1.jpg` và ghi nguồn vào `media/credits.json`.

## Khi sửa tiếp

1. Thay đổi tiền hoặc trạng thái phải đi qua `RentalRepository.ChangeAsync` để có khóa và transaction.
2. Giữ thứ tự khóa: xe trước, chuyến sau, mã ưu đãi sau cùng.
3. Không cộng tiền theo trạng thái ở trình duyệt; chỉ giao dịch `Paid` mới tính.
4. Đơn cũ luôn tính theo `QuoteSnapshot`, không theo giá hiện tại.
5. Trả dữ liệu xe hay báo giá cho khách thì đi qua `PublicCar` hoặc `PublicQuote`.
6. Backend luôn kiểm tra quyền; ẩn nút trên giao diện không phải là phân quyền.
7. Đưa chữ người dùng nhập ra màn hình thì bọc `escapeText`.
8. Đổi model thì thêm migration; thêm chức năng thì thêm kiểm thử cho trường hợp sai quyền và sai trạng thái.
