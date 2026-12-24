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
        private readonly RentalCars.Api.Services.INotifier _notifier;

        public BookingRepository(AppDbContext context, RentalCars.Api.Services.IQuoteService quotes, ICarSearchRepository search, Microsoft.Extensions.Options.IOptions<RentalCars.Api.Options.RentalPolicyOptions> policy, RentalCars.Api.Services.IPromotionService promotions, RentalCars.Api.Services.INotifier notifier)
        {
            _context = context;
            _notifier = notifier;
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
            var quote = _quotes.Calculate(car, booking.StartDate, booking.EndDate, booking.PickupMethod, booking.DeliveryLatitude, booking.DeliveryLongitude);
            await _promotions.ApplyAsync(quote, car.OwnerUserId.Value, booking.PromotionCode, reserve: true);
            quote.Fingerprint = RentalCars.Api.Services.QuoteFingerprint.Calculate(quote);
            if (booking.AcceptedQuoteFingerprint != quote.Fingerprint || booking.ExpectedTotal != quote.TotalPrice || booking.AcceptedPolicyVersion != quote.PolicyVersion)
                throw new RentalCars.Api.Services.BusinessRuleException("Báo giá hoặc chính sách đã thay đổi. Vui lòng xem báo giá mới và xác nhận lại.");
            booking.TotalPrice = quote.TotalPrice;
            booking.RentalSubtotal = quote.RentalSubtotal;
            booking.DeliveryFee = quote.DeliveryFee;
            booking.DeliveryKm = quote.DeliveryKm ?? 0;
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
            var customerMessage = car.InstantBook
                ? $"Đã giữ {car.Brand} {car.Model} cho bạn. Thanh toán trước {booking.HoldExpiresAt.Value.AddHours(7):HH:mm dd/MM} để xác nhận chuyến."
                : $"Đã gửi yêu cầu thuê {car.Brand} {car.Model}. Chủ xe sẽ trả lời trước {booking.HoldExpiresAt.Value.AddHours(7):HH:mm dd/MM}, bạn chưa phải thanh toán.";
            _context.Bookings.Add(booking);
            await _context.SaveChangesAsync();
            // Mã đơn chỉ có sau khi lưu: gắn vào thông báo để bấm là mở đúng đơn.
            _notifier.ToUser(car.OwnerUserId.Value, hostMessage, booking.Id);
            _notifier.ToUser(booking.UserId, customerMessage, booking.Id);
            if (licensePending)
                _notifier.ToStaff($"{user.FullName} đã đặt xe nhưng GPLX còn chờ duyệt. Cần duyệt trước {booking.StartDate:HH:mm dd/MM}.", booking.Id, "./admin-driver-license.html");
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return booking;
        }
    }
}
