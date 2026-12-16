using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public class HostRepository : IHostRepository
    {
        private readonly AppDbContext _context;
        public HostRepository(AppDbContext context)
        {
            _context = context;
        }
        public Task<HostProfile?> GetAsync(int userId) => _context.HostProfiles.FirstOrDefaultAsync(h => h.UserId == userId);
        public Task<List<HostProfile>> AllProfilesAsync() => _context.HostProfiles.OrderByDescending(h => h.Id).Take(100).ToListAsync();
        public Task<bool> HasActiveBookingAsync(int carId) => _context.Bookings.AnyAsync(b => b.CarId == carId && b.Status != "Cancelled" && b.Status != "Expired" && b.Status != "Completed");
        public Task<List<HostProfile>> PendingAsync() => _context.HostProfiles.Where(h => h.Status == "Pending").OrderBy(h => h.Id).Take(100).ToListAsync();
        public Task<List<PlatformAudit>> AuditAsync() => _context.PlatformAudits.AsNoTracking().OrderByDescending(a => a.Id).Take(100).ToListAsync();
        public async Task SaveProfileAsync(HostProfile profile, int? actorId = null, string action = "HostProfileSaved")
        {
            if (profile.Id == 0)
                _context.HostProfiles.Add(profile);
            _context.PlatformAudits.Add(new PlatformAudit { ActorUserId = actorId, EntityType = "Host", EntityId = profile.UserId, Action = action, Details = profile.Status + "; " + profile.ReviewNote });
            await _context.SaveChangesAsync();
        }
        public Task<List<Car>> CarsAsync(int? ownerId, bool pending = false) => _context.Cars.Include(c => c.Images)
            .Where(c => (!ownerId.HasValue || c.OwnerUserId == ownerId) && (!pending || c.ListingStatus == "Pending"))
            .OrderByDescending(c => c.Id).Take(100).ToListAsync();
        public Task<Car?> CarAsync(int id) => _context.Cars.Include(c => c.Images).FirstOrDefaultAsync(c => c.Id == id);
        public async Task SaveCarAsync(Car car, int? actorId = null)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();
            if (car.Id != 0)
            {
                var current = await _context.Cars.FromSqlInterpolated($"SELECT * FROM Cars WITH (UPDLOCK,HOLDLOCK) WHERE Id={car.Id}").AsNoTracking().SingleAsync();
                if ((car.LicensePlate != current.LicensePlate || car.Brand != current.Brand || car.Model != current.Model) && await HasActiveBookingAsync(car.Id))
                    throw new RentalCars.Api.Services.BusinessRuleException("Xe đã có đơn đang xử lý; không thể đổi danh tính xe");
            }
            else
                _context.Cars.Add(car);
            await _context.SaveChangesAsync();
            _context.PlatformAudits.Add(new PlatformAudit { ActorUserId = actorId, EntityType = "Car", EntityId = car.Id, Action = "ListingChanged", Details = car.LicensePlate + "; " + car.ListingStatus + "; " + car.ListingReviewNote });
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
        }
        public Task<List<HostPayout>> PayoutsAsync(int? hostId) => _context.HostPayouts.AsNoTracking().Where(p => !hostId.HasValue || p.HostUserId == hostId).OrderByDescending(p => p.Id).Take(100).ToListAsync();
    }
}
