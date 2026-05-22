using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IPaymentService
    {
        Task<(bool Success, string Message, PaymentDto? Payment)> CreateFromBookingAsync(CreatePaymentFromBookingDto dto);
        Task<PaymentDto?> GetByBookingIdAsync(int bookingId);
        Task<List<PaymentDto>> GetAllAsync();
        Task<(bool Success, string Message)> MarkTransferredAsync(int paymentId, string note);
        Task<(bool Success, string Message)> ConfirmPaymentAsync(int paymentId, string note);
    }
}