using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/driver-license")]
    [Authorize]
    public class DriverLicenseVerificationsController : ControllerBase
    {
        private readonly IDriverLicenseVerificationService _driverLicenseVerificationService;

        public DriverLicenseVerificationsController(IDriverLicenseVerificationService driverLicenseVerificationService)
        {
            _driverLicenseVerificationService = driverLicenseVerificationService;
        }

        [HttpPost("request-update")]
        public async Task<IActionResult> RequestUpdate()
        {
            await _driverLicenseVerificationService.ReopenAsync(int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!));
            return Ok(new
            {
                message = "Đã mở lại hồ sơ. Bạn cần được duyệt lại trước khi thuê chuyến mới hoặc nhận xe."
            });
        }
        [HttpGet("me")]
        public async Task<IActionResult> GetMyVerification()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Khong tim thay nguoi dung trong token"
                });
            }

            var userId = int.Parse(userIdClaim.Value);
            var verification = await _driverLicenseVerificationService.GetMyVerificationAsync(userId);

            return Ok(verification);
        }

        [HttpPost("submit")]
        public async Task<IActionResult> Submit(SubmitDriverLicenseDto dto)
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (userIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Khong tim thay nguoi dung trong token"
                });
            }

            var userId = int.Parse(userIdClaim.Value);
            var result = await _driverLicenseVerificationService.SubmitAsync(userId, dto);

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
                verification = result.Verification
            });
        }

        [Authorize(Roles = "Admin,Employee")]
        [HttpGet("pending")]
        public async Task<IActionResult> GetPending()
        {
            var verifications = await _driverLicenseVerificationService.GetPendingAsync();
            return Ok(verifications);
        }

        [Authorize(Roles = "Admin,Employee")]
        [HttpPut("{id}/approve")]
        public async Task<IActionResult> Approve(int id, ApproveDriverLicenseDto dto)
        {
            var reviewerIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (reviewerIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Khong tim thay nguoi duyet"
                });
            }

            var reviewerUserId = int.Parse(reviewerIdClaim.Value);
            var result = await _driverLicenseVerificationService.ApproveAsync(id, reviewerUserId, dto.ApprovedMaxSeats);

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

        [Authorize(Roles = "Admin,Employee")]
        [HttpPut("{id}/reject")]
        public async Task<IActionResult> Reject(int id, ReviewDriverLicenseDto dto)
        {
            var reviewerIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);

            if (reviewerIdClaim == null)
            {
                return Unauthorized(new
                {
                    message = "Khong tim thay nguoi duyet"
                });
            }

            var reviewerUserId = int.Parse(reviewerIdClaim.Value);
            var result = await _driverLicenseVerificationService.RejectAsync(id, reviewerUserId, dto.RejectionReason);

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
