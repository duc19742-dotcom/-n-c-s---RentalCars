using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IContractRepository
    {
        Task<Contract> AddAsync(Contract contract);
        Task<List<Contract>> GetAllAsync();
        Task<Contract?> GetByBookingIdAsync(int bookingId);
        Task<Contract?> GetByIdAsync(int id);
    }
}
