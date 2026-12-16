# Cách đọc code của sàn thuê xe

## Kiến trúc giữ theo dự án cũ

`HTML + JavaScript → Controller → Service → Repository → AppDbContext → SQL Server`.

- **Controller** đọc HTTP, JWT và role; gọi Service. Không tin userId/chủ xe do trình duyệt gửi lên.
- **DTO** mô tả dữ liệu nhận/trả, có validation. Mỗi DTO nằm trong file riêng.
- **Service** kiểm tra quyền, trạng thái, tính tiền và quyết định chuyển bước.
- **Repository** truy vấn/lưu entity. Thao tác tiền và lịch được bao trong transaction, có khóa.
- **Model** lưu dữ liệu. `JsonIgnore` chặn lộ dữ liệu nội bộ hoặc vòng lặp navigation.
- **BackgroundServices** làm việc định kỳ: hết hạn giữ chỗ và gửi email.
- **Options** chứa chính sách của sàn và thông tin doanh nghiệp, tránh gắn cứng vào giao diện.
- **Extensions/MarketplaceServiceExtensions.cs** đăng ký DI cho các module mới. Program gọi một lần.

Các chức năng cũ vẫn giữ file cũ. Với booking mới, các API tiền/biên bản cũ từ chối xử lý để không tồn tại hai đường cập nhật tiền khác nhau. Booking cũ có `QuoteSnapshot` rỗng; booking sàn mới có snapshot.

## Thứ tự nên đọc

### 1. Tìm xe và chốt báo giá

`cars.html → js/cars.js → CarSearchController → CarSearchService → CarSearchRepository`.

Server lọc xe đã duyệt, chủ xe đã duyệt, giấy tờ còn hạn và lịch trống; có phân trang. Không dùng các chip trang trí làm bộ lọc giả.

`car-details.html → js/booking-form.js → POST /api/car-search/quote → QuoteService`.

QuoteService tính từng 24 giờ, cuối tuần, giao nhận, giữ chỗ, bảo đảm, hoa hồng. PromotionService kiểm tra mã do đúng chủ xe tài trợ. QuoteFingerprint tạo dấu kiểm tra toàn bộ điều kiện đã hiển thị.

`POST /api/bookings → BookingsController → BookingService → BookingRepository.AddAsync`.

Repository khóa xe, kiểm tra lại hồ sơ GPLX/lịch/giấy tờ/chủ xe, tính lại báo giá, so dấu kiểm tra. Khớp mới lưu booking, snapshot, lịch sử và thông báo. Giá xe đổi sau đó không sửa đơn cũ.

### 2. Đăng ký chủ xe và đăng xe

`host.html → js/host.js → HostsController → HostService → HostRepository`.

Tài khoản khách được đăng ký thêm hồ sơ chủ xe, không tự đổi role Admin. Hồ sơ và tài khoản nhận tiền chỉ chính chủ/Admin được xem. Chủ xe chỉ đăng xe sau khi được duyệt.

`host-car.html → js/host-car.js → /api/hosts/cars`.

Mỗi xe gắn OwnerUserId. Các sửa đổi phải kiểm duyệt lại; rowversion chặn gửi dữ liệu từ tab cũ. Không đổi danh tính xe trong lúc có đơn chưa kết thúc. Phiên bản này hỗ trợ xe tự lái tối đa 9 chỗ.

`admin-marketplace.html → js/admin-marketplace.js` cho duyệt hồ sơ, duyệt xe, khóa chủ xe, gán xe cũ chưa có chủ và xử lý đổi tài khoản qua ticket. Các thao tác lưu PlatformAudit cùng actor.

Giấy tờ xe lấy qua `/api/hosts/cars/{id}/documents`; model công khai không trả URL giấy tờ. `PrivateDocumentValidator` kiểm tra file thuộc tài khoản tải lên.

### 3. Lịch xe

`host-calendar.html → HostCalendarController → HostCalendarService → HostCalendarRepository`.

