using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
using RentalCars.Api.Services;
namespace RentalCars.Api.Repositories
{
    public class FavoriteRepository : IFavoriteRepository
    {
        private const int Limit = 100;
        private readonly AppDbContext _context;
        public FavoriteRepository(AppDbContext context)
        {
            _context = context;
        }
        public Task<List<int>> CarIdsAsync(int userId) => _context.CarFavorites.Where(f => f.UserId == userId).OrderByDescending(f => f.Id).Select(f => f.CarId).ToListAsync();
        public async Task SetAsync(int userId, int carId, bool saved)
        {
            var existing = await _context.CarFavorites.FirstOrDefaultAsync(f => f.UserId == userId && f.CarId == carId);
            if (saved && existing == null)
            {
                if (!await _context.Cars.AnyAsync(c => c.Id == carId && c.ListingStatus == "Approved"))
                    throw new BusinessRuleException("Không tìm thấy xe");
                if (await _context.CarFavorites.CountAsync(f => f.UserId == userId) >= Limit)
                    throw new BusinessRuleException($"Bạn đã lưu tối đa {Limit} xe, hãy bỏ bớt xe không còn quan tâm");
                _context.CarFavorites.Add(new CarFavorite { UserId = userId, CarId = carId });
            }
            else if (!saved && existing != null)
                _context.CarFavorites.Remove(existing);
            await _context.SaveChangesAsync();
        }
    }
}
