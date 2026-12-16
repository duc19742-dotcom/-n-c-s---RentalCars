using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface ISupportRepository
    {
        Task<List<SupportTicket>> ListAsync(int userId, bool isStaff);
        Task<SupportTicket?> GetAsync(int id);
        Task SaveAsync(SupportTicket ticket);
    }
}
