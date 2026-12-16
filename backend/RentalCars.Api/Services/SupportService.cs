using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class SupportService : ISupportService
    {
        private readonly ISupportRepository _repository;
        private readonly IRentalRepository _rentals;
        public SupportService(ISupportRepository repository, IRentalRepository rentals)
        {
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
                    await _repository.SaveAsync(ticket);
                    RentalAccess.Event(booking, userId, "SupportRequested", "Có yêu cầu " + dto.Category);
                    return true;
                });
            }
            else
                await _repository.SaveAsync(ticket);
        }
        // Nhân viên trả lời/đóng ticket, không tự sửa số tiền giao dịch.
        public async Task ReplyAsync(int id, SupportReplyDto dto)
        {
            var ticket = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy yêu cầu");
            ticket.StaffReply = dto.Reply;
            ticket.Status = dto.Status;
            ticket.RepliedAt = DateTime.UtcNow;
            await _repository.SaveAsync(ticket);
        }
    }
}
