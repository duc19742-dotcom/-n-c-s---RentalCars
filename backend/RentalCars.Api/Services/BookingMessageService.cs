using System.Text.RegularExpressions;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    // Khách và chủ xe trao đổi trong từng chuyến. Trước khi đơn được xác nhận, số điện thoại và email trong tin bị che.
    public class BookingMessageService : IBookingMessageService
    {
        private readonly IBookingMessageRepository _messages;
        private readonly IRentalRepository _rentals;
        private readonly INotifier _notifier;
        public BookingMessageService(IBookingMessageRepository messages, IRentalRepository rentals, INotifier notifier)
        {
            _messages = messages;
            _rentals = rentals;
            _notifier = notifier;
        }

        private static readonly Regex Phone = new(@"(?<!\d)(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?!\d)", RegexOptions.Compiled);
        private static readonly Regex Email = new(@"[\w.+\-]+@[\w\-]+(\.[\w\-]+)+", RegexOptions.Compiled);
        public static string HideContacts(string text) => Email.Replace(Phone.Replace(text, "[ẩn số điện thoại]"), "[ẩn email]");
        public static bool CanSend(string status) => status is not ("Cancelled" or "Expired");

        private static string Sender(Booking b, int senderId) => senderId == b.UserId ? "customer" : senderId == b.HostUserId ? "host" : "staff";
        private static object Map(Booking b, BookingMessage m, int readerId) => new
        {
            m.Id,
            m.Body,
            m.CreatedAt,
            mine = m.SenderUserId == readerId,
            from = Sender(b, m.SenderUserId),
            read = m.ReadAt != null
        };

        public async Task<object> ListAsync(int bookingId, int userId, bool isStaff, int afterId)
        {
            var b = await _rentals.GetAsync(bookingId) ?? throw new BusinessRuleException("Không tìm thấy chuyến");
            RentalAccess.Read(b, userId, isStaff);
            var items = await _messages.ListAsync(bookingId, afterId);
            // Nhân viên xem để hỗ trợ thì không làm mất dấu "chưa đọc" của khách hoặc chủ xe.
            if (b.UserId == userId || b.HostUserId == userId)
                await _messages.MarkReadAsync(bookingId, userId);
            return new { canSend = CanSend(b.Status), contactVisible = RentalAccess.ContactVisible(b.Status), items = items.Select(m => Map(b, m, userId)) };
        }

        public async Task<object> SendAsync(int bookingId, int userId, bool isStaff, string body)
        {
            var b = await _rentals.GetAsync(bookingId) ?? throw new BusinessRuleException("Không tìm thấy chuyến");
            RentalAccess.Read(b, userId, isStaff);
            if (!CanSend(b.Status))
                throw new BusinessRuleException("Chuyến đã hủy hoặc hết hạn nên không nhắn tin được nữa");
            var text = (body ?? "").Trim();
            if (text.Length == 0)
                throw new BusinessRuleException("Hãy nhập nội dung tin nhắn");
            if (!RentalAccess.ContactVisible(b.Status))
                text = HideContacts(text);
            var message = new BookingMessage { BookingId = bookingId, SenderUserId = userId, Body = text };
            var from = Sender(b, userId);
            var name = from switch { "customer" => "Khách thuê", "host" => "Chủ xe", _ => "Nhân viên sàn" };
            foreach (var recipient in new[] { b.UserId, b.HostUserId ?? 0 }.Where(id => id > 0 && id != userId).Distinct())
                if (!await _messages.HasUnreadNoticeAsync(recipient, bookingId))
                    _notifier.ToUser(recipient, $"{name} nhắn: {(text.Length > 90 ? text[..90] + "…" : text)}", bookingId, $"./trip.html?id={bookingId}{BookingMessageRepository.NoticeLinkSuffix}");
            await _messages.AddAsync(message);
            return Map(b, message, userId);
        }
    }
}
