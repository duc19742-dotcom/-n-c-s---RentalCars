using RentalCars.Api.Dtos;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class CarSearchService : ICarSearchService
    {
        private readonly ICarSearchRepository _search;
        private readonly ICarRepository _cars;
        private readonly IQuoteService _quotes;
        private readonly IHostRepository _hosts;
        private readonly IPromotionService _promotions;
        public CarSearchService(ICarSearchRepository search, ICarRepository cars, IQuoteService quotes, IHostRepository hosts, IPromotionService promotions)
        {
            _search = search;
            _cars = cars;
            _quotes = quotes;
            _hosts = hosts;
            _promotions = promotions;
        }
        public async Task<object> SearchAsync(CarSearchDto query)
        {
            if (query.StartDate.HasValue && (query.StartDate < RentalClock.VietnamNow || query.EndDate <= query.StartDate))
                throw new BusinessRuleException("Thời gian tìm kiếm không hợp lệ");
            var result = await _search.SearchAsync(query);
            return new
            {
                items = result.Cars,
                result.Total,
                query.Page,
                query.PageSize
            };
        }
        public async Task<QuoteDto> QuoteAsync(CreateBookingDto dto)
        {
            var car = await _cars.GetByIdAsync(dto.CarId);
            if (car == null || car.Status != "Available" || car.ListingStatus != "Approved" || car.OwnerUserId == null ||
                (await _hosts.GetAsync(car.OwnerUserId.Value))?.Status != "Approved" || car.InspectionExpiresOn == null || car.InsuranceExpiresOn == null ||
                car.InspectionExpiresOn < dto.EndDate.Date || car.InsuranceExpiresOn < dto.EndDate.Date || !await _search.IsAvailableAsync(dto.CarId, dto.StartDate, dto.EndDate))
                throw new BusinessRuleException("Xe không còn trống trong khoảng đã chọn");
            var quote = _quotes.Calculate(car, dto.StartDate, dto.EndDate, dto.PickupMethod);
            await _promotions.ApplyAsync(quote, car.OwnerUserId!.Value, dto.PromotionCode);
            quote.Fingerprint = QuoteFingerprint.Calculate(quote);
            return quote;
        }
    }
}
