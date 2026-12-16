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
        public RentalBookingService(IRentalRepository repository, IOptions<RentalPolicyOptions> policy)
        {
            _repository = repository;
            _policy = policy.Value;
        }
        private static object Map(Booking b) => new
        {
            b.Id,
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
            b.QuoteSnapshot,
            b.CommissionAmount,
            b.CommissionPercent,
            rentalPaid = BookingBalance.RentalNet(b),
            rentalDue = BookingBalance.RentalDue(b),
            securityPaid = BookingBalance.SecurityNet(b),
            extraPaid = BookingBalance.ExtraNet(b),
            car = new
            {
                b.Car.Brand,
                b.Car.Model,
                b.Car.ImageUrl,
                b.Car.RentalLocation,
                b.Car.City
            },
            customer = new
            {
                b.User.FullName,
                b.User.PhoneNumber,
                licenseStatus = b.User.DriverLicenseStatus
            },
            transactions = b.Transactions.OrderByDescending(t => t.Id),
            cancellations = b.CancellationRequests,
            earlyReturnRefunds = b.EarlyReturnRefunds,
            changeRequests = b.ChangeRequests,
            timeline = b.Events.OrderBy(e => e.Id),
            contractId = b.Contract?.Id,
            contractStatus = b.Contract?.Status,
            handover = b.HandoverReport,
            returnReport = b.ReturnReport
        };
        // Kiểm tra người đọc là khách/chủ xe/nhân viên trước khi trả chi tiết.
        public async Task<object> DetailsAsync(int id, int userId, bool isStaff)
        {
            var b = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Read(b, userId, isStaff);
            return new
            {
                booking = Map(b),
                refundAccount = isStaff || b.UserId == userId ? new
                {
                    b.RefundBankName,
                    b.RefundBankAccount,
                    b.RefundAccountHolder
                } : null
            };
        }
        public async Task<object> ListAsync(int userId, bool asHost, bool isAdmin) => (await _repository.ListAsync(userId, asHost, isAdmin)).Select(Map).ToList();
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
