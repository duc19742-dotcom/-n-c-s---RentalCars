using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IHostRepository
    {
        Task<HostProfile?> GetAsync(int userId);
        Task<HostStats> StatsAsync(int userId);
        Task<List<HostProfile>> PendingAsync();
        Task<List<HostProfile>> AllProfilesAsync();
        Task<bool> HasActiveBookingAsync(int carId);
        Task SaveProfileAsync(HostProfile profile, int? actorId = null, string action = "HostProfileSaved");
        Task<List<PlatformAudit>> AuditAsync();
        Task<List<Car>> CarsAsync(int? ownerId, bool pending = false);
        Task<Car?> CarAsync(int id);
        Task SaveCarAsync(Car car, int? actorId = null);
        Task<List<(HostPayout Payout, string HostName, string CarName)>> PayoutsAsync(int? hostId);
    }
}
