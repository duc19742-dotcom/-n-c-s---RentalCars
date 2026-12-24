namespace RentalCars.Api.Repositories
{
    public interface IFavoriteRepository
    {
        Task<List<int>> CarIdsAsync(int userId);
        Task SetAsync(int userId, int carId, bool saved);
    }
}
