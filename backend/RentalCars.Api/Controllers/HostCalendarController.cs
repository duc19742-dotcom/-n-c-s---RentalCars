using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/host-calendar"), Authorize]
    public class HostCalendarController : ControllerBase
    {
        private readonly IHostCalendarService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public HostCalendarController(IHostCalendarService service)
        {
            _service = service;
        }
        [HttpGet("{carId:int}")] public async Task<IActionResult> List(int carId) => Ok(await _service.ListAsync(carId, UserId, User.IsInRole("Admin")));
        [HttpPost("{carId:int}")]
        public async Task<IActionResult> Add(int carId, CalendarBlockDto dto)
        {
            await _service.AddAsync(carId, UserId, User.IsInRole("Admin"), dto);
            return Ok();
        }
        [HttpDelete("blocks/{id:int}")]
        public async Task<IActionResult> Remove(int id)
        {
            await _service.RemoveAsync(id, UserId, User.IsInRole("Admin"));
            return Ok();
        }
    }
}
