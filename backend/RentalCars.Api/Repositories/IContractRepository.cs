using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IContractRepository
    {
        Task<List<Contract>> GetAllAsync();
        Task<Contract?> GetByIdAsync(int id);
    }
}
