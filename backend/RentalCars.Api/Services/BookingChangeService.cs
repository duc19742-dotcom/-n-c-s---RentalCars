using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class BookingChangeService : IBookingChangeService
    {
        private readonly IRentalRepository _repository;
        private readonly IQuoteService _quotes;
        private readonly ICarSearchRepository _availability;
        public BookingChangeService(IRentalRepository repository, IQuoteService quotes, ICarSearchRepository availability)
        {
            _repository = repository;
            _quotes = quotes;
            _availability = availability;
        }
        private QuoteDto Calculate(Booking b, DateTime newEnd)
        {
            if (b.Status is not ("Confirmed" or "InProgress") || newEnd <= b.EndDate || b.EndDate <= RentalClock.VietnamNow)
                throw new BusinessRuleException("Chỉ gia hạn chuyến còn hiệu lực trước giờ trả; trả sớm được xử lý qua hỗ trợ");
            return _quotes.Calculate(b.Car, b.EndDate, newEnd, "AtLocation", extension: true);
        }
        // Khách xem giá gia hạn trước khi gửi yêu cầu.
        public async Task<object> QuoteAsync(int id, int userId, DateTime newEnd)
        {
            var b = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Customer(b, userId);
            var q = Calculate(b, newEnd);
            return new
            {
                additionalPrice = q.RentalSubtotal,
                newTotal = b.TotalPrice + q.RentalSubtotal,
                days = q.RentalDays,
                hours = q.ExtraHours,
                q.PolicyVersion
            };
        }
        // Lưu yêu cầu và số tiền khách đã đồng ý, chưa tự kéo dài lịch.
        public async Task RequestAsync(int id, int userId, BookingChangeDto dto)
        {
            await _repository.ChangeAsync(id, b =>
            {
                RentalAccess.Customer(b, userId);
                var q = Calculate(b, dto.NewEndDate);
                if (!dto.AcceptAdditionalPrice || dto.ExpectedAdditionalPrice != q.RentalSubtotal)
                    throw new BusinessRuleException("Cần xem và đồng ý báo giá gia hạn mới nhất");
                if (b.ChangeRequests.Any(c => c.Status == "Pending") || b.CancellationRequests.Any(c => c.Status == "Pending"))
                    throw new BusinessRuleException("Đang có yêu cầu thay đổi/hủy chưa xử lý");
                b.ChangeRequests.Add(new BookingChangeRequest { NewEndDate = RentalClock.Local(dto.NewEndDate), AdditionalPrice = q.RentalSubtotal, AdditionalCommission = decimal.Round(q.RentalSubtotal * b.CommissionPercent / 100, 0), Reason = dto.Reason });
                RentalAccess.Event(b, userId, "ExtensionRequested", dto.Reason);
                _repository.NotifyHost(b, $"Khách xin gia hạn {b.Car.Brand} {b.Car.Model} đến {dto.NewEndDate:HH:mm dd/MM}, thêm {q.RentalSubtotal:N0} ₫. Vui lòng trả lời sớm.");
                return Task.FromResult(true);
            });
        }
        // Chủ xe kiểm tra lại lịch rồi chấp nhận/từ chối; lưu phụ lục khi đồng ý.
        public async Task ReviewAsync(int id, int hostId, bool isAdmin, ReviewHostDto dto)
        {
            if (!dto.Approve && string.IsNullOrWhiteSpace(dto.Note))
                throw new BusinessRuleException("Cần ghi lý do từ chối để người gửi biết cách xử lý");
            await _repository.ChangeAsync(id, async b =>
            {
                RentalAccess.Host(b, hostId, isAdmin);
                var request = b.ChangeRequests.FirstOrDefault(c => c.Status == "Pending") ?? throw new BusinessRuleException("Không có yêu cầu gia hạn");
                if (dto.Approve)
                {
                    if (b.Status is not ("Confirmed" or "InProgress") || b.EndDate <= RentalClock.VietnamNow ||
                        b.Car.InspectionExpiresOn < request.NewEndDate.Date || b.Car.InsuranceExpiresOn < request.NewEndDate.Date ||
                        !await _repository.LicenseEligibleAsync(b.UserId, b.Car.Seats ?? 0, request.NewEndDate) ||
                        !await _availability.IsAvailableAsync(b.CarId, b.StartDate, request.NewEndDate, b.Id))
                        throw new BusinessRuleException("Không thể gia hạn do lịch hoặc giấy tờ xe");
                    b.EndDate = request.NewEndDate;
                    b.TotalPrice += request.AdditionalPrice;
                    b.RentalSubtotal += request.AdditionalPrice;
                    b.CommissionAmount += request.AdditionalCommission;
                    await _repository.ScheduleRemindersAsync(b);
                    if (b.Payment != null)
                    {
                        b.Payment.Amount = b.TotalPrice;
                        b.Payment.Status = "PartiallyPaid";
                    }
                }
                request.Status = dto.Approve ? "Approved" : "Rejected";
                request.ReviewNote = dto.Note;
                RentalAccess.Event(b, hostId, "ExtensionReviewed", dto.Note);
                _repository.Notify(b, dto.Approve ? "Gia hạn đã được duyệt, vui lòng thanh toán khoản bổ sung" : "Yêu cầu gia hạn chưa được chấp nhận");
                return true;
            });
        }
    }
}
