using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface ICancellationService
    {
        Task ReportNoShowAsync(int bookingId, int hostId, CancellationDto dto);
        Task SetRefundAccountAsync(int bookingId, int userId, RefundAccountDto dto);
        Task<object> PreviewAsync(int bookingId, int userId, bool isAdmin);
        Task<object> RequestAsync(int bookingId, int userId, bool isAdmin, CancellationDto dto);
        Task ReviewAsync(int bookingId, int staffId, ReviewHostDto dto);
        Task CompleteRefundAsync(int bookingId, int transactionId, int staffId, TransactionReviewDto dto);
    }
}
