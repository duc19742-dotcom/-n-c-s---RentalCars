using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/booking-changes"), Authorize]
    public class BookingChangesController : ControllerBase
    {
        private readonly IBookingChangeService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public BookingChangesController(IBookingChangeService service)
        {
            _service = service;
        }
        [HttpGet("{id:int}/quote")] public async Task<IActionResult> Quote(int id, [FromQuery] DateTime newEnd) => Ok(await _service.QuoteAsync(id, UserId, newEnd));
        [HttpPost("{id:int}")]
        public async Task<IActionResult> SubmitRequest(int id, BookingChangeDto dto)
        {
            await _service.RequestAsync(id, UserId, dto);
            return Ok();
        }
        [HttpPost("{id:int}/review")]
        public async Task<IActionResult> Review(int id, ReviewHostDto dto)
        {
            await _service.ReviewAsync(id, UserId, User.IsInRole("Admin"), dto);
            return Ok();
        }
    }
}
