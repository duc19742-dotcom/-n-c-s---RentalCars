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
                _repository.Notify(b, "Chủ xe báo bạn chưa đến nhận xe đúng hẹn. Liên hệ hỗ trợ ngay nếu bạn vẫn đang trên đường.");
                _repository.NotifyStaff(b, $"Chủ xe báo khách không đến nhận xe, đơn #{b.Id}. Cần xác minh.");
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
        // Xem trước phí hủy và tiền hoàn để người dùng biết rõ trước khi bấm hủy.
        public async Task<object> PreviewAsync(int id, int userId, bool isAdmin)
        {
            var b = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Read(b, userId, isAdmin);
            var outcome = CancellationPolicy.Evaluate(b, userId == b.UserId, false, RentalClock.VietnamNow, DateTime.UtcNow);
            return new
            {
                allowed = b.Status is "Pending" or "AwaitingDeposit" or "Confirmed" && !b.CancellationRequests.Any(c => c.Status == "Pending"),
                outcome.Paid,
                outcome.FeePercent,
                outcome.Fee,
                outcome.Refund,
                outcome.Explanation,
                // Khách vừa báo đã chuyển khoản: phải đối soát xong mới biết số tiền cần hoàn.
                needsReview = b.Transactions.Any(t => t.Status == "PendingConfirmation"),
                needsRefundAccount = outcome.Refund > 0 && string.IsNullOrWhiteSpace(b.RefundBankAccount) && userId == b.UserId
            };
        }
        // Hủy chuyến: hệ thống tự tính phí theo chính sách đã chốt và tạo khoản hoàn ngay.
        // Chỉ chuyển nhân viên xử lý khi có khoản chuyển tiền chưa đối soát.
        public async Task<object> RequestAsync(int id, int userId, bool isAdmin, CancellationDto dto)
        {
            CancellationRequest? request = null;
            await _repository.ChangeAsync(id, async b =>
            {
                RentalAccess.Read(b, userId, isAdmin);
                if (b.Status is not ("Pending" or "AwaitingDeposit" or "Confirmed"))
                    throw new BusinessRuleException("Không thể hủy khi chuyến đã nhận xe hoặc đã kết thúc");
                if (b.CancellationRequests.Any(c => c.Status == "Pending"))
                    throw new BusinessRuleException("Đã có yêu cầu hủy đang xử lý");
                request = new CancellationRequest { RequestedByUserId = userId, Reason = dto.Reason };
                b.CancellationRequests.Add(request);
                RentalAccess.Event(b, userId, "CancellationRequested", dto.Reason);
                if (b.Transactions.Any(t => t.Status == "PendingConfirmation"))
                {
                    _repository.Notify(b, "Đã nhận yêu cầu hủy. Nhân viên cần đối soát khoản bạn vừa chuyển trước khi tính tiền hoàn.");
                    _repository.NotifyStaff(b, $"Đơn #{b.Id} xin hủy nhưng còn khoản chuyển tiền chưa đối soát.", "./admin-reconcile.html");
                    return true;
                }
                request.AutoApproved = true;
                request.ReviewNote = "Hệ thống tự xử lý theo chính sách hủy";
                await ApproveAsync(b, request, null);
                return true;
            });
            return new { request!.Status, request.Fee, refund = request.RefundAmount, request.FeePercent };
        }
        // Áp dụng việc hủy: tính phí theo thời điểm gửi yêu cầu, tạo khoản hoàn, hủy khoản chờ và báo cho các bên.
        private async Task ApproveAsync(Booking b, CancellationRequest request, int? actorId)
        {
            var byCustomer = request.RequestedByUserId == b.UserId;
            var noShow = request.Category == "NoShow";
            var outcome = CancellationPolicy.Evaluate(b, byCustomer, noShow, request.CreatedAt.AddHours(7), request.CreatedAt);
            request.Status = "Approved";
            request.ReviewedAt = DateTime.UtcNow;
            request.FeePercent = outcome.FeePercent;
            request.Fee = outcome.Fee;
            request.RefundAmount = outcome.Refund;
            if (outcome.Refund > 0)
                b.Transactions.Add(new BookingTransaction { Kind = "RefundRental", Amount = outcome.Refund, ExpectedAmount = outcome.Refund, Status = "PendingRefund", Note = "Hoàn tiền do hủy chuyến" });
            var security = BookingBalance.SecurityNet(b);
            if (security > 0)
                b.Transactions.Add(new BookingTransaction { Kind = "RefundSecurity", Amount = security, Status = "PendingRefund" });
            foreach (var t in b.Transactions.Where(t => t.Status == "PendingTransfer"))
                t.Status = "Voided";
            b.Status = "Cancelled";
            b.HoldExpiresAt = null;
            if (b.Contract != null)
                b.Contract.Status = "Cancelled";
            var who = noShow ? "Khách không đến nhận xe" : byCustomer ? "Khách hủy chuyến" : request.RequestedByUserId == b.HostUserId ? "Chủ xe hủy chuyến" : "Sàn hủy chuyến";
            RentalAccess.Event(b, actorId, "CancellationReviewed", outcome.Paid > 0 ? $"{who}. {outcome.Explanation} Phí {outcome.Fee:N0} VND, hoàn {outcome.Refund:N0} VND" : $"{who}, chưa phát sinh thanh toán");
            var money = outcome.Refund > 0
                ? $" Bạn được hoàn {outcome.Refund:N0} ₫" + (string.IsNullOrWhiteSpace(b.RefundBankAccount) ? "; hãy thêm tài khoản nhận hoàn trong trang chuyến." : ".")
                : outcome.Paid > 0 ? " Theo chính sách hủy, chuyến này không có khoản hoàn." : "";
            _repository.Notify(b, (byCustomer ? "Đã hủy chuyến theo yêu cầu của bạn." : $"{who}.") + money);
            _repository.NotifyHost(b, $"{who}: {b.Car.Brand} {b.Car.Model}, {b.StartDate:HH:mm dd/MM}. Lịch xe đã được mở lại." + (outcome.Fee > 0 ? $" Phí hủy {outcome.Fee:N0} ₫ sẽ được quyết toán cho bạn sau khi trừ phí dịch vụ." : ""));
            if (outcome.Refund > 0)
                _repository.NotifyStaff(b, $"Cần hoàn {outcome.Refund:N0} ₫ cho đơn #{b.Id} vừa hủy.", "./admin-reconcile.html");
            else if (outcome.Fee > 0)
                await HostPayoutService.TryCreateAsync(_repository, b, actorId);
        }
        // Nhân viên xử lý các trường hợp không tự động: khách không đến, hoặc hủy khi còn khoản chưa đối soát.
        public async Task ReviewAsync(int id, int staffId, ReviewHostDto dto)
        {
            if (!dto.Approve && string.IsNullOrWhiteSpace(dto.Note))
                throw new BusinessRuleException("Cần ghi lý do từ chối để người gửi biết cách xử lý");
            await _repository.ChangeAsync(id, async b =>
            {
                var request = b.CancellationRequests.FirstOrDefault(c => c.Status == "Pending") ?? throw new BusinessRuleException("Không có yêu cầu hủy chờ duyệt");
                if (b.Status is not ("Pending" or "AwaitingDeposit" or "Confirmed"))
                    throw new BusinessRuleException("Đơn đã thay đổi trạng thái");
                if (b.Transactions.Any(t => t.Status == "PendingConfirmation"))
                    throw new BusinessRuleException("Cần đối soát các khoản khách đã chuyển trước khi hủy");
                request.ReviewNote = dto.Note;
                if (dto.Approve)
                    await ApproveAsync(b, request, staffId);
                else
                {
                    request.Status = "Rejected";
                    request.ReviewedAt = DateTime.UtcNow;
                    RentalAccess.Event(b, staffId, "CancellationReviewed", dto.Note);
                    _repository.Notify(b, "Yêu cầu hủy chưa được chấp nhận: " + dto.Note);
                    _repository.NotifyHost(b, "Yêu cầu hủy chưa được chấp nhận: " + dto.Note);
                }
                return true;
            });
        }
        // Ghi nhận khoản hoàn thực tế với tài khoản và mã ngân hàng, không gửi lệnh ngân hàng.
        public async Task CompleteRefundAsync(int id, int transactionId, int staffId, TransactionReviewDto dto)
        {
            await _repository.ChangeAsync(id, async b =>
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
                _repository.Notify(b, $"Sàn đã chuyển hoàn {t.Amount:N0} ₫ vào tài khoản của bạn.");
                // Hoàn xong mà còn phí hủy được giữ lại thì lập quyết toán phần đó cho chủ xe.
                if (b.Status == "Cancelled")
                    await HostPayoutService.TryCreateAsync(_repository, b, staffId);
                return true;
            });
        }
    }
}
