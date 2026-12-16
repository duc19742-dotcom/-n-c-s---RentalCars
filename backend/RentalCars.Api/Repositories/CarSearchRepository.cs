using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using RentalCars.Api.Data;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
namespace RentalCars.Api.Repositories
{
    public class CarSearchRepository : ICarSearchRepository
    {
        private readonly AppDbContext _context;
        private readonly RentalPolicyOptions _policy;
        public CarSearchRepository(AppDbContext context, IOptions<RentalPolicyOptions> policy)
        {
            _context = context;
            _policy = policy.Value;
        }
        public async Task<bool> IsAvailableAsync(int carId, DateTime start, DateTime end, int? exceptBookingId = null)
        {
            var buffer = _policy.TurnaroundMinutes;
            return !await _context.CarAvailabilityBlocks.AnyAsync(b => b.CarId == carId && start < b.EndDate && end > b.StartDate)
                && !await _context.Bookings.AnyAsync(b => b.CarId == carId && b.Id != exceptBookingId &&
                    b.Status != "Cancelled" && b.Status != "Completed" && b.Status != "Expired" &&
                    (b.HoldExpiresAt == null || b.HoldExpiresAt > DateTime.UtcNow ||
                        b.Transactions.Any(t => (t.Status == "PendingConfirmation" || t.Status == "Paid")) || b.Payment != null && (b.Payment.Status == "PendingConfirmation" || b.Payment.Status == "Paid")) &&
                    start < b.EndDate.AddMinutes(buffer) && end.AddMinutes(buffer) > b.StartDate);
        }
        public async Task<(List<Car> Cars, int Total)> SearchAsync(CarSearchDto query)
        {
            var cars = _context.Cars.AsNoTracking().Include(c => c.Images).Where(c => c.Status == "Available" && c.ListingStatus == "Approved" &&
                c.OwnerUserId != null && _context.HostProfiles.Any(h => h.UserId == c.OwnerUserId && h.Status == "Approved") &&
                c.InspectionExpiresOn >= DateTime.UtcNow.AddHours(7).Date && c.InsuranceExpiresOn >= DateTime.UtcNow.AddHours(7).Date);
            if (query.OwnerUserId.HasValue)
                cars = cars.Where(c => c.OwnerUserId == query.OwnerUserId);
            if (!string.IsNullOrWhiteSpace(query.Keyword))
            {
                var word = query.Keyword.Trim();
                cars = cars.Where(c => c.Brand.Contains(word) || c.Model.Contains(word) || c.RentalLocation.Contains(word));
            }
            if (!string.IsNullOrWhiteSpace(query.City))
                cars = cars.Where(c => c.City == query.City);
            if (query.Seats.HasValue)
                cars = cars.Where(c => c.Seats == query.Seats);
            if (query.InstantBook == true)
                cars = cars.Where(c => c.InstantBook);
            if (!string.IsNullOrWhiteSpace(query.Transmission))
                cars = cars.Where(c => c.Transmission == query.Transmission);
            if (!string.IsNullOrWhiteSpace(query.FuelType))
                cars = cars.Where(c => c.FuelType == query.FuelType);
            if (query.MinPrice.HasValue)
                cars = cars.Where(c => c.PricePerDay >= query.MinPrice);
            if (query.MaxPrice.HasValue)
                cars = cars.Where(c => c.PricePerDay <= query.MaxPrice);
            if (query.StartDate.HasValue && query.EndDate.HasValue)
            {
                var start = query.StartDate.Value;
                var end = query.EndDate.Value;
                var buffer = _policy.TurnaroundMinutes;
                cars = cars.Where(c => c.InspectionExpiresOn >= end.Date && c.InsuranceExpiresOn >= end.Date && !_context.CarAvailabilityBlocks.Any(b => b.CarId == c.Id && start < b.EndDate && end > b.StartDate)
                    && !_context.Bookings.Any(b => b.CarId == c.Id && b.Status != "Cancelled" && b.Status != "Completed" && b.Status != "Expired" &&
                        (b.HoldExpiresAt == null || b.HoldExpiresAt > DateTime.UtcNow || b.Transactions.Any(t => (t.Status == "PendingConfirmation" || t.Status == "Paid")) || b.Payment != null && (b.Payment.Status == "PendingConfirmation" || b.Payment.Status == "Paid")) &&
                        start < b.EndDate.AddMinutes(buffer) && end.AddMinutes(buffer) > b.StartDate));
            }
            var total = await cars.CountAsync();
            return (await cars.OrderBy(c => c.PricePerDay).ThenBy(c => c.Id).Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).ToListAsync(), total);
        }
    }
}
