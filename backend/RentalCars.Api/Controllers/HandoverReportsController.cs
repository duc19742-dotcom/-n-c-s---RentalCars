using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin,Employee")]
    public class HandoverReportsController : ControllerBase
    {
        private readonly IHandoverReportService _handoverReportService;

        public HandoverReportsController(IHandoverReportService handoverReportService)
        {
            _handoverReportService = handoverReportService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var reports = await _handoverReportService.GetAllAsync();
            return Ok(reports);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var report = await _handoverReportService.GetByIdAsync(id);

            if (report == null)
            {
                return NotFound(new
                {
                    message = "Không tìm thấy biên bản bàn giao"
                });
            }

            return Ok(report);
        }

        [HttpPost]
        public async Task<IActionResult> Create(CreateHandoverReportDto dto)
        {
            var result = await _handoverReportService.CreateAsync(dto);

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
