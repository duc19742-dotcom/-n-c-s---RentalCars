using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;

namespace RentalCars.Api.Controllers
{
    [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("auth")]
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;
        public AuthController(IAuthService authService)
        {
            _authService = authService;
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register(RegisterDto registerDto)
        {
            var result = await _authService.RegisterAsync(registerDto);
            if (!result.Success)
            {
                return BadRequest(new
                {
                    message = result.Message
                });
            }
            return Ok(new
            {
                message = result.Message,
                user = new
                {
                    result.User!.Id,
                    result.User.FullName,
                    result.User.Email,
                    result.User.Role
                }
            });
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login(LoginDto loginDto)
        {
            var result = await _authService.LoginAsync(loginDto);
            if (!result.Success)
            {
                return BadRequest(new
                {
                    message = result.Message
                });
            }
            return Ok(new
            {
                message = result.Message,
                token = result.Token,
                user = new
                {
                    result.User!.Id,
                    result.User.FullName,
                    result.User.Email,
                    result.User.Role
                }
            });
        }

        [Authorize]
        [HttpPost("refresh")]
        [Microsoft.AspNetCore.RateLimiting.DisableRateLimiting]
        public async Task<IActionResult> Refresh()
        {
            var token = await _authService.RefreshAsync(int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!));
            return token == null ? Unauthorized() : Ok(new { token });
        }

        [Authorize]
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword(ChangePasswordDto changePasswordDto)
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier); //lay user tu JWT

            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Không tìm thấy người dùng"
                });
            }
            var userId = int.Parse(userIdClaim.Value); // đổi user từ string -> int
            var result = await _authService.ChangePasswordAsync(userId, changePasswordDto); // goi service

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


        [HttpPost("send-forgot-password-otp")]
        public async Task<IActionResult> SendForgotPasswordOtp(SendForgotPasswordOtpDto dto)
        {
            var result = await _authService.SendForgotPasswordOtpAsync(dto);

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

        [HttpPost("reset-password-with-otp")]
        public async Task<IActionResult> ResetPasswordWithOtp(ResetPasswordWithOtpDto dto)
        {
            var result = await _authService.ResetPasswordWithOtpAsync(dto);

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
