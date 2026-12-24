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
        private IQueryable<ReviewListing> Listing(IQueryable<CarReview> reviews) => reviews.Select(r => new ReviewListing
        {
            Review = r,
            AuthorName = _context.Users.Where(u => u.Id == r.UserId).Select(u => u.FullName).FirstOrDefault() ?? "",
            CarName = _context.Cars.Where(c => c.Id == r.CarId).Select(c => c.Brand + " " + c.Model).FirstOrDefault() ?? "",
            City = _context.Cars.Where(c => c.Id == r.CarId).Select(c => c.City).FirstOrDefault() ?? ""
        });
        public Task<List<ReviewListing>> ListAsync(int carId) => Listing(_context.CarReviews.AsNoTracking().Where(r => r.CarId == carId && r.IsVisible).OrderByDescending(r => r.CreatedAt).Take(50)).ToListAsync();
        public async Task<Dictionary<int, int>> BreakdownAsync(int carId) => (await _context.CarReviews.Where(r => r.CarId == carId && r.IsVisible)
            .GroupBy(r => r.Rating).Select(g => new { g.Key, Count = g.Count() }).ToListAsync()).ToDictionary(g => g.Key, g => g.Count);
        public Task<List<ReviewListing>> HighlightsAsync(int count) => Listing(_context.CarReviews.AsNoTracking()
            .Where(r => r.IsVisible && r.Rating >= 4 && r.Comment.Length >= 40 && _context.Cars.Any(c => c.Id == r.CarId && c.ListingStatus == "Approved"))
            .OrderByDescending(r => r.CreatedAt).Take(count)).ToListAsync();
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
