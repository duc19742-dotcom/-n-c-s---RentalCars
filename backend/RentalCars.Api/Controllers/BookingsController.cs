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
                return Unauthorized(new { message = "User not found in token"});
            }
            var userId = int.Parse(userIdClaim.Value);
            var user = await _userRepository.GetByIdAsync(userId);

                if (user == null)
                {
                    return Unauthorized(new { message = "Khong tim thay nguoi dung" });
                }

                if (!user.IsDriverLicenseVerified || user.DriverLicenseStatus != "Approved")
                {
                    return BadRequest(new
                    {
                        message = "Bạn cần xác minh giấy phép lái xe trước khi đặt xe"
                    });
                }

            var startDate = createBookingDto.StartDate.Date;
            var endDate = createBookingDto.EndDate.Date;
            var today = DateTime.Today;

            if (startDate < today)
            {
                return BadRequest(new { message = "Ngày bắt đầu phải lớn hơn ngày hiện tại"});
            }

            if (endDate <= startDate)
            {
                return BadRequest(new { message = "Ngày trả xe phải sau ngày nhận xe "});
            }

            var totalDay = (endDate - startDate).Days;

            var pickupMethod = createBookingDto.PickupMethod == "Delivery"
                ? "Delivery"
                : "AtLocation";

            if (pickupMethod == "Delivery" && string.IsNullOrWhiteSpace(createBookingDto.DeliveryAddress))
            {
                return BadRequest(new { message = "Vui lòng nhập địa chỉ giao xe." });
            }

            var deliveryFee = pickupMethod == "Delivery" ? 100000m : 0m;

            var car = await _carService.GetCarByIdAsync(createBookingDto.CarId);

            if (car == null)
            {
                return NotFound(new { message = "Không tìm thấy xe"});
            }


            var hasOverlap = await _bookingService.HasOverlappingBookingAsync(
                createBookingDto.CarId,
                startDate,
                endDate
            );
            if (hasOverlap)
            {
                return BadRequest(new { message = "Xe không khả dụng trong khoản thời gian này"});
            }

            var totalPrice = totalDay * car.PricePerDay + deliveryFee;

            var booking = new Booking
            {
                UserId = userId,
                CarId = createBookingDto.CarId,
                StartDate = createBookingDto.StartDate,
                EndDate = createBookingDto.EndDate,
                TotalPrice = totalPrice,
                PickupMethod = pickupMethod,
                DeliveryAddress = pickupMethod == "Delivery" ? createBookingDto.DeliveryAddress : null,
                DeliveryFee = deliveryFee,
                Status = "Pending"
            };
            var createdBooking = await _bookingService.AddBookingAsync(booking);

            return Ok(createdBooking);
        }

        //My booking
        [HttpGet("my")]
        public async Task<IActionResult> GetMyBookings()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new { message = " Không tìm thấy người dùng"});
            }
            
            var userId = int.Parse(userIdClaim.Value);
            var bookings = await _bookingService.GetBookingsByUserIdAsync(userId);
            return Ok(bookings); 
        }

        //Admin booking
        [Authorize(Roles = "Admin")]
        [HttpGet]
        public async Task<IActionResult> GetAllBookings()
        {
            var bookings = await _bookingService.GetAllBookingsAsync(); 
            return Ok(bookings); 
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateBookingStatus(int id, UpdateBookingStatusDto updateBookingStatusDto)
        {
            var result = await _bookingService.UpdateStatusAsync(id, updateBookingStatusDto.Status);

            if (result == null) 
            {
                return NotFound(new { message = "Khong tim thay booking"});
            }
            return Ok(result); 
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
                return Unauthorized(new { message = "Không tìm thấy người dùng"});
            }
            var userId = int.Parse(userIdClaim.Value);
            var cancelledBooking = await _bookingService.CancelByUserAsync(id, userId);
            if (cancelledBooking == null)
            {
                return NotFound(new { message = "Không tìm thấy booking"});
            }
            return Ok(new
            {
                message = "Hủy booking thành công",
                booking = cancelledBooking
            });
            }
    }
}
