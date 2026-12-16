using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
using RentalCars.Api.Services;
namespace RentalCars.Api.Repositories
{
    public class ReviewRepository : IReviewRepository
    {
        private readonly AppDbContext _context;
        public ReviewRepository(AppDbContext context)
        {
            _context = context;
        }
        public Task<List<CarReview>> ListAsync(int carId) => _context.CarReviews.AsNoTracking().Where(r => r.CarId == carId && r.IsVisible).OrderByDescending(r => r.Id).Take(50).ToListAsync();
        public async Task AddAsync(CarReview review)
        {
            _context.CarReviews.Add(review);
            await _context.SaveChangesAsync();
        }
        public async Task HideAsync(int id, string reason)
        {
            var review = await _context.CarReviews.FindAsync(id) ?? throw new BusinessRuleException("Không tìm thấy đánh giá");
            review.IsVisible = false;
            review.ModerationReason = reason;
            await _context.SaveChangesAsync();
        }
    }
}
