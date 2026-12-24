using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Services
{
    public interface IQuoteService
    {
        QuoteDto Calculate(Car car, DateTime start, DateTime end, string pickupMethod, double? deliveryLat = null, double? deliveryLng = null, bool extension = false);
    }
}
