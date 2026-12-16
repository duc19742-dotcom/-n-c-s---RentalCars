using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin,Employee")]
    public class ReturnReportsController : ControllerBase
    {
        private readonly IReturnReportService _returnReportService;

        public ReturnReportsController(IReturnReportService returnReportService)
        {
            _returnReportService = returnReportService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var reports = await _returnReportService.GetAllAsync();
            return Ok(reports);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var report = await _returnReportService.GetByIdAsync(id);

            if (report == null)
            {
                return NotFound(new
                {
                    message = "Không tìm thấy biên bản trả xe"
                });
            }

            return Ok(report);
        }

        [HttpPost]
        public async Task<IActionResult> Create(CreateReturnReportDto dto)
        {
            var result = await _returnReportService.CreateAsync(dto);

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
                report = result.Report
            });
        }
    }
}
