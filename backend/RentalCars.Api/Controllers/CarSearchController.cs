using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/car-search")]
    public class CarSearchController : ControllerBase
    {
        private readonly ICarSearchService _service;
        public CarSearchController(ICarSearchService service)
        {
            _service = service;
        }
        // Khách chưa đăng nhập vẫn được tìm xe, xem lịch trống và báo giá.
        [HttpGet] public async Task<IActionResult> Search([FromQuery] CarSearchDto query) => Ok(await _service.SearchAsync(query));
        [HttpGet("facets")] public async Task<IActionResult> Facets() => Ok(await _service.FacetsAsync());
        [HttpGet("{id:int}/similar")] public async Task<IActionResult> Similar(int id) => Ok(await _service.SimilarAsync(id));
        [HttpGet("{id:int}/calendar")] public async Task<IActionResult> Calendar(int id, [FromQuery] DateTime? from, [FromQuery] int days = 90) => Ok(await _service.CalendarAsync(id, from, days));
        [HttpPost("quote")] public async Task<IActionResult> Quote(CreateBookingDto dto) => Ok(await _service.QuoteAsync(dto));
    }
}
