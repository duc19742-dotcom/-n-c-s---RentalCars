using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IPromotionRepository
    {
        Task<Promotion?> GetAsync(string code, bool forUpdate);
        Task<int> UsedAsync(string code);
        Task<List<Promotion>> ListAsync(int ownerId);
        Task AddAsync(Promotion promotion);
    }
}
