using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IReviewService
    {
        Task<object> ListAsync(int carId);
        Task<object> HighlightsAsync();
        Task CreateAsync(int bookingId, int userId, CarReviewDto dto); Task HideAsync(int id, string reason);
    }
}
