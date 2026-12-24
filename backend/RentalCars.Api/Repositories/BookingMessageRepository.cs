using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public class BookingMessageRepository : IBookingMessageRepository
    {
        public const string NoticeLinkSuffix = "#tin-nhan";
        private readonly AppDbContext _context;
        public BookingMessageRepository(AppDbContext context)
        {
            _context = context;
        }
        // Lấy 200 tin gần nhất; trang chuyến chỉ hỏi thêm tin mới hơn tin cuối đang có.
        public async Task<List<BookingMessage>> ListAsync(int bookingId, int afterId)
        {
            var items = await _context.BookingMessages.AsNoTracking().Where(m => m.BookingId == bookingId && m.Id > afterId).OrderByDescending(m => m.Id).Take(200).ToListAsync();
            items.Reverse();
            return items;
        }
        public async Task AddAsync(BookingMessage message)
        {
            _context.BookingMessages.Add(message);
            await _context.SaveChangesAsync();
        }
        public async Task MarkReadAsync(int bookingId, int readerId)
        {
            var waiting = await _context.BookingMessages.Where(m => m.BookingId == bookingId && m.SenderUserId != readerId && m.ReadAt == null).ToListAsync();
            if (waiting.Count == 0)
                return;
            foreach (var message in waiting)
                message.ReadAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }
        public async Task<Dictionary<int, int>> UnreadAsync(int userId, IReadOnlyCollection<int> bookingIds) => (await _context.BookingMessages
            .Where(m => bookingIds.Contains(m.BookingId) && m.SenderUserId != userId && m.ReadAt == null)
            .GroupBy(m => m.BookingId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync()).ToDictionary(g => g.Key, g => g.Count);
        public Task<bool> HasUnreadNoticeAsync(int userId, int bookingId) => _context.UserNotifications
            .AnyAsync(n => n.UserId == userId && n.BookingId == bookingId && !n.IsRead && n.Link.EndsWith(NoticeLinkSuffix));
    }
}
