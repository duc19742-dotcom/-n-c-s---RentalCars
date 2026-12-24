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

        // Xe đủ điều kiện hiện công khai: đang cho thuê, đã duyệt, chủ xe hoạt động, giấy tờ còn hạn.
        private IQueryable<Car> PublicCars()
        {
            var today = DateTime.UtcNow.AddHours(7).Date;
            return _context.Cars.AsNoTracking().Include(c => c.Images).Where(c => c.Status == "Available" && c.ListingStatus == "Approved" &&
                c.OwnerUserId != null && _context.HostProfiles.Any(h => h.UserId == c.OwnerUserId && h.Status == "Approved") &&
                c.InspectionExpiresOn >= today && c.InsuranceExpiresOn >= today);
        }

        // Đơn đang giữ lịch xe: chưa kết thúc và còn trong hạn giữ chỗ hoặc đã có tiền.
        private IQueryable<Booking> HoldingBookings() => _context.Bookings.Where(b =>
            b.Status != "Cancelled" && b.Status != "Completed" && b.Status != "Expired" &&
            (b.HoldExpiresAt == null || b.HoldExpiresAt > DateTime.UtcNow ||
                b.Transactions.Any(t => t.Status == "PendingConfirmation" || t.Status == "Paid") ||
                b.Payment != null && (b.Payment.Status == "PendingConfirmation" || b.Payment.Status == "Paid")));

        private IQueryable<CarListing> WithStats(IQueryable<Car> cars) => cars.Select(c => new CarListing
        {
            Car = c,
            Rating = _context.CarReviews.Where(r => r.CarId == c.Id && r.IsVisible).Average(r => (double?)r.Rating),
            ReviewCount = _context.CarReviews.Count(r => r.CarId == c.Id && r.IsVisible),
            TripCount = _context.Bookings.Count(b => b.CarId == c.Id && b.Status == "Completed")
        });

        public async Task<bool> IsAvailableAsync(int carId, DateTime start, DateTime end, int? exceptBookingId = null)
        {
            var buffer = _policy.TurnaroundMinutes;
            return !await _context.CarAvailabilityBlocks.AnyAsync(b => b.CarId == carId && start < b.EndDate && end > b.StartDate)
                && !await HoldingBookings().AnyAsync(b => b.CarId == carId && b.Id != exceptBookingId &&
                    start < b.EndDate.AddMinutes(buffer) && end.AddMinutes(buffer) > b.StartDate);
        }

        public async Task<(List<CarListing> Cars, int Total)> SearchAsync(CarSearchDto query)
        {
            var cars = PublicCars();
            if (query.OwnerUserId.HasValue)
                cars = cars.Where(c => c.OwnerUserId == query.OwnerUserId);
            // Mỗi từ khóa phải khớp hãng, dòng xe hoặc khu vực: "vios hà nội" tìm đúng xe Vios ở Hà Nội.
            foreach (var word in (query.Keyword ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries).Take(6))
                cars = cars.Where(c => c.Brand.Contains(word) || c.Model.Contains(word) || c.RentalLocation.Contains(word) || c.City.Contains(word));
            if (!string.IsNullOrWhiteSpace(query.City))
                cars = cars.Where(c => c.City == query.City);
            if (!string.IsNullOrWhiteSpace(query.Brand))
                cars = cars.Where(c => c.Brand == query.Brand);
            if (query.Seats.HasValue)
                cars = cars.Where(c => c.Seats == query.Seats);
            if (query.InstantBook == true)
                cars = cars.Where(c => c.InstantBook);
            if (query.NoDeposit == true)
                cars = cars.Where(c => c.DepositMethod == "None");
            if (query.Delivery == true)
                cars = cars.Where(c => c.DeliveryEnabled);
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
                var holding = HoldingBookings();
                cars = cars.Where(c => c.InspectionExpiresOn >= end.Date && c.InsuranceExpiresOn >= end.Date &&
                    !_context.CarAvailabilityBlocks.Any(b => b.CarId == c.Id && start < b.EndDate && end > b.StartDate) &&
                    !holding.Any(b => b.CarId == c.Id && start < b.EndDate.AddMinutes(buffer) && end.AddMinutes(buffer) > b.StartDate));
            }
            var total = await cars.CountAsync();
            var rows = WithStats(cars);
            rows = query.Sort switch
            {
                "priceAsc" => rows.OrderBy(r => r.Car.PricePerDay).ThenBy(r => r.Car.Id),
                "priceDesc" => rows.OrderByDescending(r => r.Car.PricePerDay).ThenBy(r => r.Car.Id),
                "rating" => rows.OrderByDescending(r => r.Rating ?? 0).ThenByDescending(r => r.ReviewCount).ThenBy(r => r.Car.Id),
                "trips" => rows.OrderByDescending(r => r.TripCount).ThenByDescending(r => r.Rating ?? 0).ThenBy(r => r.Car.Id),
                "newest" => rows.OrderByDescending(r => r.Car.Id),
                // Đề xuất: điểm cao và nhiều chuyến lên trước; xe chưa có đánh giá được tính mức trung bình để không bị đẩy xuống cuối.
                _ => rows.OrderByDescending(r => (r.Rating ?? 4.5) + (r.TripCount > 10 ? 0.5 : r.TripCount * 0.05)).ThenBy(r => r.Car.PricePerDay).ThenBy(r => r.Car.Id)
            };
            return (await rows.Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).AsSplitQuery().ToListAsync(), total);
        }

        public Task<CarListing?> ListingAsync(int carId) => WithStats(_context.Cars.AsNoTracking().Include(c => c.Images).Where(c => c.Id == carId)).AsSplitQuery().FirstOrDefaultAsync();
        public Task<List<CarListing>> ListingsAsync(IReadOnlyCollection<int> carIds) => WithStats(PublicCars().Where(c => carIds.Contains(c.Id))).AsSplitQuery().ToListAsync();

        // Xe tương tự: cùng thành phố, ưu tiên cùng số chỗ rồi đến giá gần nhất.
        public Task<List<CarListing>> SimilarAsync(Car car, int take) => WithStats(PublicCars()
                .Where(c => c.Id != car.Id && c.City == car.City)
                .OrderBy(c => c.Seats == car.Seats ? 0 : 1)
                .ThenBy(c => c.PricePerDay > car.PricePerDay ? c.PricePerDay - car.PricePerDay : car.PricePerDay - c.PricePerDay)
                .ThenBy(c => c.Id).Take(take)).AsSplitQuery().ToListAsync();

        // Khoảng thời gian xe đã kín, không kèm lý do hay thông tin người đặt.
        public async Task<List<BusyRange>> BusyRangesAsync(int carId, DateTime from, DateTime to)
        {
            var buffer = _policy.TurnaroundMinutes;
            var blocks = await _context.CarAvailabilityBlocks.Where(b => b.CarId == carId && b.EndDate > from && b.StartDate < to)
                .Select(b => new { b.StartDate, b.EndDate }).ToListAsync();
            var bookings = await HoldingBookings().Where(b => b.CarId == carId && b.EndDate.AddMinutes(buffer) > from && b.StartDate < to)
                .Select(b => new { b.StartDate, b.EndDate }).ToListAsync();
            var merged = new List<BusyRange>();
            foreach (var range in blocks.Select(b => new BusyRange(b.StartDate, b.EndDate))
                .Concat(bookings.Select(b => new BusyRange(b.StartDate, b.EndDate.AddMinutes(buffer)))).OrderBy(r => r.Start))
            {
                if (merged.Count > 0 && range.Start <= merged[^1].End)
                    merged[^1] = merged[^1] with { End = range.End > merged[^1].End ? range.End : merged[^1].End };
                else
                    merged.Add(range);
            }
            return merged;
        }

        public async Task<List<CityFacet>> CitiesAsync() => (await PublicCars().Where(c => c.City != "").GroupBy(c => c.City)
            .Select(g => new { City = g.Key, Count = g.Count(), MinPrice = g.Min(c => c.PricePerDay) }).ToListAsync())
            .OrderByDescending(c => c.Count).Select(c => new CityFacet(c.City, c.Count, c.MinPrice)).ToList();
        public async Task<List<BrandFacet>> BrandsAsync() => (await PublicCars().GroupBy(c => c.Brand)
            .Select(g => new { Brand = g.Key, Count = g.Count() }).ToListAsync())
            .OrderBy(b => b.Brand).Select(b => new BrandFacet(b.Brand, b.Count)).ToList();
    }
}
