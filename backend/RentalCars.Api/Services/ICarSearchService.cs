using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface ICarSearchService
    {
        Task<object> SearchAsync(CarSearchDto query); Task<QuoteDto> QuoteAsync(CreateBookingDto dto);
    }
}
