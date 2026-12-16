using Microsoft.Extensions.Options;
using RentalCars.Api.Options;
using RentalCars.Api.Services;
namespace RentalCars.Api.BackgroundServices
{
    // Quét định kỳ hành vi đặt/hủy, số GPLX trùng, tài khoản ngân hàng dùng chung và ảnh giấy tờ cũ chưa có dấu vân tay.
    public class FraudScanWorker : BackgroundService
    {
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<FraudScanWorker> _logger;
        private readonly FraudDetectionOptions _options;
        public FraudScanWorker(IServiceScopeFactory scopes, ILogger<FraudScanWorker> logger, IOptions<FraudDetectionOptions> options)
        {
            _scopes = scopes;
            _logger = logger;
            _options = options.Value;
        }
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            if (!_options.Enabled)
                return;
            using var timer = new PeriodicTimer(TimeSpan.FromMinutes(Math.Max(1, _options.ScanIntervalMinutes)));
            // Lần quét đầu sau một chu kỳ (giống BookingExpiryWorker); nhân viên có thể bấm "Quét ngay".
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    using var scope = _scopes.CreateScope();
                    var changes = await scope.ServiceProvider.GetRequiredService<IFraudDetectionService>().ScanAllAsync();
                    if (changes > 0)
                        _logger.LogInformation("Phát hiện/cập nhật {Count} cảnh báo rủi ro", changes);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Không thể quét giao dịch bất thường");
                }
            }
        }
    }
}
