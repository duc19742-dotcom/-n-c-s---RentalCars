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
        // Tên người viết rút gọn "Lan P.": đủ tin cậy mà không lộ họ tên đầy đủ.
        public static string ShortName(string? fullName)
        {
            var parts = (fullName ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
            return parts.Length switch { 0 => "Khách thuê", 1 => parts[0], _ => $"{parts[^1]} {parts[0][0]}." };
        }
        public async Task<object> ListAsync(int carId)
        {
            var counts = await _repository.BreakdownAsync(carId);
            var total = counts.Values.Sum();
            return new
            {
                count = total,
                average = total == 0 ? (double?)null : Math.Round(counts.Sum(c => c.Key * c.Value) / (double)total, 1),
                breakdown = Enumerable.Range(1, 5).Reverse().Select(star => new { star, count = counts.GetValueOrDefault(star) }),
                items = (await _repository.ListAsync(carId)).Select(r => new { r.Review.Id, r.Review.Rating, r.Review.Comment, r.Review.CreatedAt, author = ShortName(r.AuthorName) })
            };
        }
        // Vài đánh giá mới nhất, điểm cao và có nội dung để giới thiệu ở trang chủ.
        public async Task<object> HighlightsAsync() => (await _repository.HighlightsAsync(9)).Select(r => new
        {
            r.Review.Id,
            r.Review.Rating,
            r.Review.Comment,
            r.Review.CreatedAt,
            r.Review.CarId,
            author = ShortName(r.AuthorName),
            car = r.CarName,
            city = r.City
        });
        public async Task CreateAsync(int bookingId, int userId, CarReviewDto dto)
        {
            var b = await _rentals.GetAsync(bookingId) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Customer(b, userId);
            if (b.Status != "Completed")
                throw new BusinessRuleException("Chỉ đánh giá sau khi hoàn tất chuyến đi");
            _rentals.NotifyHost(b, $"{ShortName(b.User?.FullName)} chấm {dto.Rating} sao cho {b.Car?.Brand} {b.Car?.Model}: {(dto.Comment.Length > 120 ? dto.Comment[..120] + "…" : dto.Comment)}");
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
