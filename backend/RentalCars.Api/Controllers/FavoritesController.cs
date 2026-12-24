using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/favorites"), Authorize]
    public class FavoritesController : ControllerBase
    {
        private readonly ICarSearchService _service;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        public FavoritesController(ICarSearchService service)
        {
            _service = service;
        }
        [HttpGet] public async Task<IActionResult> List() => Ok(await _service.FavoritesAsync(UserId));
        [HttpGet("ids")] public async Task<IActionResult> Ids() => Ok(await _service.FavoriteIdsAsync(UserId));
        [HttpPut("{carId:int}")]
        public async Task<IActionResult> Save(int carId)
        {
            await _service.SetFavoriteAsync(UserId, carId, true);
            return Ok();
        }
        [HttpDelete("{carId:int}")]
        public async Task<IActionResult> Remove(int carId)
        {
            await _service.SetFavoriteAsync(UserId, carId, false);
            return Ok();
        }
    }
}
