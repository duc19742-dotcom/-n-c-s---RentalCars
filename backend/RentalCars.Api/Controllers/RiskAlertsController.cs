using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    // Chỉ nhân viên/Admin xem cảnh báo; người bị nghi ngờ không được biết để tránh lách luật.
    [ApiController, Route("api/risk-alerts"), Authorize(Roles = "Admin,Employee")]
    public class RiskAlertsController : ControllerBase
    {
        private readonly IFraudDetectionService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public RiskAlertsController(IFraudDetectionService service)
        {
            _service = service;
        }

        [HttpGet]
        public async Task<IActionResult> List([FromQuery] string? status, [FromQuery] string? severity, [FromQuery] string? rule, [FromQuery] int? userId)
            => Ok(await _service.ListAsync(Empty(status), Empty(severity), Empty(rule), userId));

        [HttpGet("{id:int}")] public async Task<IActionResult> Details(int id) => Ok(await _service.DetailsAsync(id));

        // Dùng ở màn duyệt GPLX/chủ xe: hiện huy hiệu rủi ro cạnh từng hồ sơ.
        [HttpGet("summary")]
        public async Task<IActionResult> Summary([FromQuery] string userIds)
        {
            var ids = (userIds ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries)
                .Select(x => int.TryParse(x, out var id) ? id : 0).Where(id => id > 0).Distinct().Take(200).ToList();
            return Ok(await _service.SummaryAsync(ids));
        }

        [HttpPut("{id:int}/review")]
        public async Task<IActionResult> Review(int id, RiskAlertReviewDto dto)
        {
            await _service.ReviewAsync(id, UserId, User.IsInRole("Admin"), dto);
            return Ok();
        }

        [HttpPost("scan")]
        public async Task<IActionResult> Scan() => Ok(new
        {
            changes = await _service.ScanAllAsync()
        });

        private static string? Empty(string? value) => string.IsNullOrWhiteSpace(value) ? null : value;
    }
}
