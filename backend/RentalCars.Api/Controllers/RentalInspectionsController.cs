using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/rental-inspections"), Authorize]
    public class RentalInspectionsController : ControllerBase
    {
        private readonly IInspectionService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        // Nhân viên sàn được lập biên bản giao/nhận thay chủ xe; khách vẫn phải tự xác nhận.
        private bool Staff => User.IsInRole("Admin") || User.IsInRole("Employee");
        public RentalInspectionsController(IInspectionService service)
        {
            _service = service;
        }
        [HttpPost("{id:int}/handover")]
        public async Task<IActionResult> Handover(int id, InspectionDto dto)
        {
            await _service.SubmitAsync(id, UserId, Staff, false, dto);
            return Ok();
        }
        [HttpPost("{id:int}/return")]
        public async Task<IActionResult> Return(int id, InspectionDto dto)
        {
            await _service.SubmitAsync(id, UserId, Staff, true, dto);
            return Ok();
        }
        // Body không bắt buộc: khách có thể kèm ảnh tự chụp khi xác nhận.
        [HttpPost("{id:int}/handover/confirm")]
        public async Task<IActionResult> ConfirmHandover(int id, [FromBody] ConfirmInspectionDto? dto = null)
        {
            await _service.ConfirmAsync(id, UserId, false, dto?.PhotoUrls);
            return Ok();
        }
        [HttpPost("{id:int}/return/confirm")]
        public async Task<IActionResult> ConfirmReturn(int id, [FromBody] ConfirmInspectionDto? dto = null)
        {
            await _service.ConfirmAsync(id, UserId, true, dto?.PhotoUrls);
            return Ok();
        }
        [HttpPost("{id:int}/release-security"), Authorize(Roles = "Admin,Employee")]
        public async Task<IActionResult> ReleaseSecurity(int id)
        {
            await _service.ReleaseSecurityAsync(id, UserId);
            return Ok();
        }
    }
}
