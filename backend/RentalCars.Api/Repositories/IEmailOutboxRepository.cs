using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IEmailOutboxRepository
    {
        Task<List<EmailOutbox>> ClaimAsync(); Task FinishAsync(int id, bool sent);
    }
}
