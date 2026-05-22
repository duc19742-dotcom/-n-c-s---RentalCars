using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public class PasswordResetOtpRepository : IPasswordResetOtpRepository
    {
        private readonly AppDbContext _context;

        public PasswordResetOtpRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task AddAsync(PasswordResetOtp otp)
        {
            _context.PasswordResetOtps.Add(otp);
            await _context.SaveChangesAsync();
        }

        public async Task<PasswordResetOtp?> GetLatestValidOtpAsync(string email, string otpCode)
        {
            return await _context.PasswordResetOtps
                .Where(x => x.Email == email
                            && x.OtpCode == otpCode
                            && x.IsUsed == false
                            && x.ExpireAt > DateTime.UtcNow)
                .OrderByDescending(x => x.Id)
                .FirstOrDefaultAsync();
        }

        public async Task MarkAsUsedAsync(PasswordResetOtp otp)
        {
            otp.IsUsed = true;
            _context.PasswordResetOtps.Update(otp);
            await _context.SaveChangesAsync();
        }
    }
}