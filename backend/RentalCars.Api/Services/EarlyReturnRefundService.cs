using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class EarlyReturnRefundService : IEarlyReturnRefundService
    {
        private readonly IRentalRepository _repository;
        public EarlyReturnRefundService(IRentalRepository repository)
        {
            _repository = repository;
        }
        // Chủ xe đề xuất giảm tiền khi trả sớm; chưa thay đổi tiền ngay.
        public async Task ProposeAsync(int id, int hostId, EarlyReturnRefundDto dto)
        {
            await _repository.ChangeAsync(id, async b =>
            {
                RentalAccess.Host(b, hostId, false);
                if (b.Status != "Completed" || b.ReturnReport == null || b.ReturnReport.ActualAt.AddHours(7) >= b.EndDate ||
                    b.EarlyReturnRefunds.Any(r => r.Status is "PendingCustomer" or "Approved") || await _repository.PayoutAsync(id) != null)
                    throw new BusinessRuleException("Chỉ đề xuất hoàn cho chuyến trả sớm đã xác nhận, chưa quyết toán và chưa hoàn trước đó");
                if (dto.Amount <= 0 || dto.Amount > b.TotalPrice - b.DeliveryFee || dto.Amount > BookingBalance.RentalNet(b))
                    throw new BusinessRuleException("Số tiền hoàn vượt tiền thuê có thể điều chỉnh");
                b.EarlyReturnRefunds.Add(new EarlyReturnRefund { Amount = dto.Amount, Reason = dto.Reason, ProposedByUserId = hostId });
                RentalAccess.Event(b, hostId, "EarlyReturnRefundProposed", $"Chủ xe đề nghị hoàn {dto.Amount:N0} VND: {dto.Reason}");
                _repository.Notify(b, "Chủ xe đã đề xuất khoản hoàn khi trả sớm, vui lòng xem và xác nhận");
                return true;
            });
        }
        // Khách chấp nhận mới tạo khoản hoàn và giảm hoa hồng tương ứng.
        public async Task DecideAsync(int id, int userId, bool accept)
        {
            await _repository.ChangeAsync(id, async b =>
            {
                RentalAccess.Customer(b, userId);
                var request = b.EarlyReturnRefunds.FirstOrDefault(r => r.Status == "PendingCustomer") ?? throw new BusinessRuleException("Không có đề xuất hoàn trả sớm");
                if (await _repository.PayoutAsync(id) != null)
                    throw new BusinessRuleException("Đơn đã lập quyết toán; cần sàn hỗ trợ");
                request.Status = accept ? "Approved" : "Rejected";
                request.AcceptedAt = DateTime.UtcNow;
                if (accept)
                {
                    b.TotalPrice -= request.Amount;
                    b.RentalSubtotal -= request.Amount;
                    b.CommissionAmount = Math.Max(0, b.CommissionAmount - decimal.Round(request.Amount * b.CommissionPercent / 100, 0));
                    if (b.Payment != null)
                        b.Payment.Amount = b.TotalPrice;
                    b.Transactions.Add(new BookingTransaction { Kind = "RefundRental", Amount = request.Amount, ExpectedAmount = request.Amount, Status = "PendingRefund", Note = "Hoàn trả sớm được hai bên đồng ý" });
                }
                _repository.NotifyHost(b, accept ? $"Khách đồng ý khoản hoàn trả sớm {request.Amount:N0} ₫." : "Khách chưa đồng ý khoản hoàn trả sớm bạn đề xuất.");
                if (accept)
                    _repository.NotifyStaff(b, $"Cần hoàn {request.Amount:N0} ₫ do trả xe sớm, đơn #{b.Id}.", "./admin-reconcile.html");
                RentalAccess.Event(b, userId, "EarlyReturnRefundDecided", accept ? "Khách đồng ý khoản hoàn trả sớm" : "Khách chưa chấp nhận đề xuất hoàn");
                return true;
            });
        }
    }
}
