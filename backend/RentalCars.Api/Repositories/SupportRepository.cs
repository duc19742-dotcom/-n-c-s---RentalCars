using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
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
        public Task<List<SupportTicket>> ListAsync(int userId, bool isStaff) => _context.SupportTickets.Where(t => isStaff || t.UserId == userId).OrderByDescending(t => t.Id).Take(100).ToListAsync();
        public Task<SupportTicket?> GetAsync(int id) => _context.SupportTickets.FirstOrDefaultAsync(t => t.Id == id);
        public async Task SaveAsync(SupportTicket ticket)
        {
            if (ticket.Id == 0)
                _context.SupportTickets.Add(ticket);
            await _context.SaveChangesAsync();
        }
    }
}
