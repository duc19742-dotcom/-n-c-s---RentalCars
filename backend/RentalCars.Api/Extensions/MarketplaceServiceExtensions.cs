using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;
using RentalCars.Api.BackgroundServices;
namespace RentalCars.Api.Extensions
{
    public static class MarketplaceServiceExtensions
    {
        // Program chỉ gọi hàm này; mỗi module tự khai báo interface/implementation để dễ tìm luồng chạy.
        public static IServiceCollection AddMarketplace(this IServiceCollection services, IConfiguration configuration)
        {
            services.Configure<BusinessOptions>(configuration.GetSection("Business"));
            services.AddOptions<RentalPolicyOptions>().Bind(configuration.GetSection("RentalPolicy"))
                .Validate(p => p.HoldMinutes >= 5 && p.HoldMinutes <= 1440 && p.HostResponseHours is >= 1 and <= 72 && p.HandoverOpenHours is >= 0 and <= 8760 &&
                    p.HandoverAutoConfirmHours is >= 1 and <= 72 && p.ReturnAutoConfirmHours is >= 1 and <= 168 && p.TurnaroundMinutes >= 0 && p.MaxRentalDays > 0 &&
                    p.DepositPercent > 0 && p.DepositPercent <= 100 && p.CommissionPercent >= 0 && p.CommissionPercent <= 100 &&
                    p.NoShowFeePercent >= 0 && p.NoShowFeePercent <= 100 && p.CancellationFeePercent >= 0 && p.CancellationFeePercent <= 100 && p.DeliveryFee >= 0 &&
                    p.DeliveryFeePerKm >= 0 && p.DeliveryMinFee >= 0 && p.DeliveryMaxKm is >= 1 and <= 200 && p.RoadFactor is >= 1 and <= 3 &&
                    p.LateFeePerHour >= 0 && p.LateGraceMinutes is >= 0 and <= 180 && p.LateFullDayAfterHours is >= 1 and <= 24 && p.FreeCancelMinutes is >= 0 and <= 1440 &&
                    p.EffectiveCancelTiers().All(t => t.HoursBefore >= 0 && t.FeePercent is >= 0 and <= 100), "Cấu hình chính sách không hợp lệ").ValidateOnStart();
            services.Configure<BankWebhookOptions>(configuration.GetSection("BankWebhook"));
            services.AddScoped<IQuoteService, QuoteService>();
            services.AddScoped<ICarSearchRepository, CarSearchRepository>();
            services.AddScoped<ICarSearchService, CarSearchService>();
            services.AddScoped<IHostRepository, HostRepository>();
            services.AddScoped<IHostService, HostService>();
            services.AddScoped<PrivateDocumentValidator>();
            services.AddScoped<INotifier, Notifier>();
            services.AddScoped<IFavoriteRepository, FavoriteRepository>();
            services.AddScoped<IRentalRepository, RentalRepository>();
            services.AddScoped<IBookingMessageRepository, BookingMessageRepository>();
            services.AddScoped<IBookingMessageService, BookingMessageService>();
            services.AddScoped<IRentalBookingService, RentalBookingService>();
            services.AddScoped<IBookingTransactionService, BookingTransactionService>();
            services.AddScoped<ICancellationService, CancellationService>();
            services.AddScoped<ISupportRepository, SupportRepository>();
            services.AddScoped<ISupportService, SupportService>();
            services.AddScoped<IHostCalendarRepository, HostCalendarRepository>();
            services.AddScoped<IHostCalendarService, HostCalendarService>();
            services.AddScoped<IHostPayoutService, HostPayoutService>();
            services.AddScoped<IBookingChangeService, BookingChangeService>();
            services.AddScoped<IInspectionService, InspectionService>();
            services.AddScoped<IBookingDocumentService, BookingDocumentService>();
            services.AddScoped<IReviewRepository, ReviewRepository>();
            services.AddScoped<IReviewService, ReviewService>();
            services.AddScoped<IPromotionRepository, PromotionRepository>();
            services.AddScoped<IPromotionService, PromotionService>();
            services.AddScoped<IEmailOutboxRepository, EmailOutboxRepository>();
            services.AddScoped<IRevenueReportRepository, RevenueReportRepository>();
            services.AddScoped<IRevenueReportService, RevenueReportService>();
            services.AddScoped<IEarlyReturnRefundService, EarlyReturnRefundService>();
            // Chức năng nâng cao: phát hiện giao dịch bất thường và theo dõi vị trí xe bằng GPS điện thoại.
            services.AddOptions<FraudDetectionOptions>().Bind(configuration.GetSection("FraudDetection"))
                .Validate(o => o.ScanIntervalMinutes > 0 && o.LookbackDays > 0 && o.MinCancellations > 0 && o.MinCancelRatio is > 0 and <= 1 &&
                    o.RapidBookingCount > 1 && o.RapidWindowMinutes > 0 && o.OutlierMultiplier > 1 && o.NearDuplicateMaxDistance is >= 0 and <= 64,
                    "Cấu hình phát hiện bất thường không hợp lệ").ValidateOnStart();
            services.AddOptions<TrackingOptions>().Bind(configuration.GetSection("Tracking"))
                .Validate(o => o.SendIntervalSeconds is >= 5 and <= 300 && o.ConnectionLostMinutes >= 1 && o.MaxAccuracyMeters > 0 &&
                    o.MinSegmentMeters >= 0 && o.MaxSpeedKmh > 0 && o.MaxPointsPerRequest is > 0 and <= 500 && o.PointRetentionDays > 0,
                    "Cấu hình theo dõi GPS không hợp lệ").ValidateOnStart();
            services.AddScoped<IFraudRepository, FraudRepository>();
            services.AddScoped<IFraudDetectionService, FraudDetectionService>();
            services.AddScoped<ITrackingRepository, TrackingRepository>();
            services.AddScoped<ITrackingService, TrackingService>();
            services.AddHostedService<FraudScanWorker>();
            services.AddHostedService<TrackingMonitorWorker>();
            services.AddHostedService<EmailOutboxWorker>();
            services.AddHostedService<BookingExpiryWorker>();
            return services;
        }
    }
}
