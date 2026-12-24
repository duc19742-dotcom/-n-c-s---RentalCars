using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class RentalBookingService : IRentalBookingService
    {
        private readonly IRentalRepository _repository;
        private readonly RentalPolicyOptions _policy;
        private readonly IBookingMessageRepository? _messages;
        public RentalBookingService(IRentalRepository repository, IOptions<RentalPolicyOptions> policy, IBookingMessageRepository? messages = null)
        {
            _repository = repository;
            _policy = policy.Value;
            _messages = messages;
        }
        // Sự kiện nội bộ giữa sàn và chủ xe (quyết toán, hoa hồng, chi tiền): khách không cần và không nên thấy.
        private static readonly HashSet<string> HostOnlyEvents = new() { "PayoutCreated", "PayoutDestinationChanged", "PayoutPaid" };
        // Bản sửa biên bản lưu nguyên biên bản cũ dạng JSON để đối chiếu; trên lịch sử chỉ cần một dòng dễ đọc.
        private static string EventText(BookingEvent e) => e.Action switch
        {
            "HandoverRevision" => "Sửa biên bản giao xe (bản trước được lưu để đối chiếu)",
            "ReturnRevision" => "Sửa biên bản trả xe (bản trước được lưu để đối chiếu)",
            _ => e.Description
        };
        // internalView: chủ xe của đơn hoặc nhân viên sàn. Khách thuê không nhận hoa hồng và sự kiện quyết toán.
        // staff: nhân viên sàn luôn thấy đủ liên hệ; khách và chủ xe chỉ thấy của nhau sau khi đơn được xác nhận.
        private object Map(Booking b, bool internalView, bool staff, HostProfile? host, int unread)
        {
            var contact = staff || RentalAccess.ContactVisible(b.Status);
            var revealCar = internalView || contact;
            var area = GeoArea.Area(b.Car.RentalLocation, b.Car.City);
            var quote = PublicQuote.Read(b.QuoteSnapshot);
            return new
            {
                b.Id,
                b.CreatedAt,
                b.UserId,
                b.HostUserId,
                b.CarId,
                b.StartDate,
                b.EndDate,
                b.Status,
                b.TotalPrice,
                b.RentalSubtotal,
                b.DeliveryFee,
                b.DepositRequired,
                b.SecurityDepositRequired,
                b.ExtraFees,
                b.HoldExpiresAt,
                b.InstantBooked,
                depositMethod = string.IsNullOrEmpty(b.DepositMethod) ? "CashAtPickup" : b.DepositMethod,
                b.PaymentPlan,
                b.SecurityCollectedAt,
                b.SecurityReturnedAt,
                b.SecurityNote,
                hostCash = BookingBalance.HostCash(b),
                b.PickupMethod,
                b.DeliveryAddress,
                b.DeliveryKm,
                deliveryLat = internalView || staff ? b.DeliveryLatitude : null,
                deliveryLng = internalView || staff ? b.DeliveryLongitude : null,
                quote = quote == null ? null : PublicQuote.From(quote, area, revealCar),
                contactVisible = contact,
                unreadMessages = unread,
                lateCharge = LateCharge(b, quote),
                commissionAmount = internalView ? (decimal?)b.CommissionAmount : null,
                commissionPercent = internalView ? (decimal?)b.CommissionPercent : null,
                rentalPaid = BookingBalance.RentalNet(b),
                rentalDue = BookingBalance.RentalDue(b),
                securityPaid = BookingBalance.SecurityNet(b),
                // Nhân viên cần biết chuyển tiền hoàn về đâu ngay trong danh sách đối soát.
                refundAccount = staff && !string.IsNullOrWhiteSpace(b.RefundBankAccount) ? new { bank = b.RefundBankName, account = b.RefundBankAccount, holder = b.RefundAccountHolder } : null,
                extraPaid = BookingBalance.ExtraNet(b),
                car = new
                {
                    b.Car.Brand,
                    b.Car.Model,
                    b.Car.ImageUrl,
                    b.Car.Year,
                    rentalLocation = revealCar ? b.Car.RentalLocation : area,
                    licensePlate = revealCar ? b.Car.LicensePlate : "",
                    lat = revealCar ? b.Car.Latitude : null,
                    lng = revealCar ? b.Car.Longitude : null,
                    b.Car.City
                },
                host = new
                {
                    id = b.HostUserId,
                    name = host?.DisplayName ?? "",
                    phone = contact ? host?.PhoneNumber ?? "" : ""
                },
                customer = new
                {
                    b.User.FullName,
                    phoneNumber = contact ? b.User.PhoneNumber : "",
                    licenseStatus = b.User.DriverLicenseStatus
                },
                transactions = b.Transactions.OrderByDescending(t => t.Id),
                cancellations = b.CancellationRequests,
                earlyReturnRefunds = b.EarlyReturnRefunds,
                changeRequests = b.ChangeRequests,
                timeline = b.Events
                    .Where(e => internalView || !HostOnlyEvents.Contains(e.Action))
                    .OrderBy(e => e.Id)
                    .Select(e => new { e.Id, e.Action, e.ActorUserId, e.CreatedAt, Description = EventText(e) }),
                contractId = b.Contract?.Id,
                contractStatus = b.Contract?.Status,
                handover = b.HandoverReport,
                returnReport = b.ReturnReport
            };
        }
        // Phí trễ tính đến thời điểm hiện tại theo quy định đã chốt, để chủ xe xem trước khi lập biên bản trả.
        public static object? LateCharge(Booking b, QuoteDto? quote)
        {
            if (quote is not { LateFeePerHour: > 0 } || b.Status is not ("InProgress" or "AwaitingReturnConfirmation"))
                return null;
            var now = RentalClock.VietnamNow;
            var charge = OvertimeRule.Late(b.EndDate, now, quote.LateFeePerHour, DayPriceOf(quote), quote.LateGraceMinutes, quote.LateFullDayAfterHours);
            return new { minutes = Math.Max(0, (int)(now - b.EndDate).TotalMinutes), charge.Days, charge.Hours, charge.Amount, perHour = quote.LateFeePerHour, graceMinutes = quote.LateGraceMinutes };
        }
        public static decimal DayPriceOf(QuoteDto quote) => quote.DailyPrices.Count > 0 ? quote.DailyPrices[^1] : quote.LateFeePerHour * 24;
        // Kiểm tra người đọc là khách/chủ xe/nhân viên trước khi trả chi tiết.
        public async Task<object> DetailsAsync(int id, int userId, bool isStaff)
        {
            var b = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Read(b, userId, isStaff);
            // Quyết toán chỉ cho chủ xe và nhân viên xem, để trang chuyến hiện đúng nút tạo / xác nhận đã chi.
            var payout = isStaff || b.HostUserId == userId ? await _repository.PayoutAsync(b.Id) : null;
            var host = b.HostUserId == null ? null : await _repository.HostAsync(b.HostUserId.Value);
            var unread = _messages == null ? null : await _messages.UnreadAsync(userId, [b.Id]);
            return new
            {
                booking = Map(b, isStaff || b.HostUserId == userId, isStaff, host, unread?.GetValueOrDefault(b.Id) ?? 0),
                payout = payout == null ? null : new { payout.Id, payout.Status, payout.GrossRental, payout.Commission, payout.Amount, payout.BankReference, payout.PaidAt, payout.CreatedAt },
                reviewed = b.Status == "Completed" && await _repository.ReviewedAsync(b.Id),
                refundAccount = isStaff || b.UserId == userId ? new
                {
                    b.RefundBankName,
                    b.RefundBankAccount,
                    b.RefundAccountHolder
                } : null
            };
        }
        public async Task<object> ListAsync(int userId, bool asHost, bool isAdmin)
        {
            var bookings = await _repository.ListAsync(userId, asHost, isAdmin);
            var hosts = (await _repository.HostsAsync(bookings.Where(b => b.HostUserId != null).Select(b => b.HostUserId!.Value).Distinct().ToList()) ?? []).ToDictionary(h => h.UserId);
            var unread = _messages == null ? null : await _messages.UnreadAsync(userId, bookings.Select(b => b.Id).ToList());
            return bookings.Select(b => Map(b, asHost || isAdmin, isAdmin, b.HostUserId == null ? null : hosts.GetValueOrDefault(b.HostUserId.Value), unread?.GetValueOrDefault(b.Id) ?? 0)).ToList();
        }
        // Chủ xe nhận hoặc từ chối đơn Pending; nhận đơn mới mở bước trả trước.
        public async Task DecideAsync(int id, int hostId, bool isAdmin, ReviewHostDto dto)
        {
            if (!dto.Approve && string.IsNullOrWhiteSpace(dto.Note))
                throw new BusinessRuleException("Cần ghi lý do từ chối để người gửi biết cách xử lý");
            await _repository.ChangeAsync(id, async b =>
            {
                RentalAccess.Host(b, hostId, isAdmin);
                if (b.Status != "Pending" || b.HoldExpiresAt <= DateTime.UtcNow)
                    throw new BusinessRuleException("Đơn không còn chờ chủ xe duyệt");
                if (b.HostUserId == null || (await _repository.HostAsync(b.HostUserId.Value))?.Status != "Approved")
                    throw new BusinessRuleException("Chủ xe không còn đủ điều kiện hoạt động");
                b.Status = dto.Approve ? "AwaitingDeposit" : "Cancelled";
                b.HoldExpiresAt = dto.Approve ? DateTime.UtcNow.AddMinutes(_policy.HoldMinutes) : null;
                if (!dto.Approve && b.Contract != null)
                    b.Contract.Status = "Cancelled";
                RentalAccess.Event(b, hostId, "HostDecision", (dto.Approve ? "Chủ xe nhận đơn. " : "Chủ xe từ chối. ") + dto.Note);
                _repository.Notify(b, dto.Approve
                    ? $"Chủ xe đã nhận đơn. Vui lòng thanh toán trong {_policy.HoldMinutes} phút để giữ xe."
                    : "Chủ xe đã từ chối yêu cầu thuê. Bạn chưa mất tiền, hãy chọn xe khác.");
                return true;
            });
        }
        // Worker kiểm tra lại trong khóa rồi giải phóng đơn chưa có tiền/báo chuyển.
        public async Task ExpireAsync()
        {
            foreach (var id in await _repository.ExpiredIdsAsync())
            {
                await _repository.ChangeAsync(id, b =>
                {
                    // Kiểm tra lại trong khóa: danh sách ứng viên có thể đã thay đổi khi đang chờ xử lý.
                    if (b.HoldExpiresAt > DateTime.UtcNow || b.Status is not ("Pending" or "AwaitingDeposit") ||
                        b.Transactions.Any(t => t.Status is "Paid" or "PendingConfirmation") || b.Payment?.Status is "Paid" or "PendingConfirmation")
                        return Task.FromResult(false);
                    var hostSilent = b.Status == "Pending";
                    b.Status = "Expired";
                    foreach (var t in b.Transactions.Where(t => t.Status == "PendingTransfer"))
                        t.Status = "Voided";
                    if (b.Contract != null)
                        b.Contract.Status = "Cancelled";
                    RentalAccess.Event(b, null, "Expired", hostSilent ? "Chủ xe không trả lời kịp, yêu cầu tự hết hạn" : "Hết thời gian thanh toán, chưa ghi nhận chuyển tiền");
                    _repository.Notify(b, hostSilent ? "Chủ xe chưa trả lời kịp nên yêu cầu đã hết hạn. Bạn chưa mất tiền, hãy chọn xe khác." : "Đơn đã hết hạn vì chưa nhận được thanh toán");
                    _repository.NotifyHost(b, hostSilent ? $"Yêu cầu thuê {b.Car.Brand} {b.Car.Model} đã hết hạn vì bạn chưa trả lời. Trả lời sớm giúp xe được đề xuất nhiều hơn." : $"Khách chưa thanh toán kịp nên đơn {b.Car.Brand} {b.Car.Model} đã hết hạn. Lịch xe đã được mở lại.");
                    return Task.FromResult(true);
                });
            }
        }
        public async Task<object> NotificationsAsync(int userId) => await _repository.NotificationsAsync(userId);
        public Task ReadNotificationAsync(int userId, int id) => _repository.ReadNotificationAsync(userId, id);
        public Task ReadAllNotificationsAsync(int userId) => _repository.ReadAllNotificationsAsync(userId);
        // Điền sẵn tài khoản nhận hoàn từ đơn gần nhất của khách ở màn đặt xe.
        public async Task<object?> LastRefundAccountAsync(int userId)
        {
            var b = await _repository.LastRefundAccountAsync(userId);
            return b == null ? null : new
            {
                bankName = b.RefundBankName,
                account = b.RefundBankAccount,
                holder = b.RefundAccountHolder
            };
        }
    }
}
