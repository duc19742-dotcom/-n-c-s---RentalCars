using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Services;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class BookingsController : ControllerBase
    {
        private readonly IBookingService _bookingService;
        private readonly ICarService _carService;

        public BookingsController(IBookingService bookingService, ICarService carService)
        {
            _bookingService = bookingService;
            _carService = carService;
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

            // Kiá»ƒm tra ngÃ y báº¯t Ä‘áº§u vÃ  káº¿t thÃºc
            var startDate = createBookingDto.StartDate.Date;
            var endDate = createBookingDto.EndDate.Date;
            var today = DateTime.Today;

            if (startDate < today)
            {
                return BadRequest(new { message = "NgÃ y báº¯t Ä‘áº§u pháº£i lá»›n hÆ¡n ngÃ y hiá»‡n táº¡i"});
            }

            if (endDate < startDate)
            {
                return BadRequest(new { message = "NgÃ y káº¿t thÃºc pháº£i lá»›n hÆ¡n ngÃ y báº¯t Ä‘áº§u "});
            }

            var totalDay = (endDate - startDate).Days;

            if (totalDay > 30)
            {
                return BadRequest(new { message = "KhÃ´ng Ä‘Æ°á»£c Ä‘áº·t quÃ¡ 30 ngÃ y"});
            }

            var car = await _carService.GetCarByIdAsync(createBookingDto.CarId);

            if (car == null)
            {
                return NotFound(new { message = "KhÃ´ng tÃ¬m tháº¥y xe"});
            }


            var hasOverlap = await _bookingService.HasOverlappingBookingAsync(
                createBookingDto.CarId,
                startDate,
                endDate
            );
            if (hasOverlap)
            {
                return BadRequest(new { message = "Xe Ä‘Ã£ Ä‘Æ°á»£c Ä‘áº·t trong khoáº£ng thá»i gian nÃ y"});
            }

            var totalPrice = totalDay * car.PricePerDay;

            var booking = new Booking
            {
                UserId = userId,
                CarId = createBookingDto.CarId,
                StartDate = createBookingDto.StartDate,
                EndDate = createBookingDto.EndDate,
                TotalPrice = totalPrice,
                Status = "Pending"
            };
            var createdBooking = await _bookingService.AddBookingAsync(booking);

            return Ok(createdBooking);
        }

        //My booking
        [HttpGet("my")]
        public async Task<IActionResult> GetMyBookings()
        {
            // Láº¥y UserId tá»« ngÆ°á»i dÃ¹ng
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new { message = " KhÃ´ng tÃ¬m tháº¥y ngÆ°á»i dÃ¹ng"});
            }
            
            var userId = int.Parse(userIdClaim.Value);
            //Chá»‰ láº¥y Booking cá»§a User hiá»‡n táº¡i
            var bookings = await _bookingService.GetBookingsByUserIdAsync(userId);
            return Ok(bookings); // Tráº£ booking vá» frontend
        }

        //Admin booking
        [Authorize(Roles = "Admin")]
        [HttpGet]
        public async Task<IActionResult> GetAllBookings()
        {
            var bookings = await _bookingService.GetAllBookingsAsync(); //gá»i server láº¥y toÃ n bá»™ booking
            return Ok(bookings); // tráº£ ds booking vá» frontend
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateBookingStatus(int id, UpdateBookingStatusDto updateBookingStatusDto)
        {
            var result = await _bookingService.UpdateStatusAsync(id, updateBookingStatusDto.Status);// gá»i sv update status

            if (result == null) // khÃ´ng tháº¥y book thÃ¬ error
            {
                return NotFound(new { message = "Khong tim thay booking"});
            }
            return Ok(result); // ok thÃ¬ tráº£ update
        }


        [HttpPut("{id}/cancel")]
        public async Task<IActionResult> CancelMyBooking(int id)
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
            if (userIdClaim == null)
            {
                return Unauthorized(new { message = "KhÃ´ng tÃ¬m tháº¥y ngÆ°á»i dÃ¹ng"});
            }
            var userId = int.Parse(userIdClaim.Value);
            var cancelledBooking = await _bookingService.CancelByUserAsync(id, userId);
            if (cancelledBooking == null)
            {
                return NotFound(new { message = "KhÃ´ng tÃ¬m tháº¥y booking"});
            }
            return Ok(new
            {
                message = "Há»§y booking thÃ nh cÃ´ng",
                booking = cancelledBooking
            });
            }
    }
}
