using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class ReviewService : IReviewService
    {
        private readonly IReviewRepository _repository;
        private readonly IRentalRepository _rentals;
        public ReviewService(IReviewRepository repository, IRentalRepository rentals)
        {
            _repository = repository;
            _rentals = rentals;
        }
        public async Task<object> ListAsync(int carId) => (await _repository.ListAsync(carId)).Select(r => new { r.Id, r.Rating, r.Comment, r.CreatedAt });
        public async Task CreateAsync(int bookingId, int userId, CarReviewDto dto)
        {
            var b = await _rentals.GetAsync(bookingId) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Customer(b, userId);
            if (b.Status != "Completed")
                throw new BusinessRuleException("Chỉ đánh giá sau khi hoàn tất chuyến đi");
            await _repository.AddAsync(new CarReview { BookingId = bookingId, CarId = b.CarId, UserId = userId, Rating = dto.Rating, Comment = dto.Comment });
        }
        public Task HideAsync(int id, string reason)
        {
            if (string.IsNullOrWhiteSpace(reason))
                throw new BusinessRuleException("Cần lý do kiểm duyệt");
            return _repository.HideAsync(id, reason);
        }
    }
}
