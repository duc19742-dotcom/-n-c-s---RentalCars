using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/revenue-report"), Authorize]
    public class RevenueReportsController : ControllerBase
    {
        private readonly IRevenueReportService _service;
        public RevenueReportsController(IRevenueReportService service)
        {
            _service = service;
        }
        [HttpGet] public async Task<IActionResult> Report() => Ok(await _service.ReportAsync(int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!), User.IsInRole("Admin")));
    }
}
