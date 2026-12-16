using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class PaymentsController : ControllerBase
    {
        private readonly IPaymentService _paymentService;

        public PaymentsController(IPaymentService paymentService)
        {
            _paymentService = paymentService;
        }

        [HttpPost("create-from-booking")]
        public async Task<IActionResult> CreateFromBooking(CreatePaymentFromBookingDto dto)
        {
            var result = await _paymentService.CreateFromBookingAsync(dto, int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!));

            if (!result.Success)
            {
                return BadRequest(new
                {
                    message = result.Message
                });
            }

            return Ok(new
            {
                message = result.Message,
                payment = result.Payment
            });
        }

        [HttpGet("by-booking/{bookingId}")]
        public async Task<IActionResult> GetByBookingId(int bookingId)
        {
            var payment = await _paymentService.GetByBookingIdAsync(bookingId, int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!), User.IsInRole("Admin") || User.IsInRole("Employee"));

            if (payment == null)
            {
                return NotFound(new
                {
                    message = "Không tìm thấy thanh toán"
                });
            }

            return Ok(payment);
        }

        [Authorize(Roles = "Admin,Employee")]
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var payments = await _paymentService.GetAllAsync();
            return Ok(payments);
        }

        [HttpPost("{id}/mark-transferred")]
        public async Task<IActionResult> MarkTransferred(int id, MarkTransferredDto dto)
        {
            var result = await _paymentService.MarkTransferredAsync(id, dto.Note, int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!));

            if (!result.Success)
            {
                return BadRequest(new
                {
                    message = result.Message
                });
            }

            return Ok(new
            {
                message = result.Message
            });
        }

        [Authorize(Roles = "Admin,Employee")]
        [HttpPut("{id}/confirm")]
        public async Task<IActionResult> Confirm(int id, ConfirmPaymentDto dto)
        {
            var result = await _paymentService.ConfirmPaymentAsync(id, dto.Note);

            if (!result.Success)
            {
                return BadRequest(new
                {
                    message = result.Message
                });
            }

            return Ok(new
            {
                message = result.Message
            });
        }

        [Authorize(Roles = "Admin,Employee")]
        [HttpPut("{id}/reject")]
        public async Task<IActionResult> Reject(int id, ConfirmPaymentDto dto)
        {
            var result = await _paymentService.RejectPaymentAsync(id, dto.Note);

            if (!result.Success)
            {
                return BadRequest(new
                {
                    message = result.Message
                });
            }

            return Ok(new
            {
                message = result.Message
            });
        }
    }
}
