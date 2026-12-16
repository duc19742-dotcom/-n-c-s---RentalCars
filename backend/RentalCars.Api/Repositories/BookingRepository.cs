using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Models;
using RentalCars.Api.Data;

namespace RentalCars.Api.Repositories
{
    public class BookingRepository : IBookingRepository
    {
        private readonly AppDbContext _context;
        private readonly RentalCars.Api.Services.IQuoteService _quotes;
        private readonly ICarSearchRepository _search;
        private readonly RentalCars.Api.Services.IPromotionService _promotions;
        private readonly RentalCars.Api.Options.RentalPolicyOptions _policy;

        public BookingRepository(AppDbContext context, RentalCars.Api.Services.IQuoteService quotes, ICarSearchRepository search, Microsoft.Extensions.Options.IOptions<RentalCars.Api.Options.RentalPolicyOptions> policy, RentalCars.Api.Services.IPromotionService promotions)
        {
            _context = context;
            _quotes = quotes;
            _search = search;
            _policy = policy.Value;
            _promotions = promotions;
        }

        public async Task<Booking> AddAsync(Booking booking)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();
            var car = await _context.Cars.FromSqlInterpolated(
                $"SELECT * FROM Cars WITH (UPDLOCK, HOLDLOCK) WHERE Id = {booking.CarId}")
                .AsNoTracking().SingleOrDefaultAsync();
            if (!_policy.AcceptBookings)
                throw new RentalCars.Api.Services.BusinessRuleException("Sàn chưa mở nhận booking");
            if (car == null || car.Status != "Available" || car.ListingStatus != "Approved" || car.OwnerUserId == null || car.OwnerUserId == booking.UserId ||
                !await _context.HostProfiles.AnyAsync(h => h.UserId == car.OwnerUserId && h.Status == "Approved") ||
                car.InspectionExpiresOn < booking.EndDate.Date || car.InsuranceExpiresOn < booking.EndDate.Date ||
                car.InspectionExpiresOn == null || car.InsuranceExpiresOn == null ||
                !await _search.IsAvailableAsync(car.Id, booking.StartDate, booking.EndDate))
                throw new RentalCars.Api.Services.BusinessRuleException("Xe không còn đủ điều kiện hoặc không trống trong lịch đã chọn");
            var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == booking.UserId);
            // GPLX đang chờ duyệt vẫn được đặt; bắt buộc đã duyệt trước lúc nhận xe (kiểm tra lại khi lập biên bản giao xe).
            var licensePending = user?.DriverLicenseStatus == "Pending" && await _context.DriverLicenseVerifications.AnyAsync(v => v.UserId == booking.UserId && v.Status == "Pending");
            if (user == null || (!licensePending && (!user.IsDriverLicenseVerified || user.DriverLicenseStatus != "Approved")))
                throw new RentalCars.Api.Services.BusinessRuleException("Bạn cần gửi ảnh GPLX trước khi đặt xe (sàn duyệt trước giờ nhận xe)");
            if (car.Seats == null || (!licensePending && !await _context.DriverLicenseVerifications.AnyAsync(v => v.UserId == booking.UserId && v.Status == "Approved" && v.ExpiresOn >= booking.EndDate.Date && v.ApprovedMaxSeats >= car.Seats)))
                throw new RentalCars.Api.Services.BusinessRuleException("GPLX chưa đủ điều kiện hoặc hết hạn trước ngày kết thúc thuê; vui lòng cập nhật hồ sơ");
            var quote = _quotes.Calculate(car, booking.StartDate, booking.EndDate, booking.PickupMethod);
            await _promotions.ApplyAsync(quote, car.OwnerUserId.Value, booking.PromotionCode, reserve: true);
            quote.Fingerprint = RentalCars.Api.Services.QuoteFingerprint.Calculate(quote);
            if (booking.AcceptedQuoteFingerprint != quote.Fingerprint || booking.ExpectedTotal != quote.TotalPrice || booking.AcceptedPolicyVersion != quote.PolicyVersion)
                throw new RentalCars.Api.Services.BusinessRuleException("Báo giá hoặc chính sách đã thay đổi. Vui lòng xem báo giá mới và xác nhận lại.");
            booking.TotalPrice = quote.TotalPrice;
            booking.RentalSubtotal = quote.RentalSubtotal;
            booking.DeliveryFee = quote.DeliveryFee;
            booking.DepositRequired = quote.DepositRequired;
            booking.SecurityDepositRequired = quote.SecurityDepositRequired;
            booking.HostUserId = car.OwnerUserId;
            booking.CommissionPercent = quote.CommissionPercent;
            booking.CommissionAmount = quote.CommissionAmount;
            booking.QuoteSnapshot = System.Text.Json.JsonSerializer.Serialize(quote);
            booking.DepositMethod = quote.DepositMethod;
            booking.InstantBooked = car.InstantBook;
            if (car.InstantBook)
            {
                // Đặt nhanh: không chờ chủ xe, khách thanh toán ngay trong thời gian giữ chỗ.
                booking.Status = "AwaitingDeposit";
                booking.HoldExpiresAt = DateTime.UtcNow.AddMinutes(_policy.HoldMinutes);
            }
            else
            {
                // Chủ xe có tối đa HostResponseHours giờ, nhưng phải trả lời trước giờ nhận xe 2 tiếng (ít nhất 30 phút).
                var startUtc = DateTime.SpecifyKind(booking.StartDate.AddHours(-7), DateTimeKind.Utc);
                var deadline = DateTime.UtcNow.AddHours(_policy.HostResponseHours);
                if (startUtc.AddHours(-2) < deadline)
                    deadline = startUtc.AddHours(-2);
                if (deadline < DateTime.UtcNow.AddMinutes(30))
                    deadline = DateTime.UtcNow.AddMinutes(30);
                booking.Status = "Pending";
                booking.HoldExpiresAt = deadline;
            }
            // Khách đã đồng ý điều khoản khi đặt nên lập hợp đồng ngay; có hiệu lực khi thanh toán xong.
            booking.Contract = new Contract
            {
                DocumentSnapshot = System.Text.Json.JsonSerializer.Serialize(new
                {
                    customer = user.FullName,
                    hostUserId = car.OwnerUserId,
                    booking.StartDate,
                    booking.EndDate,
                    booking.TotalPrice,
                    booking.QuoteSnapshot
                }),
                ContractNumber = $"HD-{DateTime.UtcNow:yyyyMMddHHmmss}-{booking.UserId}",
                Terms = RentalCars.Api.Services.ContractService.DefaultTerms,
                Status = "Pending"
            };
            booking.Events.Add(new BookingEvent { ActorUserId = booking.UserId, Action = "Created", Description = (car.InstantBook ? "Đặt nhanh. " : "Gửi yêu cầu thuê. ") + "Khách đồng ý điều khoản và hợp đồng " + quote.PolicyVersion });
            if (licensePending)
                booking.Events.Add(new BookingEvent { ActorUserId = booking.UserId, Action = "LicensePending", Description = "GPLX đang chờ sàn duyệt; cần duyệt xong trước giờ nhận xe" });
            var hostMessage = car.InstantBook
                ? $"Xe {car.Brand} {car.Model} vừa được đặt nhanh. Khách đang thanh toán, bạn không cần duyệt."
                : $"Có yêu cầu thuê xe {car.Brand} {car.Model}. Vui lòng trả lời trước {booking.HoldExpiresAt.Value.AddHours(7):HH:mm dd/MM}.";
            var hostNotification = new UserNotification { UserId = car.OwnerUserId.Value, Message = hostMessage };
            _context.UserNotifications.Add(hostNotification);
            var hostEmail = await _context.Users.Where(u => u.Id == car.OwnerUserId).Select(u => u.Email).FirstAsync();
            _context.EmailOutboxes.Add(new EmailOutbox { Recipient = hostEmail, Subject = car.InstantBook ? "Rental Cars - xe của bạn vừa được đặt" : "Rental Cars - có yêu cầu thuê xe", Body = hostMessage + " Đăng nhập mục Đơn thuê xe để xem chi tiết." });
            _context.Bookings.Add(booking);
            await _context.SaveChangesAsync();
            // Mã đơn chỉ có sau khi lưu: gắn vào thông báo để chủ xe bấm là mở đúng đơn.
            hostNotification.BookingId = booking.Id;
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return booking;
        }

        public async Task<List<Booking>> GetByUserIdAsync(int userId)
        {
            return await _context.Bookings.Include(b => b.Car).Include(b => b.Payment).Where(b => b.UserId == userId).ToListAsync();
        }

        public async Task<List<Booking>> GetAllAsync() // trả toàn bộ booking
        {
            return await _context.Bookings // Truy vấn
                .Include(b => b.Car) // lấy thông tin xe
                .Include(b => b.User) // lấy thông tin user
                .OrderByDescending(b => b.Id)
                .ToListAsync(); // chuyển kq thành dsach
        }

        public async Task<Booking?> UpdateStatusAsync(int id, string status)
        {
            var booking = await _context.Bookings
                .Include(b => b.Car)
                .Include(b => b.Contract)
                .Include(b => b.Payment)
                .Include(b => b.HandoverReport)
                .Include(b => b.ReturnReport)
                .FirstOrDefaultAsync(b => b.Id == id);

            if (booking == null)
            {
                return null;
            }

            if (!string.IsNullOrEmpty(booking.QuoteSnapshot))
                return null;
            if (booking.Status != "Pending" || (status != "Confirmed" && status != "Cancelled"))
                return null;
            if (status == "Cancelled" && booking.Payment != null &&
                booking.Payment.Status != "PendingTransfer" && booking.Payment.Status != "Rejected")
                return null;
            booking.Status = status;

            await _context.SaveChangesAsync();
            return booking;
        }

        public async Task<Booking?> CancelByUserAsync(int bookingId, int userId)
        {
            var booking = await _context.Bookings
                .Include(b => b.Car)
                .Include(b => b.Payment)
                .FirstOrDefaultAsync(b => b.Id == bookingId && b.UserId == userId);

            if (booking == null)
            {
                return null;
            }

            if (!string.IsNullOrEmpty(booking.QuoteSnapshot))
                return null;
            if (booking.Status == "Cancelled")
            {
                return booking;
            }

            if (booking.Status != "Pending" && booking.Status != "Confirmed")
                return null;
            if (booking.Payment != null && booking.Payment.Status != "PendingTransfer" && booking.Payment.Status != "Rejected")
                return null;
            booking.Status = "Cancelled";

            await _context.SaveChangesAsync();
            return booking;
        }

        public async Task<bool> HasOverlappingBookingAsync(int carId, DateTime startDate, DateTime endDate)
        {
            return await _context.Bookings.AnyAsync(b =>
                b.CarId == carId && //check đúng xe đó
                b.Status != "Cancelled" && b.Status != "Completed" && b.Status != "Expired" && //xe nào đã hủy thì không tính
                startDate < b.EndDate &&
                endDate > b.StartDate
                );// Công thức trùng lịch đặt xe
        }

        public async Task<Booking?> GetByIdAsync(int id)
        {
            return await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Car)
                .Include(b => b.Contract)
                .Include(b => b.Payment)
                .Include(b => b.HandoverReport)
                .Include(b => b.ReturnReport)
                .FirstOrDefaultAsync(b => b.Id == id);
        }

        public async Task<bool> DeleteCancelledAsync(int id)
        {
            var booking = await _context.Bookings
                .FirstOrDefaultAsync(b => b.Id == id);

            if (booking == null || !string.IsNullOrEmpty(booking.QuoteSnapshot) || booking.Status != "Cancelled" ||
                await _context.Payments.AnyAsync(p => p.BookingId == id) ||
                await _context.Contracts.AnyAsync(c => c.BookingId == id) ||
                await _context.HandoverReports.AnyAsync(r => r.BookingId == id) ||
                await _context.ReturnReports.AnyAsync(r => r.BookingId == id))
            {
                return false;
            }

            _context.Bookings.Remove(booking);
            await _context.SaveChangesAsync();

            return true;
        }

    }
}
