using RentalCars.Api.Services;
namespace RentalCars.Api.BackgroundServices
{
    // Chạy độc lập với HTTP; mỗi vòng dùng scope mới để không giữ DbContext lâu dài.
    public class BookingExpiryWorker : BackgroundService
    {
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<BookingExpiryWorker> _logger;
        public BookingExpiryWorker(IServiceScopeFactory scopes, ILogger<BookingExpiryWorker> logger)
        {
            _scopes = scopes;
            _logger = logger;
        }
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    using var scope = _scopes.CreateScope();
                    await scope.ServiceProvider.GetRequiredService<IRentalBookingService>().ExpireAsync();
                    // Biên bản giao/trả xe khách không phản hồi quá hạn thì tự xác nhận.
                    await scope.ServiceProvider.GetRequiredService<IInspectionService>().AutoConfirmAsync();
                }
                catch (Exception ex) { _logger.LogError(ex, "Không thể cập nhật booking hết hạn"); }
            }
        }
    }
}
