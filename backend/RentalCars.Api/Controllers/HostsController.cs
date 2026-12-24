using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/hosts"), Authorize]
    public class HostsController : ControllerBase
    {
        private readonly IHostService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public HostsController(IHostService service)
        {
            _service = service;
        }
        [HttpGet, Authorize(Roles = "Admin")] public async Task<IActionResult> All() => Ok(await _service.AllProfilesAsync());
        [HttpPut("{userId:int}/suspension"), Authorize(Roles = "Admin")]
        public async Task<IActionResult> Suspension(int userId, ReviewHostDto dto)
        {
            await _service.SuspendAsync(userId, UserId, !dto.Approve, dto.Note);
            return Ok();
        }
        [HttpPut("cars/{id:int}/owner"), Authorize(Roles = "Admin")]
        public async Task<IActionResult> AssignOwner(int id, AssignCarOwnerDto dto)
        {
            await _service.AssignLegacyCarAsync(id, dto.OwnerUserId, UserId);
            return Ok();
        }
        [HttpGet("audit"), Authorize(Roles = "Admin")] public async Task<IActionResult> Audit() => Ok(await _service.AuditAsync());
        [HttpPut("{userId:int}/bank"), Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdateBank(int userId, HostBankUpdateDto dto)
        {
            await _service.UpdateBankAsync(userId, UserId, dto);
            return Ok();
        }
        [HttpGet("{userId:int}/public"), AllowAnonymous]
        public async Task<IActionResult> Public(int userId)
        {
            var profile = await _service.PublicProfileAsync(userId);
            return profile == null ? NotFound() : Ok(profile);
        }
        [HttpGet("me")] public async Task<IActionResult> Me() => Ok(await _service.ProfileAsync(UserId));
        [HttpPost("register")]
        public async Task<IActionResult> Register(RegisterHostDto dto)
        {
            await _service.RegisterAsync(UserId, dto);
            return Ok(new
            {
                message = "Đã gửi hồ sơ chủ xe"
            });
        }
        [HttpGet("pending"), Authorize(Roles = "Admin")] public async Task<IActionResult> Pending() => Ok(await _service.PendingAsync());
        [HttpPut("{userId:int}/review"), Authorize(Roles = "Admin")]
        public async Task<IActionResult> Review(int userId, ReviewHostDto dto)
        {
            await _service.ReviewAsync(userId, UserId, dto);
            return Ok();
        }
        [HttpGet("cars")] public async Task<IActionResult> Cars() => Ok(await _service.CarsAsync(UserId));
        [HttpGet("cars/{id:int}/documents")] public async Task<IActionResult> Documents(int id) => Ok(await _service.DocumentsAsync(id, UserId, User.IsInRole("Admin")));
        [HttpGet("cars/pending"), Authorize(Roles = "Admin")] public async Task<IActionResult> PendingCars() => Ok(await _service.PendingCarsAsync());
        [HttpPost("cars")] public async Task<IActionResult> AddCar(HostCarDto dto) => Saved(await _service.SaveCarAsync(UserId, null, dto));
        [HttpPut("cars/{id:int}")] public async Task<IActionResult> EditCar(int id, HostCarDto dto) => Saved(await _service.SaveCarAsync(UserId, id, dto));
        private OkObjectResult Saved(RentalCars.Api.Models.Car car) => Ok(new { car.Id, car.ListingStatus });
        [HttpPut("cars/{id:int}/suspension"), Authorize(Roles = "Admin")]
        public async Task<IActionResult> SuspendCar(int id, ReviewHostDto dto)
        {
            await _service.SuspendCarAsync(id, UserId, !dto.Approve, dto.Note);
            return Ok();
        }
        [HttpPut("cars/{id:int}/review"), Authorize(Roles = "Admin")]
        public async Task<IActionResult> ReviewCar(int id, ReviewHostDto dto)
        {
            await _service.ReviewCarAsync(id, UserId, dto);
            return Ok();
        }
        [HttpGet("payouts")] public async Task<IActionResult> Payouts() => Ok(await _service.PayoutsAsync(User.IsInRole("Admin") ? null : UserId));
    }
}
