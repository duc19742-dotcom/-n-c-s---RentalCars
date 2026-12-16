using Microsoft.Extensions.Options;
using RentalCars.Api.Options;
using RentalCars.Api.Services;
namespace RentalCars.Api.BackgroundServices
{
    // Mỗi phút: cảnh báo mất kết nối, dừng phiên của chuyến đã kết thúc. Mỗi ngày: xóa điểm GPS quá hạn lưu.
    public class TrackingMonitorWorker : BackgroundService
    {
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<TrackingMonitorWorker> _logger;
        private readonly TrackingOptions _options;
        private DateOnly _lastPurge;
        public TrackingMonitorWorker(IServiceScopeFactory scopes, ILogger<TrackingMonitorWorker> logger, IOptions<TrackingOptions> options)
        {
            _scopes = scopes;
            _logger = logger;
            _options = options.Value;
        }
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            if (!_options.Enabled)
                return;
            using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    using var scope = _scopes.CreateScope();
                    var service = scope.ServiceProvider.GetRequiredService<ITrackingService>();
                    await service.MonitorAsync();
                    var today = DateOnly.FromDateTime(DateTime.UtcNow);
                    if (_lastPurge != today)
                    {
                        var removed = await service.PurgeAsync();
                        _lastPurge = today;
                        if (removed > 0)
                            _logger.LogInformation("Đã xóa {Count} điểm GPS quá hạn lưu", removed);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Không thể giám sát phiên theo dõi GPS");
                }
            }
        }
    }
}
