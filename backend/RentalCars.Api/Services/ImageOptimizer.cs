using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.Formats.Webp;
using SixLabors.ImageSharp.Processing;
namespace RentalCars.Api.Services
{
    // Ảnh tải lên được xoay đúng chiều, thu nhỏ và bỏ thông tin ẩn (tọa độ GPS, máy chụp) trước khi lưu.
    public static class ImageOptimizer
    {
        private const long MaxPixels = 60_000_000;
        // Mỗi ảnh lớn ngốn nhiều bộ nhớ khi giải mã; giới hạn số ảnh xử lý cùng lúc.
        private static readonly SemaphoreSlim Slots = new(3);

        public static async Task SaveUploadAsync(Stream input, string destination, int maxSide)
        {
            await Slots.WaitAsync();
            try
            {
                var info = await Image.IdentifyAsync(input);
                if ((long)info.Width * info.Height > MaxPixels)
                    throw new BusinessRuleException("Ảnh quá lớn, vui lòng chọn ảnh dưới 60 megapixel");
                input.Position = 0;
                using var image = await Image.LoadAsync(input);
                image.Mutate(x => x.AutoOrient());
                if (Math.Max(image.Width, image.Height) > maxSide)
                    image.Mutate(x => x.Resize(new ResizeOptions { Mode = ResizeMode.Max, Size = new Size(maxSide, maxSide) }));
                image.Mutate(x => x.BackgroundColor(Color.White));
                image.Metadata.ExifProfile = null;
                image.Metadata.XmpProfile = null;
                image.Metadata.IptcProfile = null;
                await image.SaveAsJpegAsync(destination, new JpegEncoder { Quality = 85 });
            }
            catch (ImageFormatException)
            {
                throw new BusinessRuleException("Không đọc được ảnh. Vui lòng chọn ảnh JPG, PNG hoặc WEBP khác");
            }
            finally
            {
                Slots.Release();
            }
        }

        // Tạo bản thu nhỏ WebP một lần rồi dùng lại từ ổ đĩa.
        public static async Task<string> ThumbnailAsync(string source, string cacheFolder, int width)
        {
            var file = new FileInfo(source);
            var key = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"{source}|{file.Length}|{file.LastWriteTimeUtc.Ticks}")))[..32];
            var target = Path.Combine(cacheFolder, width.ToString(), key + ".webp");
            if (File.Exists(target))
                return target;
            await Slots.WaitAsync();
            try
            {
                if (File.Exists(target))
                    return target;
                Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                using var image = await Image.LoadAsync(source);
                image.Mutate(x => x.AutoOrient());
                if (image.Width > width)
                    image.Mutate(x => x.Resize(width, 0));
                image.Metadata.ExifProfile = null;
                var temporary = target + "." + Guid.NewGuid().ToString("N");
                await image.SaveAsWebpAsync(temporary, new WebpEncoder { Quality = 78 });
                try
                {
                    File.Move(temporary, target);
                }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException && File.Exists(target))
                {
                    // Hai người cùng mở một ảnh mới: dùng bản đã được tạo xong trước.
                    File.Delete(temporary);
                }
                return target;
            }
            finally
            {
                Slots.Release();
            }
        }
    }
}
