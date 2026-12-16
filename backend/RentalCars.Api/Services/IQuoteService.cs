using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Services
{
    public interface IQuoteService
    {
        QuoteDto Calculate(Car car, DateTime start, DateTime end, string pickupMethod);
    }
}
