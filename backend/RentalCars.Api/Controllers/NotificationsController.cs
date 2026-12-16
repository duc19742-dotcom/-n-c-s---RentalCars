using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/notifications"), Authorize]
    public class NotificationsController : ControllerBase
    {
        private readonly IRentalBookingService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public NotificationsController(IRentalBookingService service)
        {
            _service = service;
        }
        [HttpGet] public async Task<IActionResult> List() => Ok(await _service.NotificationsAsync(UserId));
        [HttpPut("read-all")]
        public async Task<IActionResult> ReadAll()
        {
            await _service.ReadAllNotificationsAsync(UserId);
            return Ok();
        }
        [HttpPut("{id:int}/read")]
        public async Task<IActionResult> Read(int id)
        {
            await _service.ReadNotificationAsync(UserId, id);
            return Ok();
        }
    }
}
