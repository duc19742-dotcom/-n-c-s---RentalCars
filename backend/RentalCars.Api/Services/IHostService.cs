using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Services
{
    public interface IHostService
    {
        Task<object> AllProfilesAsync();
        Task<object> AuditAsync();
        Task UpdateBankAsync(int userId, int staffId, HostBankUpdateDto dto);
        Task SuspendAsync(int userId, int staffId, bool suspended, string note);
        Task AssignLegacyCarAsync(int carId, int ownerId, int staffId);
        Task<object?> PublicProfileAsync(int userId);
        Task<object?> ProfileAsync(int userId);
        Task RegisterAsync(int userId, RegisterHostDto dto);
        Task<object> PendingAsync();
        Task ReviewAsync(int userId, int staffId, ReviewHostDto dto);
        Task<object> CarsAsync(int userId);
        Task<object> PendingCarsAsync();
        Task<object> DocumentsAsync(int carId, int userId, bool isAdmin);
        Task<Car> SaveCarAsync(int userId, int? carId, HostCarDto dto);
        Task SuspendCarAsync(int carId, int staffId, bool suspended, string note);
        Task ReviewCarAsync(int carId, int staffId, ReviewHostDto dto);
        Task<List<HostPayoutDto>> PayoutsAsync(int? hostId);
    }
}
