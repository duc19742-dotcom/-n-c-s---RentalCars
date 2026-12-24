using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public class SupportRepository : ISupportRepository
    {
        private readonly AppDbContext _context;
        public SupportRepository(AppDbContext context)
        {
            _context = context;
        }
        // Yêu cầu chưa trả lời lên trước, rồi đến mới nhất.
        public Task<List<SupportTicketViewDto>> ListAsync(int userId, bool isStaff) => _context.SupportTickets.Where(t => isStaff || t.UserId == userId)
            .OrderBy(t => t.Status == "Open" && t.StaffReply == "" ? 0 : t.Status == "Open" ? 1 : 2).ThenByDescending(t => t.Id).Take(100)
            .Select(t => new SupportTicketViewDto
            {
                Id = t.Id,
                UserId = t.UserId,
                BookingId = t.BookingId,
                Subject = t.Subject,
                Message = t.Message,
                Category = t.Category,
                Status = t.Status,
                StaffReply = t.StaffReply,
                CreatedAt = t.CreatedAt,
                RepliedAt = t.RepliedAt,
                SenderName = _context.Users.Where(u => u.Id == t.UserId).Select(u => u.FullName).FirstOrDefault() ?? "",
                SenderPhone = _context.Users.Where(u => u.Id == t.UserId).Select(u => u.PhoneNumber).FirstOrDefault() ?? ""
            }).ToListAsync();
        public Task<SupportTicket?> GetAsync(int id) => _context.SupportTickets.FirstOrDefaultAsync(t => t.Id == id);
        public async Task SaveAsync(SupportTicket ticket)
        {
            if (ticket.Id == 0)
                _context.SupportTickets.Add(ticket);
            await _context.SaveChangesAsync();
        }
    }
}
