using System.Text.Json;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class CancellationService : ICancellationService
    {
        private readonly IRentalRepository _repository;
        public CancellationService(IRentalRepository repository)
        {
            _repository = repository;
        }
        // Chủ xe báo khách chưa đến sau thời gian chờ; phải qua sàn xác minh.
        public async Task ReportNoShowAsync(int id, int hostId, CancellationDto dto)
        {
            await _repository.ChangeAsync(id, b =>
            {
                RentalAccess.Host(b, hostId, false);
                if (b.Status is not ("Confirmed" or "AwaitingDeposit") || RentalClock.VietnamNow < b.StartDate.AddHours(1) || b.CancellationRequests.Any(c => c.Status == "Pending"))
                    throw new BusinessRuleException("Chỉ báo không đến nhận sau giờ hẹn ít nhất 1 giờ, chưa bàn giao và chưa có yêu cầu hủy");
                b.CancellationRequests.Add(new CancellationRequest { RequestedByUserId = hostId, Category = "NoShow", Reason = dto.Reason });
                RentalAccess.Event(b, hostId, "NoShowReported", "Chủ xe báo khách không đến, chờ sàn đối chiếu");
                _repository.Notify(b, "Chủ xe báo chưa nhận xe đúng hẹn. Vui lòng liên hệ sàn để xác minh trước khi xử lý hủy.");
                return Task.FromResult(true);
            });
        }
        // Khách khai báo tài khoản nhận hoàn của chính booking mình.
        public async Task SetRefundAccountAsync(int id, int userId, RefundAccountDto dto)
        {
            await _repository.ChangeAsync(id, b =>
            {
                RentalAccess.Customer(b, userId);
                b.RefundBankName = dto.BankName.Trim();
                b.RefundBankAccount = dto.Account.Trim();
                b.RefundAccountHolder = dto.Holder.Trim();
                RentalAccess.Event(b, userId, "RefundAccountUpdated", "Khách cập nhật tài khoản nhận hoàn tiền");
                return Task.FromResult(true);
            });
        }
        // Một bên gửi yêu cầu hủy; chờ sàn quyết định, chưa tự động hoàn hoặc giữ tiền.
        public async Task RequestAsync(int id, int userId, bool isAdmin, CancellationDto dto)
        {
            await _repository.ChangeAsync(id, b =>
            {
                RentalAccess.Read(b, userId, isAdmin);
                if (b.Status is not ("Pending" or "AwaitingDeposit" or "Confirmed"))
                    throw new BusinessRuleException("Không thể yêu cầu hủy ở trạng thái này");
                if (b.CancellationRequests.Any(c => c.Status == "Pending"))
                    throw new BusinessRuleException("Đã có yêu cầu hủy đang xử lý");
                b.CancellationRequests.Add(new CancellationRequest { RequestedByUserId = userId, Reason = dto.Reason });
                RentalAccess.Event(b, userId, "CancellationRequested", dto.Reason);
                _repository.Notify(b, "Yêu cầu hủy đang chờ sàn xem xét");
                return Task.FromResult(true);
            });
        }
        // Sàn giải quyết theo snapshot chính sách, tạo các khoản chờ hoàn cùng transaction.
        public async Task ReviewAsync(int id, int staffId, ReviewHostDto dto)
        {
            if (!dto.Approve && string.IsNullOrWhiteSpace(dto.Note))
                throw new BusinessRuleException("Cần ghi lý do từ chối để người gửi biết cách xử lý");
            await _repository.ChangeAsync(id, b =>
            {
                var request = b.CancellationRequests.FirstOrDefault(c => c.Status == "Pending") ?? throw new BusinessRuleException("Không có yêu cầu hủy chờ duyệt");
                if (b.Status is not ("Pending" or "AwaitingDeposit" or "Confirmed"))
                    throw new BusinessRuleException("Đơn đã thay đổi trạng thái");
                if (b.Transactions.Any(t => t.Status == "PendingConfirmation"))
                    throw new BusinessRuleException("Cần đối soát các khoản khách đã chuyển trước khi hủy");
                request.Status = dto.Approve ? "Approved" : "Rejected";
                request.ReviewNote = dto.Note;
                request.ReviewedAt = DateTime.UtcNow;
                if (dto.Approve)
                {
                    var quote = string.IsNullOrEmpty(b.QuoteSnapshot) ? null : JsonSerializer.Deserialize<QuoteDto>(b.QuoteSnapshot);
                    // Chủ xe/sàn hủy thì hoàn đủ tiền thuê; khách hủy áp dụng đúng bản chính sách đã chốt.
                    var feePercent = request.Category == "NoShow" ? quote?.NoShowFeePercent ?? 0 : request.RequestedByUserId == b.UserId ? quote?.CancellationFeePercent ?? 0 : 0;
                    request.Fee = decimal.Round(BookingBalance.RentalNet(b) * feePercent / 100, 0);
                    request.RefundAmount = BookingBalance.RentalNet(b) - request.Fee;
                    if (request.RefundAmount > 0)
                        b.Transactions.Add(new BookingTransaction { Kind = "RefundRental", Amount = request.RefundAmount, Status = "PendingRefund", Note = "Hoàn tiền do hủy chuyến" });
                    var security = BookingBalance.SecurityNet(b);
                    if (security > 0)
                        b.Transactions.Add(new BookingTransaction { Kind = "RefundSecurity", Amount = security, Status = "PendingRefund" });
                    foreach (var t in b.Transactions.Where(t => t.Status == "PendingTransfer"))
                        t.Status = "Voided";
                    b.Status = "Cancelled";
                    b.HoldExpiresAt = null;
                    if (b.Contract != null)
                        b.Contract.Status = "Cancelled";
                }
                RentalAccess.Event(b, staffId, "CancellationReviewed", dto.Note);
                _repository.Notify(b, dto.Approve ? "Yêu cầu hủy đã được chấp nhận. Khoản hoàn được theo dõi riêng." : "Yêu cầu hủy chưa được chấp nhận");
                return Task.FromResult(true);
            });
        }
        // Ghi nhận khoản hoàn thực tế với tài khoản và mã ngân hàng, không gửi lệnh ngân hàng.
        public async Task CompleteRefundAsync(int id, int transactionId, int staffId, TransactionReviewDto dto)
        {
            await _repository.ChangeAsync(id, b =>
            {
                var t = b.Transactions.FirstOrDefault(t => t.Id == transactionId) ?? throw new BusinessRuleException("Không tìm thấy khoản hoàn");
                if (t.Status != "PendingRefund" || !t.Kind.StartsWith("Refund") || string.IsNullOrWhiteSpace(dto.BankReference))
                    throw new BusinessRuleException("Cần khoản hoàn đang chờ và mã chuyển khoản thực tế");
                if (string.IsNullOrWhiteSpace(b.RefundBankAccount))
                    throw new BusinessRuleException("Khách chưa khai báo tài khoản nhận hoàn tiền");
                _repository.RecordBankMovement(b.Id, dto.BankReference, t.Amount, staffId, "Out");
                t.RefundAccountSnapshot = JsonSerializer.Serialize(new
                {
                    b.RefundBankName,
                    b.RefundBankAccount,
                    b.RefundAccountHolder
                });
                t.Status = "Paid";
                t.BankReference = dto.BankReference.Trim();
                t.Note = dto.Note;
                t.ConfirmedByUserId = staffId;
                t.ConfirmedAt = DateTime.UtcNow;
                RentalAccess.Event(b, staffId, "RefundCompleted", $"Đã hoàn {t.Amount:N0} VND, mã {t.BankReference}");
                _repository.Notify(b, "Sàn đã xác nhận hoàn tiền. Kiểm tra khoản hoàn trong lịch sử giao dịch.");
                return Task.FromResult(true);
            });
        }
    }
}
