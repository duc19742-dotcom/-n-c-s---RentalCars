using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class CarSearchService : ICarSearchService
    {
        private readonly ICarSearchRepository _search;
        private readonly IQuoteService _quotes;
        private readonly IHostRepository _hosts;
        private readonly IPromotionService _promotions;
        private readonly IFavoriteRepository _favorites;
        private readonly RentalPolicyOptions _policy;
        public CarSearchService(ICarSearchRepository search, IQuoteService quotes, IHostRepository hosts, IPromotionService promotions, IFavoriteRepository favorites, IOptions<RentalPolicyOptions> policy)
        {
            _search = search;
            _quotes = quotes;
            _hosts = hosts;
            _promotions = promotions;
            _favorites = favorites;
            _policy = policy.Value;
        }

        public async Task<object> SearchAsync(CarSearchDto query)
        {
            if (query.StartDate.HasValue && (query.StartDate < RentalClock.VietnamNow || query.EndDate <= query.StartDate))
                throw new BusinessRuleException("Thời gian tìm kiếm không hợp lệ");
            var result = await _search.SearchAsync(query);
            return new
            {
                items = result.Cars.Select(c => PublicCar.Card(c, TryQuote(c.Car, query))).ToList(),
                result.Total,
                query.Page,
                query.PageSize
            };
        }

        // Giá tổng theo ngày đang tìm; khoảng ngày không tính được thì thẻ xe chỉ hiện giá mỗi ngày.
        private QuoteDto? TryQuote(Car car, CarSearchDto query)
        {
            if (query.StartDate == null || query.EndDate == null)
                return null;
            try
            {
                return _quotes.Calculate(car, query.StartDate.Value, query.EndDate.Value, "AtLocation");
            }
            catch (BusinessRuleException)
            {
                return null;
            }
        }

        private async Task<CarListing?> VisibleAsync(int carId)
        {
            var item = await _search.ListingAsync(carId);
            return item?.Car.OwnerUserId != null && item.Car.ListingStatus == "Approved" && (await _hosts.GetAsync(item.Car.OwnerUserId.Value))?.Status == "Approved" ? item : null;
        }

        public async Task<object?> DetailAsync(int carId) => await VisibleAsync(carId) is { } item
            ? PublicCar.Detail(item, _policy.LateFeePerHour, _policy.DeliveryFeePerKm, _policy.DeliveryMaxKm) : null;

        public async Task<object> SimilarAsync(int carId) => await VisibleAsync(carId) is { } item
            ? (await _search.SimilarAsync(item.Car, 4)).Select(c => PublicCar.Card(c)).ToList() : new List<object>();

        // Lịch trống công khai để khách thấy ngày nào đã kín trước khi chọn.
        public async Task<object> CalendarAsync(int carId, DateTime? from, int days)
        {
            if (await VisibleAsync(carId) == null)
                throw new BusinessRuleException("Không tìm thấy xe");
            var start = (from ?? RentalClock.VietnamNow).Date;
            if (start < RentalClock.VietnamNow.Date)
                start = RentalClock.VietnamNow.Date;
            days = Math.Clamp(days, 1, 180);
            return new
            {
                from = start,
                to = start.AddDays(days),
                busy = await _search.BusyRangesAsync(carId, start, start.AddDays(days)),
                holidays = Enumerable.Range(0, days).Select(i => start.AddDays(i)).Select(d => new { date = d.ToString("yyyy-MM-dd"), name = HolidayCalendar.NameOf(d) }).Where(d => d.name != null)
            };
        }

        public async Task<object> FacetsAsync() => new { cities = await _search.CitiesAsync(), brands = await _search.BrandsAsync() };

        public async Task<object> QuoteAsync(CreateBookingDto dto)
        {
            var item = await VisibleAsync(dto.CarId);
            var car = item?.Car;
            if (car == null || car.Status != "Available" || car.InspectionExpiresOn == null || car.InsuranceExpiresOn == null ||
                car.InspectionExpiresOn < dto.EndDate.Date || car.InsuranceExpiresOn < dto.EndDate.Date || !await _search.IsAvailableAsync(dto.CarId, dto.StartDate, dto.EndDate))
                throw new BusinessRuleException("Xe không còn trống trong khoảng đã chọn");
            var quote = _quotes.Calculate(car, dto.StartDate, dto.EndDate, dto.PickupMethod, dto.DeliveryLatitude, dto.DeliveryLongitude);
            await _promotions.ApplyAsync(quote, car.OwnerUserId!.Value, dto.PromotionCode);
            quote.Fingerprint = QuoteFingerprint.Calculate(quote);
            return PublicQuote.From(quote, GeoArea.Area(car.RentalLocation, car.City));
        }

        public async Task<object> FavoritesAsync(int userId)
        {
            var ids = await _favorites.CarIdsAsync(userId);
            var cars = await _search.ListingsAsync(ids);
            return cars.OrderBy(c => ids.IndexOf(c.Car.Id)).Select(c => PublicCar.Card(c)).ToList();
        }
        public Task<List<int>> FavoriteIdsAsync(int userId) => _favorites.CarIdsAsync(userId);
        public Task SetFavoriteAsync(int userId, int carId, bool saved) => _favorites.SetAsync(userId, carId, saved);
    }
}
