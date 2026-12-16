using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    // Quyền đọc/ghi được kiểm tra ở TrackingService theo khách thuê, chủ xe của booking và nhân viên.
    [ApiController, Route("api/tracking"), Authorize]
    public class TrackingController : ControllerBase
    {
        private readonly ITrackingService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private bool IsStaff => User.IsInRole("Admin") || User.IsInRole("Employee");
        public TrackingController(ITrackingService service)
        {
            _service = service;
        }

        [HttpPost("bookings/{bookingId:int}/sessions")]
        public async Task<IActionResult> Start(int bookingId, StartTrackingDto dto) => Ok(await _service.StartAsync(bookingId, UserId, dto));

        [HttpPost("sessions/{sessionId:int}/points"), Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("tracking"), RequestSizeLimit(256 * 1024)]
        public async Task<IActionResult> Points(int sessionId, TrackingPointBatchDto dto) => Ok(await _service.IngestAsync(sessionId, UserId, dto));

        [HttpPost("sessions/{sessionId:int}/stop")]
        public async Task<IActionResult> Stop(int sessionId, StopTrackingDto dto)
        {
            await _service.StopAsync(sessionId, UserId, IsStaff, dto);
            return Ok();
        }

        [HttpGet("bookings/{bookingId:int}/live")]
        public async Task<IActionResult> Live(int bookingId, [FromQuery] long sinceId = 0) => Ok(await _service.LiveAsync(bookingId, UserId, IsStaff, sinceId));

        [HttpGet("bookings/{bookingId:int}/route")]
        public async Task<IActionResult> Route(int bookingId, [FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? to)
            => Ok(await _service.RouteAsync(bookingId, UserId, IsStaff, from?.UtcDateTime, to?.UtcDateTime));

        [HttpGet("fleet")] public async Task<IActionResult> Fleet() => Ok(await _service.FleetAsync(UserId, IsStaff));

        [HttpGet("alerts")]
        public async Task<IActionResult> Alerts([FromQuery] bool openOnly = true) => Ok(await _service.AlertsAsync(UserId, IsStaff, openOnly));

        [HttpPost("alerts/{id:int}/ack")]
        public async Task<IActionResult> Acknowledge(int id)
        {
            await _service.AcknowledgeAsync(id, UserId, IsStaff);
            return Ok();
        }

        [HttpGet("cars/{carId:int}/geofence")]
        public async Task<IActionResult> Geofence(int carId) => Ok(await _service.GeofenceAsync(carId, UserId, IsStaff));

        [HttpPut("cars/{carId:int}/geofence")]
        public async Task<IActionResult> SaveGeofence(int carId, CarGeofenceDto dto)
        {
            await _service.SaveGeofenceAsync(carId, UserId, IsStaff, dto);
            return Ok();
        }
    }
}
