using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface ISupportRepository
    {
        Task<List<SupportTicketViewDto>> ListAsync(int userId, bool isStaff);
        Task<SupportTicket?> GetAsync(int id);
        Task SaveAsync(SupportTicket ticket);
    }
}
