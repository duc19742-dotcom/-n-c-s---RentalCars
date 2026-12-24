using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IBookingMessageRepository
    {
        Task<List<BookingMessage>> ListAsync(int bookingId, int afterId);
        Task AddAsync(BookingMessage message);
        // Đánh dấu các tin của người khác là đã đọc.
        Task MarkReadAsync(int bookingId, int readerId);
        // Số tin chưa đọc theo chuyến, chỉ gồm chuyến có tin mới.
        Task<Dictionary<int, int>> UnreadAsync(int userId, IReadOnlyCollection<int> bookingIds);
        // Người nhận còn thông báo tin nhắn chưa đọc của chuyến này thì không báo thêm.
        Task<bool> HasUnreadNoticeAsync(int userId, int bookingId);
    }
}
