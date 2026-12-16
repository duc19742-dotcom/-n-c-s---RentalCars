using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
using RentalCars.Api.Services;
namespace RentalCars.Api.Repositories
{
    public class HostCalendarRepository : IHostCalendarRepository
    {
        private readonly AppDbContext _context;
        private readonly ICarSearchRepository _availability;
        public HostCalendarRepository(AppDbContext context, ICarSearchRepository availability)
        {
            _context = context;
            _availability = availability;
        }
        public Task<List<CarAvailabilityBlock>> ListAsync(int carId) => _context.CarAvailabilityBlocks.Where(b => b.CarId == carId).OrderBy(b => b.StartDate).Take(200).ToListAsync();
        public async Task AddAsync(CarAvailabilityBlock block, int ownerId, bool isAdmin)
        {
            // Dùng cùng khóa xe với bước đặt booking, tránh chặn lịch đồng thời với khách đang đặt.
            await using var transaction = await _context.Database.BeginTransactionAsync();
            var car = await _context.Cars.FromSqlInterpolated($"SELECT * FROM Cars WITH (UPDLOCK, HOLDLOCK) WHERE Id = {block.CarId}").AsNoTracking().SingleOrDefaultAsync();
            if (car == null || !isAdmin && car.OwnerUserId != ownerId)
                throw new BusinessRuleException("Xe không thuộc quyền quản lý");
            if (!await _availability.IsAvailableAsync(car.Id, block.StartDate, block.EndDate))
                throw new BusinessRuleException("Khoảng chặn lịch trùng đơn thuê hoặc lịch khác");
            _context.CarAvailabilityBlocks.Add(block);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
        }
        public async Task RemoveAsync(int id, int ownerId, bool isAdmin)
        {
            var block = await _context.CarAvailabilityBlocks.FindAsync(id) ?? throw new BusinessRuleException("Không tìm thấy lịch");
            var car = await _context.Cars.FindAsync(block.CarId);
            if (car == null || !isAdmin && car.OwnerUserId != ownerId)
                throw new BusinessRuleException("Xe không thuộc quyền quản lý");
            _context.CarAvailabilityBlocks.Remove(block);
            await _context.SaveChangesAsync();
        }
    }
}
