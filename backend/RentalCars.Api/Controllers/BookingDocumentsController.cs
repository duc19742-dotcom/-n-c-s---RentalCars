using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/booking-documents"), Authorize]
    public class BookingDocumentsController : ControllerBase
    {
        private readonly IBookingDocumentService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private bool Staff => User.IsInRole("Admin") || User.IsInRole("Employee");
        public BookingDocumentsController(IBookingDocumentService service)
        {
            _service = service;
        }
        [HttpGet("{id:int}/contract")] public async Task<IActionResult> Contract(int id) => Content(await _service.ContractAsync(id, UserId, Staff), "text/html; charset=utf-8");
        [HttpGet("{id:int}/image")]
        public async Task<IActionResult> Image(int id, [FromQuery] string source)
        {
            var path = await _service.ImagePathAsync(id, UserId, Staff, source);
            if (!System.IO.File.Exists(path))
                return NotFound();
            Response.Headers.CacheControl = "no-store";
            var type = Path.GetExtension(path).ToLowerInvariant() switch
            {
                ".png" => "image/png",
                ".webp" => "image/webp",
                _ => "image/jpeg"
            };
            return PhysicalFile(path, type);
        }
    }
}