Chủ xe chặn bảo trì, vệ sinh hoặc lịch đặt trực tiếp. Tạo lịch chặn và tạo booking cùng khóa dòng xe, tránh cùng lúc ghi hai lịch trùng.
Sau khi khách xác nhận trả xe, RentalRepository tạo khoảng vệ sinh theo TurnaroundMinutes.

### 4. Chủ xe nhận đơn, khách trả tiền

`trips.html → js/trips.js`; `trip.html → js/trip.js`.

Trang chuyến tách handler thành `trip-payments.js`, `trip-cancellations.js`, `trip-changes.js`, `trip-inspections.js`, `trip-payouts.js`, `trip-documents.js`, `trip-host-decision.js` và `trip-reviews.js`. `trip-actions.js` đăng ký/điều phối; `trip-forms.js` gửi các form; `trip.js` chỉ giữ dữ liệu và dựng trang. Mỗi handler nhận context hiện tại từ trang, không tự lấy trạng thái của màn khác.

`RentalBookingsController → RentalBookingService` kiểm tra chủ xe của booking rồi mới cho chấp nhận/từ chối. Chấp nhận chuyển Pending sang AwaitingDeposit và đặt hạn giữ chỗ.

`BookingTransactionService` tạo từng khoản Rental, SecurityDeposit hoặc ExtraFee. Khách bấm đã chuyển chỉ đổi sang PendingConfirmation. Admin/Employee đối soát số tiền thực nhận và mã ngân hàng.

- Chuyển thiếu: ghi đúng số đã nhận, giữ khoản còn thiếu, không báo Paid toàn bộ.
- Chuyển thừa: tách Overpayment và PendingRefund; không tăng doanh thu của chủ xe.
- Đủ giữ chỗ: Confirmed, bỏ hạn tự hủy, lập hợp đồng snapshot.
- Đủ tiền thuê và bảo đảm: mới đủ điều kiện bàn giao.

`BookingBalance` là nơi duy nhất cộng số dư từ giao dịch Paid. `BankMovement` có unique reference trên toàn bộ thu/chi để không dùng lại biên lai.

### 5. Hủy, gia hạn, không đến nhận và trả sớm

- **CancellationService**: khách/chủ xe yêu cầu; sàn duyệt. Đối soát tiền đang chờ trước khi quyết định. Phí lấy từ chính sách snapshot, chủ xe hủy hoàn đủ. Hoàn tiền có mã thực tế và tài khoản khách.
- **BookingChangeService**: khách xem giá gia hạn, đồng ý gửi yêu cầu; chủ xe duyệt sau khi kiểm tra lịch/giấy tờ. Lưu phụ lục và khoản phải trả thêm.
- **No-show**: chủ xe báo sau giờ hẹn ít nhất 1 giờ; sàn phải xác minh. Chủ xe không tự giữ tiền.
- **EarlyReturnRefundService**: chủ xe đề xuất khoản giảm khi thực tế trả sớm; khách đồng ý mới giảm số phải thu và tạo khoản hoàn. Chưa có sự đồng ý thì không tự hoàn. Đã lập quyết toán thì chuyển hỗ trợ để xử lý ngoại lệ.

`BookingExpiryWorker` chỉ hết hạn đơn chưa nhận tiền/chưa có báo chuyển. Đã nhận tiền thiếu vẫn giữ để xử lý, không tự bán lại lịch xe.

### 6. Giao nhận có bằng chứng

`RentalInspectionsController → InspectionService`:

1. Chủ xe lập biên bản có ảnh, đồng hồ km, nhiên liệu/pin, phụ kiện và điều kiện xe.
2. Khách xem ảnh qua API riêng và xác nhận. Chỉ sau đó chuyển InProgress.
3. Chủ xe lập biên bản trả; phí km tính theo snapshot, phí trễ/hư hỏng phải có ghi chú và ảnh.
4. Khách xác nhận trả mới Completed. Có tranh chấp thì dừng xác nhận.
5. Đủ tiền và giải quyết tranh chấp mới tạo hoàn bảo đảm.

