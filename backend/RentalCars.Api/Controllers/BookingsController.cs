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
        private readonly ICarService _carService;
        private readonly IUserRepository _userRepository;

        public BookingsController(
            IBookingService bookingService,
            ICarService carService,
            IUserRepository userRepository)
        {
            _bookingService = bookingService;
            _carService = carService;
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
                    message = "User not found in token"
                });
            }
            var userId = int.Parse(userIdClaim.Value);
            var user = await _userRepository.GetByIdAsync(userId);

            if (user == null)
            {
                return Unauthorized(new
                {
                    message = "Khong tim thay nguoi dung"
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

            return Ok(MapBooking(createdBooking));
        }

        //My booking
        [HttpGet("my")]
        public async Task<IActionResult> GetMyBookings()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = " Không tìm thấy người dùng"
                });
            }

            var userId = int.Parse(userIdClaim.Value);
            var bookings = await _bookingService.GetBookingsByUserIdAsync(userId);
            return Ok(bookings.Select(MapBooking));
        }

        //Admin booking
        [Authorize(Roles = "Admin")]
        [HttpGet]
        public async Task<IActionResult> GetAllBookings()
        {
            var bookings = await _bookingService.GetAllBookingsAsync();
            return Ok(bookings.Select(MapBooking));
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateBookingStatus(int id, UpdateBookingStatusDto updateBookingStatusDto)
        {
            var result = await _bookingService.UpdateStatusAsync(id, updateBookingStatusDto.Status);

            if (result == null)
            {
                return BadRequest(new
                {
                    message = "Không tìm thấy booking hoặc không được chuyển trạng thái này"
                });
            }
            return Ok(MapBooking(result));
        }

        [Authorize(Roles = "Admin,Employee")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteBooking(int id)
        {
            var deleted = await _bookingService.DeleteCancelledBookingAsync(id);

            if (!deleted)
            {
                return BadRequest(new
                {
                    message = "Chỉ có thể xóa booking đã hủy."
                });
            }

            return Ok(new
            {
                message = "Xóa booking thành công."
            });
        }


        [HttpPut("{id}/cancel")]
        public async Task<IActionResult> CancelMyBooking(int id)
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Không tìm thấy người dùng"
                });
            }
            var userId = int.Parse(userIdClaim.Value);
            var cancelledBooking = await _bookingService.CancelByUserAsync(id, userId);
            if (cancelledBooking == null)
            {
                return BadRequest(new
                {
                    message = "Chỉ được hủy đơn chưa thanh toán, chưa chuyển khoản và chưa nhận xe"
                });
            }
            return Ok(new
            {
                message = "Hủy booking thành công",
                booking = MapBooking(cancelledBooking)
            });
        }
        private static object MapBooking(Booking booking)
        {
            return new
            {
                isMarketplaceBooking = !string.IsNullOrEmpty(booking.QuoteSnapshot),
                booking.Id,
                booking.UserId,
                booking.CarId,
                booking.StartDate,
                booking.EndDate,
                canCancel = (booking.Status == "Pending" || booking.Status == "Confirmed") &&
                    (booking.Payment == null || booking.Payment.Status == "PendingTransfer" || booking.Payment.Status == "Rejected"),
                booking.TotalPrice,
                booking.Status,
                booking.PickupMethod,
                booking.DeliveryAddress,
                booking.DeliveryFee,
                car = booking.Car == null ? null : new
                {
                    booking.Car.Id,
                    booking.Car.Brand,
                    booking.Car.Model,
                    booking.Car.ImageUrl
                },
                user = booking.User == null ? null : new
                {
                    booking.User.Id,
                    booking.User.FullName,
                    booking.User.PhoneNumber,
                    booking.User.Email
                }
            };
        }
    }
}
