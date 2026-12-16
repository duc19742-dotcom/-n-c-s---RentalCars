using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class PaymentService : IPaymentService
    {
        private readonly IPaymentRepository _paymentRepository;
        private readonly IBookingRepository _bookingRepository;
        private readonly IConfiguration _configuration;
        private readonly IEmailService _emailService;

        public PaymentService(
            IPaymentRepository paymentRepository,
            IBookingRepository bookingRepository,
            IConfiguration configuration,
            IEmailService emailService)
        {
            _paymentRepository = paymentRepository;
            _bookingRepository = bookingRepository;
            _configuration = configuration;
            _emailService = emailService;
        }

        public async Task<(bool Success, string Message, PaymentDto? Payment)> CreateFromBookingAsync(CreatePaymentFromBookingDto dto, int userId)
        {
            var booking = await _bookingRepository.GetByIdAsync(dto.BookingId);

            if (booking == null)
            {
                return (false, "Không tìm thấy booking", null);
            }

            if (booking.UserId != userId || (booking.Status != "Pending" && booking.Status != "Confirmed"))
            {
                return (false, "Không thể tạo thanh toán cho booking này", null);
            }

            if (!string.IsNullOrEmpty(booking.QuoteSnapshot))
                return (false, "Sử dụng giao dịch trong trang chi tiết chuyến", null);
            var existingPayment = await _paymentRepository.GetByBookingIdAsync(dto.BookingId);

            if (existingPayment != null)
            {
                return (false, "Booking này đã có thanh toán", null);
            }

            var payment = new Payment
            {
                BookingId = dto.BookingId,
                Amount = booking.TotalPrice,
                PaymentMethod = "BankTransfer",
                Status = "PendingTransfer",
                CreatedAt = DateTime.UtcNow,
                TransactionCode = $"PAY-{DateTime.UtcNow:yyyyMMddHHmmss}-{dto.BookingId}",
                TransferContent = $"RCAR-{dto.BookingId}-{DateTime.UtcNow:HHmmss}"
            };

            var created = await _paymentRepository.AddAsync(payment);
            var fullPayment = await _paymentRepository.GetByIdAsync(created.Id);

            if (fullPayment == null)
            {
                return (false, "Không thể tải lại thanh toán sau khi tạo", null);
            }

            return (true, "Tạo yêu cầu thanh toán thành công", MapToDto(fullPayment, _configuration));
        }

        public async Task<PaymentDto?> GetByBookingIdAsync(int bookingId, int userId, bool isStaff)
        {
            var payment = await _paymentRepository.GetByBookingIdAsync(bookingId);
            return payment == null || (!isStaff && payment.Booking?.UserId != userId) ? null : MapToDto(payment, _configuration);
        }

        public async Task<List<PaymentDto>> GetAllAsync()
        {
            var payments = await _paymentRepository.GetAllAsync();
            return payments.Select(p => MapToDto(p, _configuration)).ToList();
        }

        public async Task<(bool Success, string Message)> MarkTransferredAsync(int paymentId, string note, int userId)
        {
            var payment = await _paymentRepository.GetByIdAsync(paymentId);

            if (payment == null)
            {
                return (false, "Không tìm thấy thanh toán");
            }

            if (payment.Booking?.UserId != userId || (payment.Booking.Status != "Pending" && payment.Booking.Status != "Confirmed"))
            {
                return (false, "Không thể cập nhật thanh toán này");
            }

            if (!string.IsNullOrEmpty(payment.Booking?.QuoteSnapshot))
                return (false, "Sử dụng đối soát giao dịch của sàn");
            if (payment.Status != "PendingTransfer" && payment.Status != "Rejected")
            {
                return (false, "Thanh toán này không ở trạng thái chờ chuyển khoản");
            }

            payment.Status = "PendingConfirmation";
            payment.TransferredAt = DateTime.UtcNow;
            payment.Note = note;

            await _paymentRepository.UpdateAsync(payment);
            return (true, "Đã ghi nhận yêu cầu xác nhận chuyển khoản");
        }

        public async Task<(bool Success, string Message)> ConfirmPaymentAsync(int paymentId, string note)
        {
            var payment = await _paymentRepository.GetByIdAsync(paymentId);

            if (payment == null)
            {
                return (false, "Không tìm thấy thanh toán");
            }

            if (!string.IsNullOrEmpty(payment.Booking?.QuoteSnapshot))
                return (false, "Sử dụng đối soát giao dịch của sàn");
            if (payment.Status != "PendingConfirmation")
            {
                return (false, "Thanh toán này chưa được khách xác nhận chuyển khoản");
            }

            if (payment.Booking == null || (payment.Booking.Status != "Pending" && payment.Booking.Status != "Confirmed"))
            {
                return (false, "Booking không còn ở trạng thái có thể thanh toán");
            }

            payment.Status = "Paid";
            payment.ConfirmedAt = DateTime.UtcNow;
            payment.Note = string.IsNullOrWhiteSpace(note) ? payment.Note : note;

            payment.Booking.Status = "Confirmed";

            var contract = payment.Booking.Contract ?? new Contract
            {
                BookingId = payment.BookingId,
                ContractNumber = $"HD-RC-{DateTime.UtcNow:yyyyMMdd}-{payment.BookingId}",
                CreatedAt = DateTime.UtcNow,
                Terms = ContractService.DefaultTerms,
                Status = "Active"
            };
            payment.Booking.Contract = contract;
            // One SaveChanges persists payment, booking and contract atomically.
            await _paymentRepository.UpdateAsync(payment);

            try
            {
                await _emailService.SendContractEmailAsync(
                    payment.Booking.User.Email,
                    contract,
                    payment.Booking,
                    payment);

                return (true, "Xác nhận thanh toán thành công. Hợp đồng đã được gửi qua email khách hàng.");
            }
            catch (Exception)
            {
                return (true, "Đã xác nhận thanh toán và tạo hợp đồng, nhưng gửi email chưa thành công.");
            }
        }

        public async Task<(bool Success, string Message)> RejectPaymentAsync(int paymentId, string note)
        {
            var payment = await _paymentRepository.GetByIdAsync(paymentId);

            if (payment == null)
            {
                return (false, "Không tìm thấy thanh toán");
            }

            if (!string.IsNullOrEmpty(payment.Booking?.QuoteSnapshot))
                return (false, "Sử dụng đối soát giao dịch của sàn");
            if (payment.Status != "PendingConfirmation")
            {
                return (false, "Chỉ có thể từ chối khoản đang chờ xác nhận");
            }

            payment.Status = "Rejected";
            payment.Note = string.IsNullOrWhiteSpace(note)
                ? "Thông tin chuyển khoản chưa hợp lệ. Vui lòng kiểm tra và gửi lại."
                : note;

            await _paymentRepository.UpdateAsync(payment);
            return (true, "Đã từ chối xác nhận thanh toán. Khách hàng có thể gửi lại yêu cầu.");
        }

        private static PaymentDto MapToDto(Payment payment, IConfiguration configuration)
        {
            return new PaymentDto
            {
                Id = payment.Id,
                BookingId = payment.BookingId,
                Amount = payment.Amount,
                PaymentMethod = payment.PaymentMethod,
                Status = payment.Status,
                TransactionCode = payment.TransactionCode,
                TransferContent = payment.TransferContent,
                CreatedAt = payment.CreatedAt,
                TransferredAt = payment.TransferredAt,
                ConfirmedAt = payment.ConfirmedAt,
                Note = payment.Note,
                CustomerName = payment.Booking?.User?.FullName ?? "Chưa có khách hàng",
                CarName = payment.Booking?.Car == null
                    ? "Chưa có xe"
                    : $"{payment.Booking.Car.Brand} {payment.Booking.Car.Model}",
                BankName = configuration["BankTransferSettings:BankName"] ?? "",
                AccountNumber = configuration["BankTransferSettings:AccountNumber"] ?? "",
                AccountHolder = configuration["BankTransferSettings:AccountHolder"] ?? ""
            };
        }
    }
}
