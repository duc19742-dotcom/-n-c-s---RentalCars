namespace RentalCars.Api.Services
{
    // Chỉ chấp nhận file đã tải lên dưới chính thư mục của tài khoản, tránh dùng giấy tờ của người khác.
    public class PrivateDocumentValidator
    {
        private readonly IWebHostEnvironment _environment;
        public PrivateDocumentValidator(IWebHostEnvironment environment)
        {
            _environment = environment;
        }
        public bool BelongsTo(string url, int userId)
        {
            var prefix = $"/api/uploads/license/{userId}/";
            if (!url.StartsWith(prefix, StringComparison.Ordinal))
                return false;
            var name = url[prefix.Length..];
            return name.Length > 0 && Path.GetFileName(name) == name && File.Exists(Path.Combine(_environment.ContentRootPath, "App_Data", "licenses", userId.ToString(), name));
        }
    }
}
