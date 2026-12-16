using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface ISupportService
    {
        Task<object> ListAsync(int userId, bool isStaff);
        Task CreateAsync(int userId, SupportTicketDto dto);
        Task ReplyAsync(int id, SupportReplyDto dto);
    }
}
