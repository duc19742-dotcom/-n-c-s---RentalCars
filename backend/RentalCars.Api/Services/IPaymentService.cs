using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IPaymentService
    {
        Task<(bool Success, string Message, PaymentDto? Payment)> CreateFromBookingAsync(CreatePaymentFromBookingDto dto, int userId);
        Task<PaymentDto?> GetByBookingIdAsync(int bookingId, int userId, bool isStaff);
        Task<List<PaymentDto>> GetAllAsync();
        Task<(bool Success, string Message)> MarkTransferredAsync(int paymentId, string note, int userId);
        Task<(bool Success, string Message)> ConfirmPaymentAsync(int paymentId, string note);
        Task<(bool Success, string Message)> RejectPaymentAsync(int paymentId, string note);
    }
}
