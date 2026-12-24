using System.Text.Json;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class HostPayoutService : IHostPayoutService
    {
        private readonly IRentalRepository _repository;
        public HostPayoutService(IRentalRepository repository)
        {
            _repository = repository;
        }
        private Task ValidateAsync(Booking b) => ValidateAsync(_repository, b);
        private static async Task ValidateAsync(IRentalRepository repository, Booking b)
        {
            if (b.EarlyReturnRefunds.Any(r => r.Status == "PendingCustomer"))
                throw new BusinessRuleException("Chờ hai bên xử lý đề xuất hoàn trả sớm");
            if ((b.Status != "Completed" && b.Status != "Cancelled") || b.Status == "Completed" && BookingBalance.RentalDue(b) > 0 || BookingBalance.ExtraNet(b) < b.ExtraFees ||
                b.Transactions.Any(t => t.Status is "PendingConfirmation" or "PendingRefund") || await repository.HasOpenDisputesAsync(b.Id))
                throw new BusinessRuleException("Chỉ quyết toán chuyến hoàn tất, đủ tiền, không còn đối soát/hoàn tiền hoặc tranh chấp");
        }
        // Lập khoản quyết toán; tiền chủ xe đã thu trực tiếp (phần còn lại, phụ phí) được trừ ra.
        private static async Task CreatePayoutAsync(IRentalRepository repository, Booking b, int? actorId)
        {
            var host = await repository.HostAsync(b.HostUserId!.Value);
            if (host == null || host.Status != "Approved")
                throw new BusinessRuleException("Chủ xe chưa đủ điều kiện nhận tiền");
            var gross = BookingBalance.RentalNet(b) + BookingBalance.ExtraNet(b);
            if (gross <= 0)
                throw new BusinessRuleException("Không có tiền thuộc chủ xe để quyết toán");
            var commission = b.Status == "Cancelled" ? decimal.Round(gross * b.CommissionPercent / 100, 0) : b.CommissionAmount;
            var hostCash = BookingBalance.HostCash(b);
            var amount = Math.Max(0, gross - commission - hostCash);
            repository.AddPayout(new HostPayout
            {
                BookingId = b.Id,
                HostUserId = host.UserId,
                GrossRental = gross,
                Commission = commission,
                Amount = amount,
                // Chủ xe đã cầm đủ tiền trực tiếp thì không còn khoản nào phải chuyển.
                Status = amount > 0 ? "Pending" : "Paid",
                PaidAt = amount > 0 ? null : DateTime.UtcNow,
                BankReference = amount > 0 ? "" : "KHONG-CAN-CHUYEN",
                BankAccountSnapshot = JsonSerializer.Serialize(new { host.BankName, host.BankAccount, host.BankAccountHolder })
            });
            RentalAccess.Event(b, actorId, "PayoutCreated", $"Quyết toán chủ xe, hoa hồng sàn {commission:N0} VND" +
                (hostCash > 0 ? $", trừ {hostCash:N0} VND chủ xe đã thu trực tiếp" : "") +
                (gross - commission - hostCash < 0 ? $". Chủ xe cần nộp lại sàn {commission + hostCash - gross:N0} VND" : ""));
        }
        // Gọi khi chuyến vừa hoàn tất: tự lập quyết toán nếu đủ điều kiện, không ném lỗi nếu chưa đủ.
        public static async Task<bool> TryCreateAsync(IRentalRepository repository, Booking b, int? actorId)
        {
            try
            {
                if (b.HostUserId == null || await repository.PayoutAsync(b.Id) != null)
                    return false;
                await ValidateAsync(repository, b);
                await CreatePayoutAsync(repository, b, actorId);
                return true;
            }
            catch (BusinessRuleException)
            {
                return false;
            }
        }
        // Chỉ tạo quyết toán khi đủ điều kiện; loại tiền bảo đảm và chuyển thừa khỏi thu nhập.
        // Chỉ sửa nơi nhận của khoản CHƯA chi, lưu cả snapshot cũ/mới trong audit riêng của Admin.
        public async Task RefreshDestinationAsync(int id, int staffId, CancellationDto dto)
        {
            await _repository.ChangeAsync(id, async b =>
            {
                var payout = await _repository.PayoutAsync(id) ?? throw new BusinessRuleException("Chưa có quyết toán");
                if (payout.Status != "Pending" || b.HostUserId == null || string.IsNullOrWhiteSpace(dto.Reason))
                    throw new BusinessRuleException("Chỉ cập nhật khoản chưa chi, cần căn cứ xác minh");
                var host = await _repository.HostAsync(b.HostUserId.Value);
                if (host?.Status != "Approved")
                    throw new BusinessRuleException("Hồ sơ chủ xe chưa đủ điều kiện");
                var previous = payout.BankAccountSnapshot;
                payout.BankAccountSnapshot = JsonSerializer.Serialize(new
                {
                    host.BankName,
                    host.BankAccount,
                    host.BankAccountHolder
                });
                _repository.RecordAudit(new PlatformAudit
                {
                    ActorUserId = staffId,
                    EntityType = "Payout",
                    EntityId = payout.Id,
                    Action = "PayoutDestinationChanged",
                    Details = JsonSerializer.Serialize(new { Previous = previous, Current = payout.BankAccountSnapshot, Reason = dto.Reason })
                });
                RentalAccess.Event(b, staffId, "PayoutDestinationChanged", "Sàn cập nhật nơi nhận tiền sau khi xác minh; khoản chưa thực chi");
                return true;
            });
        }
        public async Task CreateAsync(int id, int staffId)
        {
            await _repository.ChangeAsync(id, async b =>
            {
                await ValidateAsync(b);
                if (b.HostUserId == null || await _repository.PayoutAsync(id) != null)
                    throw new BusinessRuleException("Không có chủ xe hoặc đã tạo quyết toán");
                await CreatePayoutAsync(_repository, b, staffId);
                return true;
            });
        }
        // Admin ghi nhận đã chuyển thực tế cho chủ xe; biên lai chỉ dùng một lần.
        public async Task CompleteAsync(int id, int staffId, TransactionReviewDto dto)
        {
            await _repository.ChangeAsync(id, async b =>
            {
                await ValidateAsync(b);
                var payout = await _repository.PayoutAsync(id) ?? throw new BusinessRuleException("Chưa tạo quyết toán");
                if (payout.Status != "Pending" || string.IsNullOrWhiteSpace(dto.BankReference))
                    throw new BusinessRuleException("Cần khoản chờ chi và mã chuyển khoản thực tế");
                if (payout.Amount <= 0)
                    throw new BusinessRuleException("Khoản quyết toán bằng 0, không cần chuyển tiền");
                _repository.RecordBankMovement(b.Id, dto.BankReference, payout.Amount, staffId, "Out");
                payout.Status = "Paid";
                payout.BankReference = dto.BankReference.Trim();
                payout.PaidAt = DateTime.UtcNow;
                payout.PaidByUserId = staffId;
                RentalAccess.Event(b, staffId, "PayoutPaid", $"Đã chuyển {payout.Amount:N0} VND cho chủ xe");
                _repository.NotifyHost(b, $"Sàn đã chuyển {payout.Amount:N0} ₫ tiền chuyến #{b.Id} vào tài khoản của bạn.");
                return true;
            });
        }
        // Admin chuyển gộp nhiều khoản trong một lệnh: mỗi khoản lưu mã riêng "<mã lệnh>-<mã chuyến>".
        public async Task<object> CompleteBatchAsync(int staffId, PayoutBatchDto dto)
        {
            var paid = new List<int>();
            var failed = new List<object>();
            foreach (var bookingId in dto.BookingIds.Distinct())
            {
                try
                {
                    await CompleteAsync(bookingId, staffId, new TransactionReviewDto { Approve = true, BankReference = $"{dto.BankReference.Trim()}-{bookingId}" });
                    paid.Add(bookingId);
                }
                catch (BusinessRuleException ex)
                {
                    failed.Add(new { bookingId, ex.Message });
                }
            }
            return new { paid, failed };
        }
    }
}
