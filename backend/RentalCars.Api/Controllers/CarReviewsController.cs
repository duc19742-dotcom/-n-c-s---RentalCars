using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/car-reviews")]
    public class CarReviewsController : ControllerBase
    {
        private readonly IReviewService _service;
        public CarReviewsController(IReviewService service)
        {
            _service = service;
        }
        [HttpGet("highlights")] public async Task<IActionResult> Highlights() => Ok(await _service.HighlightsAsync());
        [HttpGet("{carId:int}")] public async Task<IActionResult> List(int carId) => Ok(await _service.ListAsync(carId));
        [HttpPost("booking/{bookingId:int}"), Authorize]
        public async Task<IActionResult> Create(int bookingId, CarReviewDto dto)
        {
            await _service.CreateAsync(bookingId, int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!), dto);
            return Ok();
        }
        [HttpPost("{id:int}/hide"), Authorize(Roles = "Admin")]
        public async Task<IActionResult> Hide(int id, CancellationDto dto)
        {
            await _service.HideAsync(id, dto.Reason);
            return Ok();
        }
    }
}
