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
        private readonly IContractService _contractService;
        private readonly IEmailService _emailService;

        public PaymentService(
            IPaymentRepository paymentRepository,
            IBookingRepository bookingRepository,
            IConfiguration configuration,
            IContractService contractService,
            IEmailService emailService)
        {
            _paymentRepository = paymentRepository;
            _bookingRepository = bookingRepository;
            _configuration = configuration;
            _contractService = contractService;
            _emailService = emailService;
        }

        public async Task<(bool Success, string Message, PaymentDto? Payment)> CreateFromBookingAsync(CreatePaymentFromBookingDto dto)
        {
            var booking = await _bookingRepository.GetByIdAsync(dto.BookingId);

            if (booking == null)
            {
                return (false, "Không tìm thấy booking", null);
            }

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

        public async Task<PaymentDto?> GetByBookingIdAsync(int bookingId)
        {
            var payment = await _paymentRepository.GetByBookingIdAsync(bookingId);
            return payment == null ? null : MapToDto(payment, _configuration);
        }

        public async Task<List<PaymentDto>> GetAllAsync()
        {
            var payments = await _paymentRepository.GetAllAsync();
            return payments.Select(p => MapToDto(p, _configuration)).ToList();
        }

        public async Task<(bool Success, string Message)> MarkTransferredAsync(int paymentId, string note)
        {
            var payment = await _paymentRepository.GetByIdAsync(paymentId);

            if (payment == null)
            {
                return (false, "Không tìm thấy thanh toán");
            }

            if (payment.Status != "PendingTransfer")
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

            if (payment.Status != "PendingConfirmation")
            {
                return (false, "Thanh toán này chưa được khách xác nhận chuyển khoản");
            }

            payment.Status = "Paid";
            payment.ConfirmedAt = DateTime.UtcNow;
            payment.Note = string.IsNullOrWhiteSpace(note) ? payment.Note : note;

            if (payment.Booking != null)
            {
                payment.Booking.Status = "Confirmed";
            }

            await _paymentRepository.UpdateAsync(payment);

            if (payment.Booking == null)
            {
                return (true, "Đã xác nhận thanh toán nhưng không tìm thấy dữ liệu booking để gửi hợp đồng");
            }

            try
            {
                var contract = await _contractService
                    .GetOrCreateContractForPaidBookingAsync(payment.BookingId);

                if (contract == null)
                {
                    return (true, "Đã xác nhận thanh toán nhưng chưa thể tạo hợp đồng");
                }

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