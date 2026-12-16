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
        // Khách chưa đăng nhập vẫn được tìm xe và xem báo giá.
        [HttpGet] public async Task<IActionResult> Search([FromQuery] CarSearchDto query) => Ok(await _service.SearchAsync(query));
        [HttpPost("quote")] public async Task<IActionResult> Quote(CreateBookingDto dto) => Ok(await _service.QuoteAsync(dto));
    }
}
