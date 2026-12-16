using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/early-return-refunds"), Authorize]
    public class EarlyReturnRefundsController : ControllerBase
    {
        private readonly IEarlyReturnRefundService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public EarlyReturnRefundsController(IEarlyReturnRefundService service)
        {
            _service = service;
        }
        [HttpPost("{id:int}")]
        public async Task<IActionResult> Propose(int id, EarlyReturnRefundDto dto)
        {
            await _service.ProposeAsync(id, UserId, dto);
            return Ok();
        }
        [HttpPost("{id:int}/decision")]
        public async Task<IActionResult> Decide(int id, ReviewHostDto dto)
        {
            await _service.DecideAsync(id, UserId, dto.Approve);
            return Ok();
        }
    }
}
