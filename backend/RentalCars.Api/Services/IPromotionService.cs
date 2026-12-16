using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IPromotionService
    {
        Task ApplyAsync(QuoteDto quote, int ownerId, string? code, bool reserve = false);
        Task<object> ListAsync(int ownerId);
        Task CreateAsync(int ownerId, PromotionDto dto);
    }
}
