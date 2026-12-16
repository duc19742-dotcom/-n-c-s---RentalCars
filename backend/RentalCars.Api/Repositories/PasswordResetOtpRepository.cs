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

        public async Task<bool> AddAsync(PasswordResetOtp otp)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();
            var user = await _context.Users.FromSqlInterpolated(
                $"SELECT * FROM Users WITH (UPDLOCK, HOLDLOCK) WHERE Email = {otp.Email}").SingleOrDefaultAsync();
            if (user == null)
                return false;
            var recent = await _context.PasswordResetOtps.AnyAsync(x => x.Email == otp.Email && x.ExpireAt > DateTime.UtcNow.AddMinutes(4));
            if (recent)
                return false;
            await _context.PasswordResetOtps.Where(x => x.Email == otp.Email && !x.IsUsed)
                .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.IsUsed, true));
            _context.PasswordResetOtps.Add(otp);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return true;
        }

        public async Task<bool> ResetPasswordAsync(string email, string otpCode, string passwordHash)
        {
            email = email.Trim().ToLowerInvariant();
            await using var transaction = await _context.Database.BeginTransactionAsync();
            var user = await _context.Users.FromSqlInterpolated(
                $"SELECT * FROM Users WITH (UPDLOCK, HOLDLOCK) WHERE Email = {email}").SingleOrDefaultAsync();
            if (user == null)
                return false;
            var otp = await _context.PasswordResetOtps.Where(x => x.Email == email)
                .OrderByDescending(x => x.Id).FirstOrDefaultAsync();
            if (otp == null || otp.IsUsed || otp.ExpireAt <= DateTime.UtcNow || otp.FailedAttempts >= 5)
                return false;
            // Legacy plaintext codes are invalidated by the accompanying migration.
            if (!otp.OtpCode.StartsWith("$2") || !BCrypt.Net.BCrypt.Verify(otpCode, otp.OtpCode))
            {
                otp.FailedAttempts++;
                if (otp.FailedAttempts >= 5)
                    otp.IsUsed = true;
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
                return false;
            }
            user.TokenVersion++;
            user.PasswordHash = passwordHash;
            otp.IsUsed = true;
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return true;
        }
    }
}