`BookingDocumentService` trả hợp đồng HTML có thể in/lưu PDF, dùng dữ liệu chốt ban đầu và phụ lục. Đây không phải tích hợp chữ ký số.

### 7. Hoa hồng và quyết toán chủ xe

`HostPayoutsController → HostPayoutService → RentalRepository`.

Tiền thuê sau giảm giá + phụ phí đã thu − hoa hồng trên tiền thuê = khoản trả chủ xe. Không cộng tiền bảo đảm/chuyển thừa. Chỉ lập khi đã hoàn tất hoặc còn phí hủy thuộc chủ xe, không còn đối soát/hoàn/tranh chấp. Chỉ Admin xác nhận đã chuyển; lưu snapshot tài khoản nhận và mã ngân hàng.

`RevenueReportsController → RevenueReportService → RevenueReportRepository` tính thu nhập từ khoản đã quyết toán, không gọi tổng booking là doanh thu đã nhận. Chủ xe chỉ thấy dữ liệu của mình; Admin thấy toàn sàn.

### 8. Hỗ trợ, thông báo, đánh giá, ưu đãi

- SupportTicket lưu hỗ trợ/tranh chấp/quyền dữ liệu cá nhân; nhân viên phản hồi, khách chỉ xem ticket của mình.
- UserNotification lưu thông báo trong tài khoản. EmailOutbox lưu cùng transaction rồi EmailOutboxWorker gửi sau, có retry và lease. Chỉ bật SMTP khi đã cấu hình.
- CarReview chỉ nhận từ khách của chuyến Completed, mỗi booking một đánh giá; Admin ẩn cần lý do.
- Promotion chỉ áp dụng cho xe của chủ tài trợ. Khóa mã khi tạo booking để không vượt lượt do đặt đồng thời.

### 9. Phát hiện giao dịch bất thường

`risk-alerts.html → js/risk-alerts.js → RiskAlertsController → FraudDetectionService → FraudRepository`.

- **Luật hành vi** nằm trong `FraudRules` (hàm thuần, có test): đặt rồi hủy/để hết hạn giữ chỗ nhiều lần (chỉ đếm hủy do khách gửi, không đếm chủ xe từ chối), đặt dồn dập, giữ nhiều xe trùng giờ, giá trị đơn lệch mẫu so với trung vị lịch sử của chính khách (hoặc khách mới đặt đơn giá trị cao), chuyển thừa nhiều lần.
- **Giấy tờ dùng lại**: `ImageFingerprint` tính SHA-256 (trùng file) và dHash 256 bit (ảnh nén/đổi cỡ lại) cho GPLX, giấy tờ chủ xe, giấy tờ xe; so sánh giữa các tài khoản khác nhau. Thêm luật số GPLX trùng và tài khoản ngân hàng dùng chung.
- **Kích hoạt**: ngay sau khi nộp GPLX / đăng ký chủ xe / lưu xe (lỗi quét không chặn người dùng), và `FraudScanWorker` mỗi `FraudDetection:ScanIntervalMinutes` (quét bù ảnh cũ). Nhân viên bấm "Quét ngay" được.
- **Chống trùng**: `RiskAlert.DedupeKey` unique theo luật + bằng chứng. Bằng chứng đã kết luận không cảnh báo lại, trừ khi có đơn mới.
- **Kiểm tra**: Admin/Employee nhận kiểm tra → xác nhận bất thường / không vi phạm (bắt buộc ghi căn cứ, ghi PlatformAudit). Chỉ Admin được khóa tài khoản khi xác nhận (tăng TokenVersion để thu hồi phiên). Người bị cảnh báo không nhận thông báo.
- Huy hiệu rủi ro hiện cạnh hồ sơ ở màn duyệt GPLX và duyệt chủ xe (`risk-labels.js`).

