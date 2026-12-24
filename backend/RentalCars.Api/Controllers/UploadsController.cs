using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("uploads")]
    public class UploadsController : ControllerBase
    {
        private readonly IWebHostEnvironment _environment;
        public UploadsController(IWebHostEnvironment environment)
        {
            _environment = environment;
        }

        [HttpPost]
        [RequestSizeLimit(16 * 1024 * 1024)]
        public async Task<IActionResult> UploadImage(IFormFile file, [FromQuery] bool isLicense = false)
        {
            if (file == null || file.Length == 0 || file.Length > 15 * 1024 * 1024)
                return BadRequest(new
                {
                    message = "Ảnh tối đa 15 MB"
                });
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            await using var input = file.OpenReadStream();
            var header = new byte[12];
            var count = await input.ReadAtLeastAsync(header, 12, throwOnEndOfStream: false);
            var valid = extension switch
            {
                ".jpg" or ".jpeg" => count >= 3 && header[0] == 255 && header[1] == 216 && header[2] == 255,
                ".png" => count >= 8 && header.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }),
                ".webp" => count >= 12 && System.Text.Encoding.ASCII.GetString(header, 0, 4) == "RIFF" && System.Text.Encoding.ASCII.GetString(header, 8, 4) == "WEBP",
                _ => false
            };
            if (!valid)
                return BadRequest(new
                {
                    message = "Nội dung ảnh phải là JPG, PNG hoặc WEBP hợp lệ"
                });
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var folder = isLicense
                ? Path.Combine(_environment.ContentRootPath, "App_Data", "licenses", userId.ToString())
                : Path.Combine(_environment.WebRootPath, "uploads");
            Directory.CreateDirectory(folder);
            var fileName = $"{Guid.NewGuid()}.jpg";
            // Đọc hết vào bộ nhớ (đã giới hạn 15 MB) để kiểm tra kích thước ảnh trước khi giải mã.
            using var buffer = new MemoryStream();
            await buffer.WriteAsync(header.AsMemory(0, count));
            await input.CopyToAsync(buffer);
            buffer.Position = 0;
            // Giấy tờ giữ nét hơn ảnh xe để nhân viên đọc được chữ nhỏ.
            await RentalCars.Api.Services.ImageOptimizer.SaveUploadAsync(buffer, Path.Combine(folder, fileName), isLicense ? 2400 : 1920);
            var imageUrl = isLicense ? $"/api/uploads/license/{userId}/{fileName}" : $"/uploads/{fileName}";
            return Ok(new
            {
                message = "Upload thành công",
                imageUrl
            });
        }

        [HttpGet("license/{userId:int}/{fileName}")]
        public IActionResult GetLicenseImage(int userId, string fileName)
        {
            if (User.FindFirstValue(ClaimTypes.NameIdentifier) != userId.ToString() &&
                !User.IsInRole("Admin") && !User.IsInRole("Employee"))
                return Forbid();
            if (Path.GetFileName(fileName) != fileName)
                return BadRequest();
            var extension = Path.GetExtension(fileName).ToLowerInvariant();
            var contentType = extension switch
            {
                ".jpg" or ".jpeg" => "image/jpeg",
                ".png" => "image/png",
                ".webp" => "image/webp",
                _ => null
            };
            if (contentType == null)
                return NotFound();
            var path = Path.Combine(_environment.ContentRootPath, "App_Data", "licenses", userId.ToString(), fileName);
            if (!System.IO.File.Exists(path))
                return NotFound();
            Response.Headers.CacheControl = "no-store";
            Response.Headers.XContentTypeOptions = "nosniff";
            return PhysicalFile(path, contentType);
        }
    }
}
