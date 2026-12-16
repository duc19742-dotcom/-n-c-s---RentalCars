using System.Numerics;
using System.Security.Cryptography;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;
namespace RentalCars.Api.Services
{
    // SHA-256 phát hiện cùng một file; dHash 256 bit phát hiện cùng một ảnh đã bị nén lại, đổi cỡ, đổi định dạng.
    // Không nhận diện được ảnh chụp lại giấy tờ từ góc khác; nhân viên vẫn phải đối chiếu.
    public static class ImageFingerprint
    {
        private const int HashWidth = 16, HashHeight = 16;

        public static async Task<(string Sha256, string PerceptualHash)> ComputeAsync(string path)
        {
            var bytes = await File.ReadAllBytesAsync(path);
            var sha = Convert.ToHexString(SHA256.HashData(bytes));
            try
            {
                return (sha, DifferenceHash(bytes));
            }
            catch (ImageFormatException)
            {
                // File không giải mã được vẫn so khớp bằng SHA-256.
                return (sha, "");
            }
        }

        public static string DifferenceHash(byte[] imageBytes)
        {
            using var image = Image.Load<L8>(imageBytes);
            image.Mutate(x => x.AutoOrient().Resize(HashWidth + 1, HashHeight));
            var bits = new byte[HashWidth * HashHeight / 8];
            var index = 0;
            for (var y = 0; y < HashHeight; y++)
                for (var x = 0; x < HashWidth; x++, index++)
                    if (image[x, y].PackedValue > image[x + 1, y].PackedValue)
                        bits[index / 8] |= (byte)(1 << (index % 8));
            return Convert.ToHexString(bits);
        }

        public static int HammingDistance(string hexA, string hexB)
        {
            if (string.IsNullOrEmpty(hexA) || hexA.Length != hexB.Length)
                return int.MaxValue;
            var a = Convert.FromHexString(hexA);
            var b = Convert.FromHexString(hexB);
            var distance = 0;
            for (var i = 0; i < a.Length; i++)
                distance += BitOperations.PopCount((uint)(a[i] ^ b[i]));
            return distance;
        }
    }
}
