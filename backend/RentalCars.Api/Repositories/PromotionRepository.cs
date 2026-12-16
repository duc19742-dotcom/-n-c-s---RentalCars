using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public class PromotionRepository : IPromotionRepository
    {
        private readonly AppDbContext _context;
        public PromotionRepository(AppDbContext context)
        {
            _context = context;
        }
        public Task<Promotion?> GetAsync(string code, bool forUpdate) => forUpdate
            ? _context.Promotions.FromSqlInterpolated($"SELECT * FROM Promotions WITH (UPDLOCK,HOLDLOCK) WHERE Code = {code}").SingleOrDefaultAsync()
            : _context.Promotions.AsNoTracking().FirstOrDefaultAsync(p => p.Code == code);
        public Task<int> UsedAsync(string code) => _context.Bookings.CountAsync(b => b.PromotionCode == code && b.Status != "Cancelled" && b.Status != "Expired");
        public Task<List<Promotion>> ListAsync(int id) => _context.Promotions.Where(p => p.OwnerUserId == id).OrderByDescending(p => p.Id).Take(100).ToListAsync();
        public async Task AddAsync(Promotion p)
        {
            _context.Promotions.Add(p);
            await _context.SaveChangesAsync();
        }
    }
}