### 10. Theo dõi vị trí xe bằng GPS điện thoại

`tracker.html` (điện thoại) → `POST /api/tracking/...` → `TrackingService → TrackingRepository`; xem tại `tracking.html?bookingId=` và `fleet-map.html`.

- Chỉ khách thuê hoặc chủ xe của chuyến được bật chia sẻ, phải tick đồng ý, và chỉ khi booking ở `AwaitingHandoverConfirmation`, `InProgress`, `AwaitingReturnConfirmation`. Bên còn lại nhận thông báo khi bắt đầu theo dõi. Chuyến kết thúc → worker tự dừng phiên.
- Điện thoại dùng `watchPosition`, gom điểm vào hàng đợi localStorage khi mất mạng, gửi lô mỗi `Tracking:SendIntervalSeconds`; khi đứng yên gửi lại điểm cuối làm nhịp kết nối (server bỏ trùng theo thời điểm đo). Xin Wake Lock để giữ màn hình.
- `GeoMath`: Haversine; điểm sai số > `MaxAccuracyMeters` hoặc dịch < `MinSegmentMeters` hoặc nhảy > `MaxSpeedKmh` không cộng quãng đường. Phiên lưu quãng đường cộng dồn cho bản đồ trực tiếp; trang hành trình tính lại đầy đủ (theo ngày, thời gian chạy, tốc độ, so với đồng hồ km của biên bản giao/nhận). Hai điện thoại cùng chia sẻ thì khoảng trùng giờ chỉ dùng thiết bị nhiều điểm hơn.
- Vùng theo dõi `CarGeofence` (hình tròn, chủ xe/nhân viên đặt): ra khỏi vùng (đã trừ sai số) → `TrackingAlert` OutOfZone + thông báo chủ xe; quay lại dưới 95% bán kính → BackInZone.
- `TrackingMonitorWorker` mỗi phút: không nhận dữ liệu quá `ConnectionLostMinutes` → ConnectionLost (báo chủ xe và điện thoại đang chia sẻ); có dữ liệu lại → Reconnected. Mỗi ngày xóa điểm GPS của phiên đã dừng quá `PointRetentionDays`.
- Giới hạn: trình duyệt chỉ cho định vị trên HTTPS; web không chạy nền ổn định khi khóa máy — cần app native nếu muốn theo dõi liên tục. Bản đồ nền dùng Leaflet + OpenStreetMap; production nên dùng nhà cung cấp tile có hợp đồng.

## Trạng thái booking mới

`Pending → AwaitingDeposit → Confirmed → AwaitingHandoverConfirmation → InProgress → AwaitingReturnConfirmation → Completed`.

Nhánh: `Cancelled`, `Expired`. Giao dịch, yêu cầu hủy/gia hạn và quyết toán có trạng thái riêng, không gộp vào trạng thái booking.

## Quy tắc khi sửa tiếp

1. Không gọi SaveChanges riêng trong callback của RentalRepository.ChangeAsync nếu không cần; ưu tiên thay entity để repository lưu nguyên khối.
2. Giữ thứ tự khóa: xe trước, booking sau, mã ưu đãi sau. Không tạo một đường ghi tiền bỏ qua các service hiện tại.
3. Không cộng tiền bằng trạng thái trình duyệt. Chỉ giao dịch Paid được đối soát mới tính vào số dư.
4. Không dùng dữ liệu giá/điều kiện hiện tại thay snapshot của đơn cũ.
5. Thêm chức năng bằng file riêng; cập nhật DI, migration và kiểm thử tình huống sai quyền/trạng thái.
6. Backend luôn kiểm tra chủ sở hữu; ẩn nút trên giao diện không phải phân quyền.
7. Không đặt thông tin công ty, chính sách bảo hiểm, mức thuế hoặc logo chứng nhận giả vào giao diện.
