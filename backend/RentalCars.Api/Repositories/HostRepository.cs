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
        public async Task<HostStats> StatsAsync(int userId)
        {
            var cars = await _context.Cars.CountAsync(c => c.OwnerUserId == userId && c.ListingStatus == "Approved");
            var trips = await _context.Bookings.CountAsync(b => b.HostUserId == userId && b.Status == "Completed");
            var ratings = _context.CarReviews.Where(r => r.IsVisible && _context.Cars.Any(c => c.Id == r.CarId && c.OwnerUserId == userId));
            var reviewCount = await ratings.CountAsync();
            var rating = reviewCount == 0 ? (double?)null : await ratings.AverageAsync(r => (double)r.Rating);
            // Chỉ tính đơn cần chủ xe trả lời; xe đặt nhanh được nhận tự động nên không đưa vào.
            var requests = await _context.Bookings.Where(b => b.HostUserId == userId && !b.InstantBooked && b.Status != "Pending")
                .OrderByDescending(b => b.Id).Take(200)
                .Select(b => new { b.Status, b.CreatedAt, DecidedAt = b.Events.Where(e => e.Action == "HostDecision").Select(e => (DateTime?)e.CreatedAt).FirstOrDefault() })
                .ToListAsync();
            var answered = requests.Where(r => r.DecidedAt != null).ToList();
            var counted = requests.Where(r => r.DecidedAt != null || r.Status == "Expired").ToList();
            // Đơn bị từ chối: đã trả lời nhưng kết thúc ở Cancelled mà không qua bước chờ thanh toán.
            var declined = answered.Count(r => r.Status == "Cancelled");
            return new HostStats(cars, trips, rating, reviewCount,
                counted.Count == 0 ? null : (int)Math.Round(100.0 * answered.Count / counted.Count),
                answered.Count == 0 ? null : (int)Math.Max(1, Math.Round(answered.Average(r => (r.DecidedAt!.Value - r.CreatedAt).TotalMinutes))),
                answered.Count == 0 ? null : (int)Math.Round(100.0 * (answered.Count - declined) / answered.Count));
        }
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
        // Khoản chờ chi đứng trước để không bị đẩy khỏi danh sách khi có nhiều khoản đã chi.
        public async Task<List<(HostPayout Payout, string HostName, string CarName)>> PayoutsAsync(int? hostId)
        {
            var rows = await _context.HostPayouts.AsNoTracking()
                .Where(p => !hostId.HasValue || p.HostUserId == hostId)
                .OrderByDescending(p => p.Status == "Pending").ThenByDescending(p => p.Id).Take(200)
                .Select(p => new
                {
                    Payout = p,
                    HostName = _context.HostProfiles.Where(h => h.UserId == p.HostUserId).Select(h => h.DisplayName).FirstOrDefault(),
                    CarName = _context.Bookings.Where(b => b.Id == p.BookingId).Select(b => b.Car.Brand + " " + b.Car.Model).FirstOrDefault()
                }).ToListAsync();
            return rows.Select(r => (r.Payout, r.HostName ?? "", r.CarName ?? "")).ToList();
        }
    }
}
