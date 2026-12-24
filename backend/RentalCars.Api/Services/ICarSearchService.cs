using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface ICarSearchService
    {
        Task<object> SearchAsync(CarSearchDto query);
        Task<object?> DetailAsync(int carId);
        Task<object> SimilarAsync(int carId);
        Task<object> CalendarAsync(int carId, DateTime? from, int days);
        Task<object> FacetsAsync();
        Task<object> QuoteAsync(CreateBookingDto dto);
        Task<object> FavoritesAsync(int userId);
        Task<List<int>> FavoriteIdsAsync(int userId);
        Task SetFavoriteAsync(int userId, int carId, bool saved);
    }
}
