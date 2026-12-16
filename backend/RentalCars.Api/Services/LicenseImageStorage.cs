using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
namespace RentalCars.Api.Services
{
    public class LicenseImageStorage
    {
        public static async Task MigrateLegacyAsync(AppDbContext context, IWebHostEnvironment environment)
        {
            var verifications = await context.DriverLicenseVerifications.ToListAsync();
            var publicFiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            string MoveImage(string url, int userId)
            {
                var path = Uri.TryCreate(url, UriKind.Absolute, out var uri) ? uri.AbsolutePath : url;
                var prefix = $"/api/uploads/license/{userId}/";
                if (!path.StartsWith("/uploads/", StringComparison.OrdinalIgnoreCase) && !path.StartsWith(prefix, StringComparison.Ordinal))
                    return url;
                var name = Path.GetFileName(path);
                if (!Guid.TryParse(Path.GetFileNameWithoutExtension(name), out _))
                    return url;
                var source = Path.Combine(environment.WebRootPath, "uploads", name);
                var folder = Path.Combine(environment.ContentRootPath, "App_Data", "licenses", userId.ToString());
                Directory.CreateDirectory(folder);
                var destination = Path.Combine(folder, name);
                if (File.Exists(source))
                {
                    if (!File.Exists(destination))
                        File.Copy(source, destination);
                    publicFiles.Add(source);
                }
                return prefix + name;
            }
            foreach (var verification in verifications)
            {
                verification.FrontImageUrl = MoveImage(verification.FrontImageUrl, verification.UserId);
                verification.BackImageUrl = MoveImage(verification.BackImageUrl, verification.UserId);
            }
            await context.SaveChangesAsync();
            // Retrying startup cleans old public copies if a previous process stopped after SaveChanges.
            foreach (var path in publicFiles)
                File.Delete(path);
        }
    }
}
