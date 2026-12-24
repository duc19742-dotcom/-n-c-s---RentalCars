using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Services;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class BookingsController : ControllerBase
    {
        private readonly IBookingService _bookingService;
        private readonly IUserRepository _userRepository;

        public BookingsController(
            IBookingService bookingService,
            IUserRepository userRepository)
        {
            _bookingService = bookingService;
            _userRepository = userRepository;
        }

        [HttpPost]
        public async Task<IActionResult> CreateBooking(CreateBookingDto createBookingDto)
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Phiên đăng nhập không hợp lệ"
                });
            }
            var userId = int.Parse(userIdClaim.Value);
            var user = await _userRepository.GetByIdAsync(userId);

            if (user == null)
            {
                return Unauthorized(new
                {
                    message = "Không tìm thấy tài khoản, vui lòng đăng nhập lại"
                });
            }

            // GPLX đang chờ duyệt vẫn được đặt; repository kiểm tra chi tiết và yêu cầu duyệt xong trước khi giao xe.
            if (user.DriverLicenseStatus != "Pending" && (!user.IsDriverLicenseVerified || user.DriverLicenseStatus != "Approved"))
            {
                return BadRequest(new
                {
                    message = "Bạn cần gửi ảnh giấy phép lái xe trước khi đặt xe"
                });
            }

            if (!createBookingDto.AcceptedTerms)
                return BadRequest(new
                {
                    message = "Cần đồng ý điều khoản thuê xe và xử lý dữ liệu"
                });
            if (createBookingDto.PickupMethod == "Delivery" && string.IsNullOrWhiteSpace(createBookingDto.DeliveryAddress))
                return BadRequest(new
                {
                    message = "Cần nhập địa chỉ giao xe"
                });
            var booking = new Booking
            {
                UserId = userId,
                CarId = createBookingDto.CarId,
                StartDate = RentalClock.Local(createBookingDto.StartDate),
                EndDate = RentalClock.Local(createBookingDto.EndDate),
                PickupMethod = createBookingDto.PickupMethod,
                DeliveryAddress = createBookingDto.PickupMethod == "Delivery" ? createBookingDto.DeliveryAddress : null,
                DeliveryLatitude = createBookingDto.PickupMethod == "Delivery" ? createBookingDto.DeliveryLatitude : null,
                DeliveryLongitude = createBookingDto.PickupMethod == "Delivery" ? createBookingDto.DeliveryLongitude : null,
                AcceptedQuoteFingerprint = createBookingDto.QuoteFingerprint,
                PromotionCode = createBookingDto.PromotionCode,
                ExpectedTotal = createBookingDto.ExpectedTotal,
                AcceptedPolicyVersion = createBookingDto.PolicyVersion,
                PaymentPlan = createBookingDto.PaymentPlan,
                RefundBankName = createBookingDto.RefundBankName.Trim(),
                RefundBankAccount = createBookingDto.RefundBankAccount.Trim(),
                RefundAccountHolder = createBookingDto.RefundAccountHolder.Trim(),
                Status = "Pending"
            };
            if (!string.IsNullOrEmpty(booking.RefundBankAccount) && (string.IsNullOrEmpty(booking.RefundBankName) || string.IsNullOrEmpty(booking.RefundAccountHolder)))
                return BadRequest(new
                {
                    message = "Tài khoản nhận hoàn cần đủ ngân hàng, số tài khoản và chủ tài khoản"
                });
            var createdBooking = await _bookingService.AddBookingAsync(booking);

            // Trang chuyến tải chi tiết riêng, ở đây chỉ cần mã đơn và trạng thái.
            return Ok(new { createdBooking.Id, createdBooking.Status, createdBooking.TotalPrice, createdBooking.HoldExpiresAt });
        }
    }
}
