using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/promotions"), Authorize]
    public class PromotionsController : ControllerBase
    {
        private readonly IPromotionService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public PromotionsController(IPromotionService service)
        {
            _service = service;
        }
        [HttpGet] public async Task<IActionResult> List() => Ok(await _service.ListAsync(UserId));
        [HttpPost]
        public async Task<IActionResult> Create(PromotionDto dto)
        {
            await _service.CreateAsync(UserId, dto);
            return Ok();
        }
    }
}
