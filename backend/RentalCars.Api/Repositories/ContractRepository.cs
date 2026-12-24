using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public class ContractRepository : IContractRepository
    {
        private readonly AppDbContext _context;

        public ContractRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<Contract>> GetAllAsync()
        {
            return await _context.Contracts
                .Include(c => c.Booking)
                .ThenInclude(b => b.User)
                .Include(c => c.Booking)
                .ThenInclude(b => b.Car)
                .OrderByDescending(c => c.Id)
                .ToListAsync();
        }

        public async Task<Contract?> GetByIdAsync(int id)
        {
            return await _context.Contracts
                .Include(c => c.Booking)
                .ThenInclude(b => b.User)
                .Include(c => c.Booking)
                .ThenInclude(b => b.Car)
                .FirstOrDefaultAsync(c => c.Id == id);
        }
    }
}
