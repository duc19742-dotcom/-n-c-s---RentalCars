using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/host-payouts"), Authorize(Roles = "Admin")]
    public class HostPayoutsController : ControllerBase
    {
        private readonly IHostPayoutService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public HostPayoutsController(IHostPayoutService service)
        {
            _service = service;
        }
        [HttpPost("{bookingId:int}/destination")]
        public async Task<IActionResult> Destination(int bookingId, CancellationDto dto)
        {
            await _service.RefreshDestinationAsync(bookingId, UserId, dto);
            return Ok();
        }
        [HttpPost("{bookingId:int}")]
        public async Task<IActionResult> Create(int bookingId)
        {
            await _service.CreateAsync(bookingId, UserId);
            return Ok();
        }
        [HttpPost("pay-batch")]
        public async Task<IActionResult> PayBatch(PayoutBatchDto dto) => Ok(await _service.CompleteBatchAsync(UserId, dto));
        [HttpPost("{bookingId:int}/paid")]
        public async Task<IActionResult> Paid(int bookingId, TransactionReviewDto dto)
        {
            await _service.CompleteAsync(bookingId, UserId, dto);
            return Ok();
        }
    }
}
