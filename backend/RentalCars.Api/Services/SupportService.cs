using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class SupportService : ISupportService
    {
        private readonly ISupportRepository _repository;
        private readonly IRentalRepository _rentals;
        private readonly INotifier _notifier;
        public SupportService(ISupportRepository repository, IRentalRepository rentals, INotifier notifier)
        {
            _notifier = notifier;
            _repository = repository;
            _rentals = rentals;
        }
        public async Task<object> ListAsync(int userId, bool isStaff) => await _repository.ListAsync(userId, isStaff);
        // Khách/chủ xe gửi ticket; tranh chấp gắn booking để chặn quyết toán khi chưa giải quyết.
        public async Task CreateAsync(int userId, SupportTicketDto dto)
        {
            var ticket = new SupportTicket { UserId = userId, BookingId = dto.BookingId, Subject = dto.Subject, Message = dto.Message, Category = dto.Category };
            if (dto.BookingId.HasValue)
            {
                await _rentals.ChangeAsync(dto.BookingId.Value, async booking =>
                {
                    RentalAccess.Read(booking, userId, false);
                    NotifyStaff(ticket);
                    // Tranh chấp chặn quyết toán nên bên còn lại cũng cần biết để phản hồi.
                    var other = userId == booking.UserId ? booking.HostUserId : booking.UserId;
                    if (dto.Category == "Dispute" && other != null)
                        _notifier.ToUser(other.Value, $"Chuyến #{booking.Id} đang có tranh chấp: {dto.Subject}. Nhân viên sẽ liên hệ hai bên.", booking.Id);
                    await _repository.SaveAsync(ticket);
                    RentalAccess.Event(booking, userId, "SupportRequested", dto.Category == "Dispute" ? $"Báo tranh chấp: {dto.Subject}" : $"Gửi yêu cầu hỗ trợ: {dto.Subject}");
                    return true;
                });
            }
            else
            {
                NotifyStaff(ticket);
                await _repository.SaveAsync(ticket);
            }
        }
        private void NotifyStaff(SupportTicket ticket) => _notifier.ToStaff($"Yêu cầu hỗ trợ mới: {ticket.Subject}", ticket.BookingId, "./support.html");
        // Nhân viên trả lời/đóng ticket, không tự sửa số tiền giao dịch.
        public async Task ReplyAsync(int id, SupportReplyDto dto)
        {
            var ticket = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy yêu cầu");
            ticket.StaffReply = dto.Reply;
            ticket.Status = dto.Status;
            ticket.RepliedAt = DateTime.UtcNow;
            _notifier.ToUser(ticket.UserId, $"Nhân viên đã trả lời yêu cầu \"{ticket.Subject}\": {(dto.Reply.Length > 160 ? dto.Reply[..160] + "…" : dto.Reply)}", ticket.BookingId, "./support.html");
            await _repository.SaveAsync(ticket);
        }
    }
}
