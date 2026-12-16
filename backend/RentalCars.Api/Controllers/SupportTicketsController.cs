using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/support-tickets"), Authorize]
    public class SupportTicketsController : ControllerBase
    {
        private readonly ISupportService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public SupportTicketsController(ISupportService service)
        {
            _service = service;
        }
        [HttpGet] public async Task<IActionResult> List() => Ok(await _service.ListAsync(UserId, User.IsInRole("Admin") || User.IsInRole("Employee")));
        [HttpPost]
        public async Task<IActionResult> Create(SupportTicketDto dto)
        {
            await _service.CreateAsync(UserId, dto);
            return Ok();
        }
        [HttpPut("{id:int}/reply"), Authorize(Roles = "Admin,Employee")]
        public async Task<IActionResult> Reply(int id, SupportReplyDto dto)
        {
            await _service.ReplyAsync(id, dto);
            return Ok();
        }
    }
}
