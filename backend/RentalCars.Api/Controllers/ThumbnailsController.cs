using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Services;
using SixLabors.ImageSharp;
namespace RentalCars.Api.Controllers
{
    // Ảnh xe theo đúng cỡ hiển thị: /thumb/480/uploads/abc.jpg. Chỉ đọc hai thư mục ảnh công khai, chỉ nhận vài cỡ cố định.
    public class ThumbnailsController : ControllerBase
    {
        private static readonly int[] Widths = [480, 960, 1600];
        private static readonly string[] Folders = ["uploads", "media/cars"];
        private readonly IWebHostEnvironment _environment;
        public ThumbnailsController(IWebHostEnvironment environment)
        {
            _environment = environment;
        }
        [HttpGet("/thumb/{width:int}/{**path}")]
        public async Task<IActionResult> Get(int width, string path)
        {
            var folder = Folders.FirstOrDefault(f => path?.StartsWith(f + "/", StringComparison.OrdinalIgnoreCase) == true);
            if (folder == null || !Widths.Contains(width))
                return NotFound();
            var name = path[(folder.Length + 1)..];
            if (Path.GetFileName(name) != name || Path.GetExtension(name).ToLowerInvariant() is not (".jpg" or ".jpeg" or ".png" or ".webp"))
                return NotFound();
            var source = Path.Combine(_environment.WebRootPath, folder.Replace('/', Path.DirectorySeparatorChar), name);
            if (!System.IO.File.Exists(source))
                return NotFound();
            Response.Headers.CacheControl = "public, max-age=2592000";
            try
            {
                return PhysicalFile(await ImageOptimizer.ThumbnailAsync(source, Path.Combine(_environment.ContentRootPath, "App_Data", "thumbs"), width), "image/webp");
            }
            catch (ImageFormatException)
            {
                // File cũ không giải mã được thì trả nguyên bản thay vì để ô ảnh trống.
                return LocalRedirect("/" + path);
            }
        }
    }
}
