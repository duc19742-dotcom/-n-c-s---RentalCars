using System.Text.Json;
using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class InspectionService : IInspectionService
    {
        private readonly IRentalRepository _repository;
        private readonly PrivateDocumentValidator _documents;
        private readonly RentalPolicyOptions _policy;
        public InspectionService(IRentalRepository repository, PrivateDocumentValidator documents, IOptions<RentalPolicyOptions>? policy = null)
        {
            _repository = repository;
            _documents = documents;
            _policy = policy?.Value ?? new RentalPolicyOptions();
        }
        // Chủ xe (hoặc nhân viên sàn) lập/sửa biên bản chưa được khách xác nhận, có ảnh và số km.
        // Giao xe: chủ xe ghi nhận luôn tiền còn lại thu trực tiếp và cọc/tài sản thế chấp đã nhận.
        public async Task SubmitAsync(int id, int userId, bool isStaff, bool isReturn, InspectionDto dto)
        {
            if (dto.PhotoUrls.Count is < 1 or > 12 || dto.PhotoUrls.Any(p => !_documents.BelongsTo(p, userId)))
                throw new BusinessRuleException("Cần từ 1 đến 12 ảnh giao nhận tải lên bằng tài khoản của bạn");
            await _repository.ChangeAsync(id, async b =>
            {
                RentalAccess.Host(b, userId, isStaff);
                if (string.IsNullOrEmpty(b.QuoteSnapshot))
                    throw new BusinessRuleException("Đơn cũ tiếp tục dùng chức năng biên bản cũ, không trộn hai quy trình");
                if (b.CancellationRequests.Any(c => c.Status == "Pending"))
                    throw new BusinessRuleException("Đang chờ xử lý yêu cầu hủy");
                var isHost = b.HostUserId == userId;
                if (!isReturn)
                {
                    if (b.Status is not ("Confirmed" or "AwaitingHandoverConfirmation"))
                        throw new BusinessRuleException("Chỉ giao xe khi đơn đã xác nhận (khách đã thanh toán giữ chỗ)");
                    if (b.HandoverReport?.CustomerConfirmedAt != null)
                        throw new BusinessRuleException("Khách đã xác nhận nhận xe");
                    var opensAt = b.StartDate.AddHours(-_policy.HandoverOpenHours);
                    if (RentalClock.VietnamNow < opensAt)
                        throw new BusinessRuleException($"Biên bản giao xe mở từ {opensAt:HH:mm dd/MM}");
                    // GPLX có thể đang chờ duyệt lúc đặt hoặc đã bị thu hồi, cần kiểm tra lại trước khi giao.
                    if (!await _repository.LicenseEligibleAsync(b.UserId, b.Car.Seats ?? 0, b.EndDate))
                        throw new BusinessRuleException("GPLX của khách chưa được duyệt hoặc không đủ điều kiện; chưa thể giao xe");
                    var due = BookingBalance.RentalDue(b);
                    if (due > 0)
                    {
                        if (!dto.CollectedRemainder)
                            throw new BusinessRuleException($"Khách còn thiếu {due:N0} ₫. Chờ khách chuyển khoản, hoặc đánh dấu \"Đã thu phần còn lại\" nếu bạn thu trực tiếp.");
                        if (!isHost)
                            throw new BusinessRuleException("Chỉ chủ xe được ghi nhận tiền thu trực tiếp; nhân viên cần chờ khách chuyển khoản");
                        if (b.Transactions.Any(t => t.Kind == "Rental" && t.Status == "PendingConfirmation"))
                            throw new BusinessRuleException("Khách đang chuyển khoản phần còn lại, chờ ngân hàng xác nhận");
                        foreach (var waiting in b.Transactions.Where(t => t.Kind == "Rental" && t.Status == "PendingTransfer"))
                            waiting.Status = "Voided";
                        b.Transactions.Add(new BookingTransaction { Kind = "RentalCash", ExpectedAmount = due, Amount = due, Status = "Paid", ConfirmedAt = DateTime.UtcNow, ConfirmedByUserId = userId, Note = "Chủ xe thu trực tiếp khi giao xe" });
                        if (b.Payment != null)
                            b.Payment.Status = "Paid";
                    }
                    if (BookingBalance.SecurityViaPlatform(b))
                    {
                        if (BookingBalance.SecurityNet(b) < b.SecurityDepositRequired)
                            throw new BusinessRuleException("Đơn cũ: cần đủ tiền bảo đảm chuyển qua sàn trước khi giao xe");
                    }
                    else if (b.DepositMethod != "None")
                    {
                        if (!dto.SecurityCollected && b.SecurityCollectedAt == null)
                            throw new BusinessRuleException("Hãy xác nhận đã nhận cọc / tài sản thế chấp của khách");
                        b.SecurityCollectedAt ??= DateTime.UtcNow;
                        if (!string.IsNullOrWhiteSpace(dto.SecurityNote))
                            b.SecurityNote = dto.SecurityNote.Trim();
                    }
                    b.Contract ??= new Contract { ContractNumber = $"HD-{b.Id}-{DateTime.UtcNow:yyyyMMdd}", Terms = ContractService.DefaultTerms, Status = "Active", DocumentSnapshot = b.QuoteSnapshot };
                    if (b.Contract.Status == "Pending")
                        b.Contract.Status = "Active";
                    if (b.HandoverReport != null)
                        RentalAccess.Event(b, userId, "HandoverRevision", JsonSerializer.Serialize(b.HandoverReport));
                    var handover = b.HandoverReport ?? new HandoverReport();
                    handover.Odometer = dto.Odometer;
                    handover.FuelPercent = dto.FuelPercent;
                    handover.FuelLevel = dto.FuelPercent + "%";
                    handover.CarCondition = dto.Condition;
                    handover.Accessories = dto.Accessories;
                    handover.PhotoUrlsJson = JsonSerializer.Serialize(dto.PhotoUrls);
                    handover.SubmittedByUserId = userId;
                    handover.Note = dto.Note;
                    handover.ActualAt = DateTime.UtcNow;
                    b.HandoverReport = handover;
                    b.Status = "AwaitingHandoverConfirmation";
                }
                else
                {
                    if (b.Status is not ("InProgress" or "AwaitingReturnConfirmation") || b.HandoverReport?.CustomerConfirmedAt == null || b.ReturnReport?.CustomerConfirmedAt != null || dto.Odometer < b.HandoverReport.Odometer)
                        throw new BusinessRuleException("Chưa nhận xe, đã lập biên bản trả hoặc số km không hợp lệ");
                    var quote = JsonSerializer.Deserialize<QuoteDto>(b.QuoteSnapshot) ?? throw new BusinessRuleException("Thiếu điều kiện thuê đã chốt");
                    var days = (int)Math.Ceiling((b.EndDate - b.StartDate).TotalDays);
                    var extraKm = quote.DailyKmLimit.HasValue ? Math.Max(0, dto.Odometer - b.HandoverReport.Odometer - quote.DailyKmLimit.Value * days) : 0;
                    var kmFee = extraKm * quote.ExtraKmPrice;
                    // Phí trễ tính theo quy định đã chốt lúc đặt; chủ xe được giảm hoặc miễn, không được thu cao hơn.
                    var late = quote.LateFeePerHour > 0
                        ? OvertimeRule.Late(b.EndDate, RentalClock.VietnamNow, quote.LateFeePerHour, RentalBookingService.DayPriceOf(quote), quote.LateGraceMinutes, quote.LateFullDayAfterHours)
                        : (OvertimeRule.Charge?)null;
                    if (late != null && dto.LateFee > late.Value.Amount)
                        throw new BusinessRuleException(late.Value.Amount == 0
                            ? "Xe trả đúng giờ (hoặc trong thời gian ân hạn) nên không thu phí trễ"
                            : $"Phí trễ tối đa theo quy định của chuyến này là {late.Value.Amount:N0} ₫");
                    if (kmFee + dto.LateFee + dto.DamageFee > 1000000000m)
                        throw new BusinessRuleException("Phụ phí vượt giới hạn xử lý trực tiếp, cần sàn thẩm định");
                    if ((dto.DamageFee > 0 || late == null && dto.LateFee > 0) && string.IsNullOrWhiteSpace(dto.Note))
                        throw new BusinessRuleException("Phải ghi căn cứ cho phụ phí trễ/hư hỏng");
                    if (b.Transactions.Any(t => t.Kind is "ExtraFee" or "ExtraFeeCash" && t.Status is "Paid" or "PendingConfirmation"))
                        throw new BusinessRuleException("Phụ phí đã có giao dịch, cần sàn xử lý điều chỉnh thay vì sửa biên bản");
                    if (b.ReturnReport != null)
                        RentalAccess.Event(b, userId, "ReturnRevision", JsonSerializer.Serialize(b.ReturnReport));
                    var returned = b.ReturnReport ?? new ReturnReport();
                    returned.ExtraKilometers = extraKm;
                    returned.ExtraKmFee = kmFee;
                    returned.Odometer = dto.Odometer;
                    returned.FuelPercent = dto.FuelPercent;
                    returned.FuelLevel = dto.FuelPercent + "%";
                    returned.CarCondition = dto.Condition;
                    returned.Accessories = dto.Accessories;
                    returned.PhotoUrlsJson = JsonSerializer.Serialize(dto.PhotoUrls);
                    returned.SubmittedByUserId = userId;
                    returned.Note = dto.Note;
                    returned.LateMinutes = Math.Max(0, (int)(RentalClock.VietnamNow - b.EndDate).TotalMinutes);
                    returned.LateFee = dto.LateFee;
                    returned.DamageFee = dto.DamageFee;
                    returned.ActualAt = DateTime.UtcNow;
                    b.ReturnReport = returned;
                    b.ExtraFees = dto.LateFee + dto.DamageFee + kmFee;
                    // Phụ phí trừ thẳng vào cọc chủ xe đang giữ: ghi nhận là chủ xe đã thu, khách không phải chuyển khoản.
                    if (dto.ExtraCollected && b.ExtraFees > 0)
                    {
                        if (!isHost)
                            throw new BusinessRuleException("Chỉ chủ xe được ghi nhận phụ phí đã thu trực tiếp");
                        foreach (var waiting in b.Transactions.Where(t => t.Kind == "ExtraFee" && t.Status == "PendingTransfer"))
                            waiting.Status = "Voided";
                        b.Transactions.Add(new BookingTransaction { Kind = "ExtraFeeCash", ExpectedAmount = b.ExtraFees, Amount = b.ExtraFees, Status = "Paid", ConfirmedAt = DateTime.UtcNow, ConfirmedByUserId = userId, Note = "Chủ xe thu trực tiếp / trừ vào cọc khi nhận lại xe" });
                    }
                    if (dto.SecurityReturned && !BookingBalance.SecurityViaPlatform(b) && b.DepositMethod != "None")
                        b.SecurityReturnedAt ??= DateTime.UtcNow;
                    b.Status = "AwaitingReturnConfirmation";
                }
                var hours = isReturn ? _policy.ReturnAutoConfirmHours : _policy.HandoverAutoConfirmHours;
                RentalAccess.Event(b, userId, isReturn ? "ReturnSubmitted" : "HandoverSubmitted", $"Đã lập biên bản có ảnh, chờ khách xác nhận (tự xác nhận sau {hours} giờ)");
                _repository.Notify(b, $"Có biên bản {(isReturn ? "trả" : "nhận")} xe mới. Kiểm tra và bấm đồng ý, hoặc gửi khiếu nại; sau {hours} giờ không phản hồi hệ thống sẽ tự xác nhận.");
                return true;
            });
        }

        // Chuyển trạng thái sau khi biên bản được khách (hoặc hệ thống) xác nhận.
        private async Task ApplyConfirmationAsync(Booking b, bool isReturn, int? actorId, bool automatic)
        {
            if (isReturn)
            {
                b.ReturnReport!.CustomerConfirmedAt = DateTime.UtcNow;
                b.ReturnReport.AutoConfirmed = automatic;
                b.Status = "Completed";
                await _repository.AddTurnaroundAsync(b);
                await HostPayoutService.TryCreateAsync(_repository, b, actorId);
            }
            else
            {
                b.HandoverReport!.CustomerConfirmedAt = DateTime.UtcNow;
                b.HandoverReport.AutoConfirmed = automatic;
                b.Status = "InProgress";
            }
            RentalAccess.Event(b, actorId, isReturn ? "ReturnConfirmed" : "HandoverConfirmed",
                automatic ? $"Hệ thống tự xác nhận biên bản {(isReturn ? "trả" : "nhận")} xe vì khách không phản hồi" : "Khách xác nhận biên bản");
            var car = $"{b.Car.Brand} {b.Car.Model}";
            if (isReturn)
            {
                _repository.NotifyHost(b, $"Chuyến {car} đã hoàn tất. Tiền thuê đang được quyết toán cho bạn.");
                _repository.Notify(b, $"Chuyến {car} đã hoàn tất. Hãy dành một phút đánh giá xe nhé.");
                _repository.NotifyStaff(b, $"Chuyến #{b.Id} hoàn tất, kiểm tra khoản chi cho chủ xe.", "./host-payouts.html", adminOnly: true);
            }
            else
                _repository.NotifyHost(b, $"Khách đã xác nhận nhận xe {car}. Hẹn trả lúc {b.EndDate:HH:mm dd/MM}.");
        }

        // Khách xác nhận biên bản (có thể kèm ảnh tự chụp) để chuyển sang đang thuê hoặc hoàn tất.
        public async Task ConfirmAsync(int id, int userId, bool isReturn, List<string>? photoUrls = null)
        {
            photoUrls ??= [];
            if (photoUrls.Count > 12 || photoUrls.Any(p => !_documents.BelongsTo(p, userId)))
                throw new BusinessRuleException("Tối đa 12 ảnh, tải lên bằng tài khoản của bạn");
            await _repository.ChangeAsync(id, async b =>
            {
                RentalAccess.Customer(b, userId);
                if (await _repository.HasOpenDisputesAsync(id))
                    throw new BusinessRuleException("Có tranh chấp chưa giải quyết, cần sàn xử lý trước khi xác nhận");
                if (isReturn)
                {
                    if (b.Status != "AwaitingReturnConfirmation" || b.ReturnReport == null)
                        throw new BusinessRuleException("Không có biên bản trả chờ xác nhận");
                    if (photoUrls.Count > 0)
                        b.ReturnReport.CustomerPhotoUrlsJson = JsonSerializer.Serialize(photoUrls);
                }
                else
                {
                    if (b.Status != "AwaitingHandoverConfirmation" || b.HandoverReport == null)
                        throw new BusinessRuleException("Không có biên bản nhận chờ xác nhận");
                    if (photoUrls.Count > 0)
                        b.HandoverReport.CustomerPhotoUrlsJson = JsonSerializer.Serialize(photoUrls);
                }
                await ApplyConfirmationAsync(b, isReturn, userId, false);
                return true;
            });
        }

        // Worker gọi định kỳ: biên bản quá hạn mà khách không phản hồi, không có tranh chấp thì tự xác nhận.
        public async Task AutoConfirmAsync()
        {
            var now = DateTime.UtcNow;
            var handoverBefore = now.AddHours(-_policy.HandoverAutoConfirmHours);
            var returnBefore = now.AddHours(-_policy.ReturnAutoConfirmHours);
            foreach (var id in await _repository.AutoConfirmIdsAsync(handoverBefore, returnBefore))
            {
                try
                {
                    await _repository.ChangeAsync(id, async b =>
                    {
                        // Kiểm tra lại trong khóa vì danh sách ứng viên có thể đã thay đổi.
                        if (await _repository.HasOpenDisputesAsync(b.Id))
                            return false;
                        var isReturn = b.Status == "AwaitingReturnConfirmation" && b.ReturnReport != null && b.ReturnReport.ActualAt <= returnBefore;
                        var isHandover = b.Status == "AwaitingHandoverConfirmation" && b.HandoverReport != null && b.HandoverReport.ActualAt <= handoverBefore;
                        if (!isReturn && !isHandover)
                            return false;
                        await ApplyConfirmationAsync(b, isReturn, null, true);
                        _repository.Notify(b, $"Biên bản {(isReturn ? "trả" : "nhận")} xe đã được tự xác nhận vì quá hạn phản hồi. Liên hệ hỗ trợ nếu có sai sót.");
                        return true;
                    });
                }
                catch (BusinessRuleException)
                {
                    // Đơn đã thay đổi hoặc không còn tồn tại; bỏ qua, vòng sau kiểm tra lại.
                }
            }
        }

        // Đơn cũ chuyển cọc qua sàn: sau quyết toán phụ phí/tranh chấp, tạo khoản chờ hoàn tiền bảo đảm.
        public async Task ReleaseSecurityAsync(int id, int staffId)
        {
            await _repository.ChangeAsync(id, async b =>
            {
                if (b.Status != "Completed" || BookingBalance.RentalDue(b) > 0 || BookingBalance.ExtraNet(b) < b.ExtraFees || await _repository.HasOpenDisputesAsync(id) ||
                    b.Transactions.Any(t => t.Kind == "RefundSecurity" && t.Status == "PendingRefund"))
                    throw new BusinessRuleException("Chưa đủ điều kiện hoàn tiền bảo đảm");
                var amount = BookingBalance.SecurityNet(b);
                if (amount <= 0)
                    throw new BusinessRuleException("Không còn tiền bảo đảm để hoàn");
                b.Transactions.Add(new BookingTransaction { Kind = "RefundSecurity", Amount = amount, Status = "PendingRefund" });
                RentalAccess.Event(b, staffId, "SecurityReleased", "Đã tạo yêu cầu hoàn tiền bảo đảm");
                return true;
            });
        }
    }
}
