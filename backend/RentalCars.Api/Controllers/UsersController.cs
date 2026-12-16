using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
using System.Security.Claims;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class UserController : ControllerBase
    {
        private readonly IUserService _userService;

        public UserController(IUserService userService)
        {
            _userService = userService;
        }

        [HttpGet("me")]
        public async Task<IActionResult> GetMyProfile()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Không tìm thấy người dùng"
                });
            }

            var userId = int.Parse(userIdClaim.Value);
            var profile = await _userService.GetMyProfileAsync(userId);

            if (profile == null)
            {
                return NotFound(new
                {
                    message = "Không tìm thấy hồ sơ người dùng"
                });
            }

            return Ok(profile);
        }


        [HttpPut("me")]
        public async Task<IActionResult> UpdateMyProfile(UpdateProfileDto updateProfileDto)
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Không tìm thấy người dùng"
                });
            }

            var userId = int.Parse(userIdClaim.Value);
            var result = await _userService.UpdateMyProfileAsync(userId, updateProfileDto);

            if (!result.Success)
            {
                return BadRequest(new
                {
                    message = result.Message
                });
            }

            return Ok(new
            {
                message = result.Message
            });
        }
    }
}
