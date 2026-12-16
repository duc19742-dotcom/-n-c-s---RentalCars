using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IHostPayoutService
    {
        Task RefreshDestinationAsync(int bookingId, int staffId, CancellationDto dto);
        Task CreateAsync(int bookingId, int staffId);
        Task CompleteAsync(int bookingId, int staffId, TransactionReviewDto dto);
        Task<object> CompleteBatchAsync(int staffId, PayoutBatchDto dto);
    }
}
