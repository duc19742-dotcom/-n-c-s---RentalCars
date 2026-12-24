using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class BookingTransactionService : IBookingTransactionService
    {
        private readonly IRentalRepository _repository;
        private readonly BankWebhookOptions _webhook;
        public BookingTransactionService(IRentalRepository repository, IOptions<BankWebhookOptions>? webhook = null)
        {
            _repository = repository;
            _webhook = webhook?.Value ?? new BankWebhookOptions();
        }
        // Nội dung chuyển khoản ngắn để gõ tay hoặc quét VietQR: RC + mã đơn + 5 chữ cái ngẫu nhiên.
        private const string CodeLetters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
        public static string NewTransferContent(int bookingId) =>
            "RC" + bookingId + new string(Enumerable.Range(0, 5).Select(_ => CodeLetters[RandomNumberGenerator.GetInt32(CodeLetters.Length)]).ToArray());
        public static string Normalize(string? text) => Regex.Replace((text ?? "").ToUpperInvariant(), "[^A-Z0-9]", "");
        private static readonly string[] PayableStatuses = ["AwaitingDeposit", "Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation", "Completed"];

        private static decimal Due(Booking b, string kind) => kind switch
        {
            "Rental" => BookingBalance.RentalDue(b),
            // Đơn mới giao cọc trực tiếp cho chủ xe nên không thu cọc qua sàn.
            "SecurityDeposit" => BookingBalance.SecurityViaPlatform(b) ? Math.Max(0, b.SecurityDepositRequired - BookingBalance.SecurityNet(b)) : 0,
            "ExtraFee" => Math.Max(0, b.ExtraFees - BookingBalance.ExtraNet(b)),
            _ => -1
        };

        // Khách chọn loại khoản cần trả; kiểm tra số dư và không tạo hai khoản đang chờ cùng loại.
        public async Task<int> CreateAsync(int id, int userId, CreateTransactionDto dto)
        {
            BookingTransaction? created = null;
            await _repository.ChangeAsync(id, b =>
            {
                RentalAccess.Customer(b, userId);
                if (string.IsNullOrEmpty(b.QuoteSnapshot))
                    throw new BusinessRuleException("Đơn cũ sử dụng màn thanh toán cũ, không trộn hai sổ giao dịch");
                if (b.Status is not ("AwaitingDeposit" or "Confirmed" or "InProgress" or "Completed"))
                    throw new BusinessRuleException("Chủ xe phải chấp nhận đơn trước khi thanh toán");
                if (b.HoldExpiresAt <= DateTime.UtcNow)
                    throw new BusinessRuleException("Đơn đã hết thời gian giữ chỗ");
                if (b.CancellationRequests.Any(c => c.Status == "Pending"))
                    throw new BusinessRuleException("Đơn đang chờ xử lý hủy");
                if (b.Transactions.Any(t => t.Kind == dto.Kind && t.Status is "PendingTransfer" or "PendingConfirmation"))
                    throw new BusinessRuleException("Đã có yêu cầu thanh toán cùng loại chưa xử lý");
                if (b.Status == "AwaitingDeposit" && dto.Kind != "Rental")
                    throw new BusinessRuleException("Cần thanh toán giữ chỗ trước khi thu tiền bảo đảm hoặc phụ phí");
                var due = Due(b, dto.Kind);
                if (dto.Amount <= 0 || dto.Amount > due)
                    throw new BusinessRuleException("Số tiền không hợp lệ hoặc vượt khoản còn thiếu");
                if (dto.Kind == "Rental" && BookingBalance.RentalNet(b) < b.DepositRequired && dto.Amount < b.DepositRequired - BookingBalance.RentalNet(b))
                    throw new BusinessRuleException("Khoản đầu tiên phải đủ số tiền giữ chỗ đã công bố");
                created = new BookingTransaction { Kind = dto.Kind, ExpectedAmount = dto.Amount, Amount = dto.Amount, TransferContent = NewTransferContent(id) };
                b.Transactions.Add(created);
                RentalAccess.Event(b, userId, "PaymentCreated", $"Tạo khoản {dto.Kind}: {dto.Amount:N0} VND");
                return Task.FromResult(true);
            });
            return created!.Id;
        }

        // Một bước: hệ thống tự tính số tiền (giữ chỗ hoặc trả hết), dùng lại khoản đang chờ nếu trùng số tiền.
        public async Task<object> PayAsync(int id, int userId, PayDto dto)
        {
            BookingTransaction? result = null;
            await _repository.ChangeAsync(id, b =>
            {
                RentalAccess.Customer(b, userId);
                if (string.IsNullOrEmpty(b.QuoteSnapshot))
                    throw new BusinessRuleException("Đơn cũ sử dụng màn thanh toán cũ");
                if (!PayableStatuses.Contains(b.Status))
                    throw new BusinessRuleException(b.Status == "Pending" ? "Chờ chủ xe nhận đơn rồi mới thanh toán" : "Đơn không còn nhận thanh toán");
                if (b.HoldExpiresAt <= DateTime.UtcNow)
                    throw new BusinessRuleException("Đơn đã hết thời gian giữ chỗ");
                if (b.CancellationRequests.Any(c => c.Status == "Pending"))
                    throw new BusinessRuleException("Đơn đang chờ xử lý hủy");
                if (b.Transactions.Any(t => t.Kind == dto.Kind && t.Status == "PendingConfirmation"))
                    throw new BusinessRuleException("Khoản trước đang chờ ngân hàng xác nhận, vui lòng đợi trong giây lát");
                decimal amount;
                if (dto.Kind == "Rental")
                {
                    var plan = string.IsNullOrEmpty(dto.Plan) ? b.PaymentPlan : dto.Plan;
                    b.PaymentPlan = plan == "Full" ? "Full" : "Deposit";
                    var net = BookingBalance.RentalNet(b);
                    amount = b.PaymentPlan == "Deposit" && net < b.DepositRequired ? b.DepositRequired - net : BookingBalance.RentalDue(b);
                }
                else
                    amount = Due(b, dto.Kind);
                if (amount <= 0)
                    throw new BusinessRuleException("Không còn khoản nào cần thanh toán");
                var waiting = b.Transactions.FirstOrDefault(t => t.Kind == dto.Kind && t.Status == "PendingTransfer");
                if (waiting != null && waiting.Amount == amount)
                {
                    result = waiting;
                    return Task.FromResult(true);
                }
                if (waiting != null)
                    waiting.Status = "Voided";
                result = new BookingTransaction { Kind = dto.Kind, ExpectedAmount = amount, Amount = amount, TransferContent = NewTransferContent(id) };
                b.Transactions.Add(result);
                RentalAccess.Event(b, userId, "PaymentCreated", $"Mở thanh toán {(dto.Kind == "Rental" ? (b.PaymentPlan == "Full" ? "trả hết" : "trả trước") : "phụ phí")}: {amount:N0} VND");
                return Task.FromResult(true);
            });
            return new { result!.Id, result.Kind, result.Amount, result.TransferContent, result.Status };
        }

        // Chỉ ghi nhận khách báo chuyển tiền; chưa tăng số tiền đã thu.
        public async Task MarkTransferredAsync(int id, int transactionId, int userId)
        {
            await _repository.ChangeAsync(id, b =>
            {
                RentalAccess.Customer(b, userId);
                var t = b.Transactions.FirstOrDefault(t => t.Id == transactionId) ?? throw new BusinessRuleException("Không tìm thấy giao dịch");
                if (b.Status is "Expired" or "Cancelled" || b.HoldExpiresAt <= DateTime.UtcNow)
                    throw new BusinessRuleException("Đơn đã hủy hoặc hết hạn, liên hệ hỗ trợ nếu đã chuyển tiền");
                if (t.Status != "PendingTransfer" || t.Kind.StartsWith("Refund"))
                    throw new BusinessRuleException("Giao dịch không thể đánh dấu chuyển tiền");
                t.Status = "PendingConfirmation";
                RentalAccess.Event(b, userId, "TransferReported", $"Khách báo đã chuyển giao dịch #{t.Id}");
                _repository.NotifyStaff(b, $"Khách báo đã chuyển {t.Amount:N0} ₫ cho đơn #{b.Id}, chờ đối soát.", "./admin-reconcile.html");
                return Task.FromResult(true);
            });
        }

        // Ghi nhận tiền thật đã về (nhân viên đối soát hoặc webhook ngân hàng); actorId null = hệ thống.
        private async Task ApplyReceiptAsync(Booking b, BookingTransaction t, decimal actual, string reference, int? actorId, string note)
        {
            if (actual <= 0 || actual != decimal.Truncate(actual))
                throw new BusinessRuleException("Số tiền thực nhận phải là số nguyên VND dương");
            var due = Due(b, t.Kind);
            if (due < 0)
                throw new BusinessRuleException("Loại giao dịch không hợp lệ");
            var credited = Math.Min(actual, due);
            t.ExpectedAmount = t.ExpectedAmount > 0 ? t.ExpectedAmount : t.Amount;
            t.Amount = credited;
            if (actual > credited)
            {
                var excess = actual - credited;
                b.Transactions.Add(new BookingTransaction { Kind = "Overpayment", ParentTransactionId = t.Id, ExpectedAmount = excess, Amount = excess, Status = "Paid", ConfirmedAt = DateTime.UtcNow, ConfirmedByUserId = actorId, Note = "Chuyển thừa, không tính vào thu nhập chủ xe" });
                b.Transactions.Add(new BookingTransaction { Kind = "RefundOverpayment", ParentTransactionId = t.Id, ExpectedAmount = excess, Amount = excess, Status = "PendingRefund", Note = "Hoàn khoản chuyển thừa" });
            }
            _repository.RecordBankMovement(b.Id, reference, actual, actorId ?? 0, "In");
            b.HoldExpiresAt = null; // Đã nhận tiền thật: không tự giải phóng xe dù khoản giữ chỗ còn thiếu.
            t.Status = credited > 0 ? "Paid" : "Rejected";
            t.Note = note;
            t.BankReference = reference.Trim();
            t.ConfirmedAt = DateTime.UtcNow;
            t.ConfirmedByUserId = actorId;
            await AfterMoneyChangedAsync(b, actorId);
        }

        // Cập nhật trạng thái đơn, hợp đồng, hóa đơn và quyết toán sau khi số dư thay đổi.
        private async Task AfterMoneyChangedAsync(Booking b, int? actorId)
        {
            if (BookingBalance.RentalNet(b) >= b.DepositRequired && b.Status == "AwaitingDeposit")
            {
                b.Status = "Confirmed";
                b.HoldExpiresAt = null;
                _repository.NotifyHost(b, $"Khách đã thanh toán giữ chỗ {b.Car.Brand} {b.Car.Model}. Giao xe lúc {b.StartDate:HH:mm dd/MM}; bạn có thể gọi hoặc nhắn tin cho khách trong trang chuyến.");
                await _repository.ScheduleRemindersAsync(b);
            }
            if (b.Status is not ("Pending" or "AwaitingDeposit" or "Cancelled" or "Expired"))
            {
                // Hợp đồng đã lập lúc đặt xe; đơn cũ chưa có thì lập bây giờ.
                b.Contract ??= new Contract
                {
                    DocumentSnapshot = JsonSerializer.Serialize(new
                    {
                        customer = b.User.FullName,
                        hostUserId = b.HostUserId,
                        b.StartDate,
                        b.EndDate,
                        b.TotalPrice,
                        b.QuoteSnapshot
                    }),
                    ContractNumber = $"HD-{b.Id}-{DateTime.UtcNow:yyyyMMdd}",
                    Terms = ContractService.DefaultTerms,
                    Status = "Active"
                };
                if (b.Contract.Status == "Pending")
                    b.Contract.Status = "Active";
            }
            b.Payment ??= new Payment { Amount = b.TotalPrice, PaymentMethod = "BankTransfer", TransactionCode = $"INV-{b.Id}" };
            b.Payment.Status = BookingBalance.RentalDue(b) == 0 ? "Paid" : BookingBalance.RentalNet(b) > 0 ? "PartiallyPaid" : "PendingTransfer";
            if (b.Status == "Completed")
                await HostPayoutService.TryCreateAsync(_repository, b, actorId);
        }

        // Nhân viên kiểm tra biên lai thật, ghi số thực nhận rồi cập nhật tiền giữ chỗ/hợp đồng.
        public async Task ReviewAsync(int id, int transactionId, int staffId, TransactionReviewDto dto)
        {
            await _repository.ChangeAsync(id, async b =>
            {
                var t = b.Transactions.FirstOrDefault(t => t.Id == transactionId) ?? throw new BusinessRuleException("Không tìm thấy giao dịch");
                if (t.Status != "PendingConfirmation" || t.Kind.StartsWith("Refund"))
                    throw new BusinessRuleException("Giao dịch không chờ đối soát thu tiền");
                if (dto.Approve && string.IsNullOrWhiteSpace(dto.BankReference))
                    throw new BusinessRuleException("Cần mã giao dịch ngân hàng thực tế");
                if (b.Status is "Cancelled" or "Expired")
                    throw new BusinessRuleException("Đơn không còn hiệu lực, cần xử lý khoản tiền qua yêu cầu hỗ trợ");
                if (dto.Approve)
                    await ApplyReceiptAsync(b, t, dto.ActualAmount ?? t.Amount, dto.BankReference, staffId, dto.Note);
                else
                {
                    t.Status = "Rejected";
                    t.Note = dto.Note;
                    t.BankReference = "";
                    t.ConfirmedAt = DateTime.UtcNow;
                    t.ConfirmedByUserId = staffId;
                    await AfterMoneyChangedAsync(b, staffId);
                }
                RentalAccess.Event(b, staffId, dto.Approve ? "PaymentConfirmed" : "PaymentRejected", $"Đối soát #{t.Id}: {dto.Note}");
                _repository.Notify(b, dto.Approve ? "Khoản chuyển tiền đã được xác nhận" : "Khoản chuyển tiền chưa được chấp nhận; xem ghi chú đối soát");
                return true;
            });
        }

        // Webhook ngân hàng: khớp nội dung chuyển khoản với khoản đang chờ rồi ghi nhận tự động.
        // Không khớp được (sai nội dung, đơn đã hủy...) thì lưu lại cho nhân viên xử lý.
        public async Task<string> ReceiveBankTransferAsync(BankTransferDto dto, string provider)
        {
            if (!string.Equals(dto.TransferType, "in", StringComparison.OrdinalIgnoreCase) || dto.TransferAmount <= 0)
                return "ignored";
            var source = string.IsNullOrWhiteSpace(dto.ReferenceCode) ? dto.Id.ToString() : dto.ReferenceCode.Trim();
            var reference = $"{provider}-{source}";
            if (reference.Length > 120)
                reference = reference[..120];
            if (await _repository.BankReferenceExistsAsync(reference))
                return "duplicate";
            var text = Normalize($"{dto.Content} {dto.Code} {dto.Description}");
            foreach (var bookingId in Regex.Matches(text, @"RC(\d{1,9})").Select(m => int.TryParse(m.Groups[1].Value, out var v) ? v : 0).Where(v => v > 0).Distinct())
            {
                bool matched;
                try
                {
                    matched = await _repository.ChangeAsync(bookingId, async b =>
                    {
                        if (b.Status is "Cancelled" or "Expired")
                            return false;
                        var t = b.Transactions.FirstOrDefault(t => t.Status is "PendingTransfer" or "PendingConfirmation" && !t.Kind.StartsWith("Refund") &&
                            Normalize(t.TransferContent).Length > 0 && text.Contains(Normalize(t.TransferContent)));
                        if (t == null)
                            return false;
                        await ApplyReceiptAsync(b, t, dto.TransferAmount, reference, null, $"Ngân hàng báo tiền về ({provider})");
                        RentalAccess.Event(b, null, "PaymentAutoConfirmed", $"Tự động xác nhận #{t.Id}: nhận {dto.TransferAmount:N0} VND");
                        _repository.Notify(b, t.Status == "Paid" && dto.TransferAmount >= t.ExpectedAmount
                            ? "Đã nhận được tiền chuyển khoản. Chuyến của bạn đã được cập nhật."
                            : "Đã nhận được tiền nhưng số tiền chưa đủ; vui lòng xem lại khoản còn thiếu.");
                        return true;
                    });
                }
                catch (BusinessRuleException)
                {
                    matched = false;
                }
                if (matched)
                    return "matched";
            }
            _repository.NotifyUnmatchedTransfer(dto.TransferAmount);
            await _repository.SaveAuditAsync(new PlatformAudit
            {
                EntityType = "BankTransfer",
                Action = "Unmatched",
                Details = JsonSerializer.Serialize(new { reference, dto.TransferAmount, dto.Content, dto.TransactionDate, dto.Gateway })
            });
            return "unmatched";
        }

        // Chỉ dùng cho demo: dựng một webhook giả với đúng nội dung và số tiền của khoản đang chờ.
        public async Task<string> SimulateAsync(int id, int transactionId, int userId, bool isStaff)
        {
            if (!_webhook.AllowSimulation)
                throw new BusinessRuleException("Chức năng giả lập chỉ bật ở môi trường demo");
            var b = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy booking");
            if (!isStaff)
                RentalAccess.Customer(b, userId);
            var t = b.Transactions.FirstOrDefault(t => t.Id == transactionId && t.Status is "PendingTransfer" or "PendingConfirmation")
                ?? throw new BusinessRuleException("Không có khoản đang chờ tiền về");
            return await ReceiveBankTransferAsync(new BankTransferDto
            {
                Id = DateTime.UtcNow.Ticks,
                Gateway = "DEMO",
                TransactionDate = DateTime.UtcNow.AddHours(7).ToString("yyyy-MM-dd HH:mm:ss"),
                Content = $"CK {t.TransferContent}",
                TransferType = "in",
                TransferAmount = t.Amount,
                ReferenceCode = $"{DateTime.UtcNow:yyMMddHHmmssfff}"
            }, "SIM");
        }
    }
}
