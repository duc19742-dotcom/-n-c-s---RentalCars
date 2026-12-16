using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public class DriverLicenseVerificationRepository : IDriverLicenseVerificationRepository
    {
        private readonly AppDbContext _context;

        public DriverLicenseVerificationRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<DriverLicenseVerification?> GetByUserIdAsync(int userId)
        {
            return await _context.DriverLicenseVerifications
                .Include(v => v.User)
                .FirstOrDefaultAsync(v => v.UserId == userId);
        }

        public async Task<DriverLicenseVerification?> GetByIdAsync(int id)
        {
            return await _context.DriverLicenseVerifications
                .Include(v => v.User)
                .FirstOrDefaultAsync(v => v.Id == id);
        }

        public async Task<List<DriverLicenseVerification>> GetPendingAsync()
        {
            return await _context.DriverLicenseVerifications
                .Include(v => v.User)
                .Where(v => v.Status == "Pending")
                .OrderByDescending(v => v.SubmittedAt)
                .ToListAsync();
        }

        public async Task<DriverLicenseVerification> AddAsync(DriverLicenseVerification verification)
        {
            _context.DriverLicenseVerifications.Add(verification);
            await _context.SaveChangesAsync();
            return verification;
        }

        public async Task UpdateAsync(DriverLicenseVerification verification)
        {
            _context.DriverLicenseVerifications.Update(verification);
            await _context.SaveChangesAsync();
        }
    }
}
