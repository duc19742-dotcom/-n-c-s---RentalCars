using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IDriverLicenseVerificationRepository
    {
        Task<DriverLicenseVerification?> GetByUserIdAsync(int userId);
        Task<DriverLicenseVerification?> GetByIdAsync(int id);
        Task<List<DriverLicenseVerification>> GetPendingAsync();
        Task<DriverLicenseVerification> AddAsync(DriverLicenseVerification verification);
        Task UpdateAsync(DriverLicenseVerification verification);
    }
}
