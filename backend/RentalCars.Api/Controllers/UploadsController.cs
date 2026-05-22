using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin")]
    public class UploadsController : ControllerBase
    {
        private readonly IWebHostEnvironment _environment;

        public UploadsController(IWebHostEnvironment environment)
        {
            _environment = environment;
        }

        [HttpPost]
        public async Task<IActionResult> UploadImage(IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new { message = "KhÃ´ng tÃ¬m tháº¥y file"});
            }

            var allowedExtensions = new[] {".jpg", ".jpeg", ".png", ".webp"};
            var extension = Path.GetExtension(file.FileName).ToLower();

            if (!allowedExtensions.Contains(extension))
            {
                return BadRequest(new { message = "Chá»‰ dÃ¹ng file jpg, jpeg, png, webp"});
            }

            var uploadsFolder = Path.Combine(_environment.WebRootPath, "uploads");


            //Táº¡o thÆ° má»¥c náº¿u chÆ°a cÃ³
            if (!Directory.Exists(uploadsFolder))
            {
                Directory.CreateDirectory(uploadsFolder);
            }
            //Äá»•i tÃªn file báº±ng Guid. trÃ¡nh trÃ¹ng file, trÃ¡nh lá»—i náº¿u 2 áº£nh cÃ¹ng tÃªn
            var fileName = $"{Guid.NewGuid()}{extension}";
            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }
            //táº¡o url tráº£ vá». http://localhost:5046/uploads/abc123.jpg
            var imageUrl = $"{Request.Scheme}://{Request.Host}/uploads/{fileName}";
            return Ok(new
            {
                message = "Upload thÃ nh cÃ´ng",
                imageUrl = imageUrl
            });
        }
    }
}
