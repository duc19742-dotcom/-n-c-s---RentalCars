using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using RentalCars.Api.Data;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;
using MsOptions = Microsoft.Extensions.Options.Options;
namespace RentalCars.Tests;

public class GeoMathTests
{
    private static readonly TrackingOptions Options = new();
    private static readonly DateTime T0 = new(2026, 12, 1, 1, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void HaversineMatchesKnownDistance()
    {
        // Hồ Gươm (Hà Nội) → chợ Bến Thành (TP.HCM) khoảng 1.140 km theo đường chim bay.
        var km = GeoMath.DistanceMeters(21.0285, 105.8542, 10.7725, 106.6980) / 1000;
        Assert.InRange(km, 1130, 1150);
    }

    [Fact]
    public void FiltersJitterJumpsAndLowAccuracy()
    {
        var start = new RoutePoint(21.0, 105.8, 10, T0);
        Assert.False(GeoMath.Evaluate(start, start with { Latitude = 21.00005, RecordedAt = T0.AddSeconds(15) }, Options).Accepted);
        Assert.False(GeoMath.Evaluate(start, start with { Latitude = 21.1, RecordedAt = T0.AddSeconds(15) }, Options).Accepted);
        Assert.False(GeoMath.Evaluate(start, start with { Latitude = 21.001, AccuracyMeters = 500, RecordedAt = T0.AddSeconds(15) }, Options).Accepted);
        var moved = GeoMath.Evaluate(start, start with { Latitude = 21.001, RecordedAt = T0.AddSeconds(15) }, Options);
        Assert.True(moved.Accepted);
        Assert.InRange(moved.Meters, 100, 120);
    }

    [Fact]
    public void SummarizeAddsMovingSegmentsAndGroupsByVietnamDay()
    {
        // 0,001 độ vĩ ≈ 111 m mỗi 10 giây (≈ 40 km/h), 100 bước ≈ 11,1 km; thêm 1 điểm nhiễu nhảy xa.
        var points = Enumerable.Range(0, 101).Select(i => new RoutePoint(21 + i * 0.001, 105.8, 8, T0.AddSeconds(i * 10))).ToList();
        points.Add(new RoutePoint(25, 105.8, 8, T0.AddSeconds(505)));
        var summary = GeoMath.Summarize(points, Options);
        Assert.InRange(summary.DistanceKm, 11.0, 11.3);
        Assert.InRange(summary.MaxSpeedKmh, 38, 42);
        Assert.Single(summary.PerDay);
        Assert.Equal("2026-12-01", summary.PerDay[0].Date);
    }
}

public class FraudRulesTests
{
    private static readonly DateTime Now = new(2026, 12, 12, 0, 0, 0, DateTimeKind.Utc);
    private static readonly FraudDetectionOptions Options = new();
    private static BookingRiskRow Row(int id, string status, int daysAgo = 1, decimal price = 1_000_000, bool customerCancelled = false, int car = 1,
        int startOffsetDays = 5, int overpayments = 0, int minutesAgo = 0)
        => new(id, car, status, Now.AddDays(startOffsetDays), Now.AddDays(startOffsetDays + 2), price,
            Now.AddDays(-daysAgo).AddMinutes(-minutesAgo), customerCancelled, overpayments);

    [Fact]
    public void FlagsRepeatedCustomerCancellationsButNotHostDeclines()
    {
        var flagged = FraudRules.EvaluateBookings([Row(1, "Expired", 3), Row(2, "Cancelled", 4, customerCancelled: true),
            Row(3, "Expired", 5), Row(4, "Completed", 6)], Now, Options);
        var alert = Assert.Single(flagged, f => f.Rule == "CancelPattern");
        Assert.Equal([1, 2, 3], alert.BookingIds.OrderBy(x => x));
        // Chủ xe từ chối (Cancelled nhưng không có yêu cầu hủy của khách) không bị tính.
        var declined = FraudRules.EvaluateBookings([Row(1, "Cancelled", 3), Row(2, "Cancelled", 4), Row(3, "Expired", 5), Row(4, "Completed", 6)], Now, Options);
        Assert.DoesNotContain(declined, f => f.Rule == "CancelPattern");
    }

    [Fact]
    public void FlagsRapidAndOverlappingBookings()
    {
        var findings = FraudRules.EvaluateBookings([Row(1, "Pending", 0, car: 1, minutesAgo: 30), Row(2, "Pending", 0, car: 2, minutesAgo: 20),
            Row(3, "Confirmed", 0, car: 3, minutesAgo: 10)], Now, Options);
        Assert.Contains(findings, f => f.Rule == "RapidBooking" && f.BookingIds.Count == 3);
        Assert.Contains(findings, f => f.Rule == "OverlappingBookings");
    }

    [Fact]
    public void FlagsAmountOutlierAgainstOwnHistoryAndNewCustomerHighValue()
    {
        var history = new[] { Row(1, "Completed", 20, 1_000_000, startOffsetDays: -18), Row(2, "Completed", 15, 1_200_000, startOffsetDays: -13) };
        var outlier = FraudRules.EvaluateBookings([.. history, Row(3, "Pending", 1, 5_000_000)], Now, Options);
        Assert.Contains(outlier, f => f.Rule == "AmountOutlier" && f.BookingId == 3);
        var normal = FraudRules.EvaluateBookings([.. history, Row(3, "Pending", 1, 1_500_000)], Now, Options);
        Assert.DoesNotContain(normal, f => f.Rule == "AmountOutlier");
        var newcomer = FraudRules.EvaluateBookings([Row(9, "AwaitingDeposit", 1, 25_000_000)], Now, Options);
        Assert.Contains(newcomer, f => f.Rule == "AmountOutlier" && f.BookingId == 9);
    }

    [Fact]
    public void FlagsRepeatedOverpayments()
    {
        var findings = FraudRules.EvaluateBookings([Row(1, "Completed", 3, overpayments: 1, startOffsetDays: -2), Row(2, "Completed", 2, overpayments: 1, startOffsetDays: -1)], Now, Options);
        Assert.Contains(findings, f => f.Rule == "OverpaymentPattern" && f.Severity == "High");
    }
}

public class ImageFingerprintTests
{
    private static byte[] Encode(Image image, bool png)
    {
        using var stream = new MemoryStream();
        if (png)
            image.SaveAsPng(stream);
        else
            image.SaveAsJpeg(stream, new SixLabors.ImageSharp.Formats.Jpeg.JpegEncoder { Quality = 55 });
        return stream.ToArray();
    }

    // Ảnh thử có độ sáng biến thiên mượt để phép so sánh dHash không phụ thuộc nhiễu nén JPEG.
    public static Image<Rgb24> Card(int seed)
    {
        var image = new Image<Rgb24>(320, 200);
        double f1 = 0.02 + seed * 0.004, f2 = 0.03 + seed * 0.003;
        for (var y = 0; y < 200; y++)
            for (var x = 0; x < 320; x++)
            {
                var v = (byte)Math.Clamp(128 + 60 * Math.Sin(x * f1 + seed) + 60 * Math.Cos(y * f2 + 2 * seed), 0, 255);
                image[x, y] = new Rgb24(v, (byte)(255 - v), (byte)(v / 2));
            }
        return image;
    }

    [Fact]
    public void ReencodedAndResizedCopyIsNearDuplicateButDifferentImageIsNot()
    {
        using var original = Card(7);
        var hash = ImageFingerprint.DifferenceHash(Encode(original, true));
        using var copy = original.Clone(x => x.Resize(160, 100));
        var copyHash = ImageFingerprint.DifferenceHash(Encode(copy, false));
        using var other = Card(3);
        var otherHash = ImageFingerprint.DifferenceHash(Encode(other, true));
        Assert.True(ImageFingerprint.HammingDistance(hash, copyHash) <= new FraudDetectionOptions().NearDuplicateMaxDistance);
        Assert.True(ImageFingerprint.HammingDistance(hash, otherHash) > 40);
    }
}

public class FraudDetectionServiceTests : IDisposable
{
    private readonly AppDbContext db = new(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase("fraud-" + Guid.NewGuid()).Options);
    private readonly string root = Path.Combine(Path.GetTempPath(), "rc-fraud-" + Guid.NewGuid());
    private FraudDetectionService Service()
    {
        var environment = new Mock<IWebHostEnvironment>();
        environment.SetupGet(e => e.ContentRootPath).Returns(root);
        return new FraudDetectionService(new FraudRepository(db), MsOptions.Create(new FraudDetectionOptions()), environment.Object,
            NullLogger<FraudDetectionService>.Instance);
    }
    public void Dispose()
    {
        db.Dispose();
        if (Directory.Exists(root))
            Directory.Delete(root, true);
    }
    private async Task SeedCancellationsAsync()
    {
        db.Users.AddRange(new User { Id = 1, FullName = "Guest", Email = "g@test.local" }, new User { Id = 2, FullName = "Other", Email = "o@test.local" },
            new User { Id = 3, FullName = "Staff", Email = "s@test.local", Role = "Employee" });
        db.Cars.Add(new Car { Id = 1, Brand = "A", Model = "B" });
        for (var i = 1; i <= 4; i++)
            db.Bookings.Add(new Booking { Id = i, UserId = 1, CarId = 1, Status = i < 4 ? "Expired" : "Completed", CreatedAt = DateTime.UtcNow.AddDays(-i), StartDate = DateTime.UtcNow.AddDays(-i + 2), EndDate = DateTime.UtcNow.AddDays(-i + 3), TotalPrice = 1_000_000 });
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task ScanCreatesOneAlertAndDoesNotRepeatAfterDismissal()
    {
        await SeedCancellationsAsync();
        await Service().ScanUserAsync(1);
        await Service().ScanUserAsync(1);
        var alert = Assert.Single(db.RiskAlerts);
        Assert.Equal("CancelPattern", alert.Rule);
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().ReviewAsync(alert.Id, 3, false, new RiskAlertReviewDto { Status = "Dismissed" }));
        await Service().ReviewAsync(alert.Id, 3, false, new RiskAlertReviewDto { Status = "Dismissed", Note = "Khách đổi lịch công tác, đã gọi xác minh" });
        await Service().ScanUserAsync(1);
        Assert.Single(db.RiskAlerts);
        Assert.Contains(db.PlatformAudits, a => a.EntityType == "RiskAlert" && a.Action == "RiskAlertDismissed");
    }

    [Fact]
    public async Task OnlyAdminCanLockAccountWhenConfirming()
    {
        await SeedCancellationsAsync();
        await Service().ScanUserAsync(1);
        var id = db.RiskAlerts.Single().Id;
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().ReviewAsync(id, 3, false, new RiskAlertReviewDto { Status = "Confirmed", Note = "x", LockAccount = true }));
        await Service().ReviewAsync(id, 3, true, new RiskAlertReviewDto { Status = "Confirmed", Note = "Giữ chỗ ảo nhiều lần", LockAccount = true });
        var user = db.Users.Single(u => u.Id == 1);
        Assert.False(user.IsActive);
        Assert.Equal(1, user.TokenVersion);
    }

    [Fact]
    public async Task DetectsSameLicenseImageAndNumberAcrossAccounts()
    {
        await SeedCancellationsAsync();
        using var image = ImageFingerprintTests.Card(5);
        foreach (var user in new[] { 1, 2 })
        {
            Directory.CreateDirectory(Path.Combine(root, "App_Data", "licenses", user.ToString()));
            await image.SaveAsPngAsync(Path.Combine(root, "App_Data", "licenses", user.ToString(), $"{user:D8}-0000-0000-0000-000000000000.png"));
            db.DriverLicenseVerifications.Add(new DriverLicenseVerification { UserId = user, LicenseNumber = user == 1 ? "012 345 678" : "012345678" });
        }
        await db.SaveChangesAsync();
        var service = Service();
        await service.OnDriverLicenseSubmittedAsync(1, "012 345 678", "/api/uploads/license/1/00000001-0000-0000-0000-000000000000.png");
        await service.OnDriverLicenseSubmittedAsync(2, "012345678", "/api/uploads/license/2/00000002-0000-0000-0000-000000000000.png");
        var duplicate = Assert.Single(db.RiskAlerts, a => a.Rule == "DuplicateDocument");
        Assert.Equal("High", duplicate.Severity);
        Assert.Equal(2, duplicate.UserId);
        Assert.Equal("1", duplicate.RelatedUserIds);
        Assert.Single(db.RiskAlerts, a => a.Rule == "DuplicateLicenseNumber");
    }
}

public class TrackingServiceTests : IDisposable
{
    private readonly AppDbContext db = new(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase("tracking-" + Guid.NewGuid()).Options);
    private TrackingService Service(TrackingOptions? options = null) => new(new TrackingRepository(db), MsOptions.Create(options ?? new TrackingOptions()));
    public void Dispose() => db.Dispose();

    private async Task SeedAsync(string status = "InProgress")
    {
        db.Users.AddRange(new User { Id = 1, FullName = "Host", Email = "h@test.local" }, new User { Id = 2, FullName = "Guest", Email = "g@test.local" },
            new User { Id = 3, FullName = "Stranger", Email = "x@test.local" });
        db.Cars.Add(new Car { Id = 1, OwnerUserId = 1, Brand = "VinFast", Model = "VF8", LicensePlate = "30A-12345" });
        db.Bookings.Add(new Booking { Id = 1, UserId = 2, HostUserId = 1, CarId = 1, Status = status, StartDate = DateTime.UtcNow, EndDate = DateTime.UtcNow.AddDays(2) });
        await db.SaveChangesAsync();
    }

    private static TrackingPointBatchDto Batch(DateTime start, params (double Lat, double Lng)[] coordinates)
        => new()
        {
            Points = coordinates.Select((c, i) => new TrackingPointDto { Latitude = c.Lat, Longitude = c.Lng, Accuracy = 8, RecordedAt = start.AddSeconds(i * 15) }).ToList()
        };

    [Fact]
    public async Task OnlyParticipantsWithConsentCanShareDuringActiveTrip()
    {
        await SeedAsync();
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().StartAsync(1, 3, new StartTrackingDto { Consent = true }));
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().StartAsync(1, 2, new StartTrackingDto { Consent = false }));
        await Service().StartAsync(1, 2, new StartTrackingDto { Consent = true });
        await Service().StartAsync(1, 2, new StartTrackingDto { Consent = true });
        Assert.Single(db.TrackingSessions);
        // Bên còn lại (chủ xe) được báo là xe đang được theo dõi.
        Assert.Contains(db.UserNotifications, n => n.UserId == 1 && n.Message.Contains("chia sẻ vị trí"));
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().LiveAsync(1, 3, false, 0));
    }

    [Fact]
    public async Task RejectsSharingBeforeHandover()
    {
        await SeedAsync("Confirmed");
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().StartAsync(1, 2, new StartTrackingDto { Consent = true }));
    }

    [Fact]
    public async Task IngestAccumulatesDistanceDeduplicatesAndRaisesGeofenceAlerts()
    {
        await SeedAsync();
        db.CarGeofences.Add(new CarGeofence { CarId = 1, CenterLatitude = 21.0, CenterLongitude = 105.8, RadiusMeters = 1000 });
        await db.SaveChangesAsync();
        await Service().StartAsync(1, 2, new StartTrackingDto { Consent = true });
        var sessionId = db.TrackingSessions.Single().Id;
        var start = DateTime.UtcNow.AddMinutes(-4);
        // Đi thẳng lên phía bắc ~111 m mỗi điểm, vượt bán kính 1 km ở điểm thứ ~10.
        var batch = Batch(start, Enumerable.Range(0, 13).Select(i => (21.0 + i * 0.001, 105.8)).ToArray());
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().IngestAsync(sessionId, 1, batch));
        await Service().IngestAsync(sessionId, 2, batch);
        await Service().IngestAsync(sessionId, 2, batch);
        var session = db.TrackingSessions.Single();
        Assert.Equal(13, db.TrackingPoints.Count());
        Assert.InRange(session.DistanceMeters, 1300, 1360);
        Assert.True(session.IsOutOfZone);
        Assert.Single(db.TrackingAlerts, a => a.Kind == "OutOfZone");
        Assert.Contains(db.UserNotifications, n => n.UserId == 1 && n.Message.Contains("ra khỏi vùng"));
        // Quay về tâm 40 giây sau điểm cuối (~120 km/h, dưới ngưỡng lọc bước nhảy GPS; không ở tương lai).
        await Service().IngestAsync(sessionId, 2, Batch(start.AddSeconds(220), (21.0, 105.8)));
        Assert.False(db.TrackingSessions.Single().IsOutOfZone);
        Assert.Single(db.TrackingAlerts, a => a.Kind == "BackInZone");
    }

    [Fact]
    public async Task MonitorRaisesConnectionLostThenReconnectsAndStopsFinishedTrips()
    {
        await SeedAsync();
        await Service().StartAsync(1, 2, new StartTrackingDto { Consent = true });
        var session = db.TrackingSessions.Single();
        session.LastSeenAt = DateTime.UtcNow.AddMinutes(-10);
        await db.SaveChangesAsync();
        await Service().MonitorAsync();
        await Service().MonitorAsync();
        Assert.True(db.TrackingSessions.Single().IsConnectionLost);
        Assert.Single(db.TrackingAlerts, a => a.Kind == "ConnectionLost");
        await Service().IngestAsync(session.Id, 2, Batch(DateTime.UtcNow.AddSeconds(-5), (21.0, 105.8)));
        Assert.False(db.TrackingSessions.Single().IsConnectionLost);
        Assert.Single(db.TrackingAlerts, a => a.Kind == "Reconnected");
        db.Bookings.Single().Status = "Completed";
        await db.SaveChangesAsync();
        await Service().MonitorAsync();
        Assert.Equal("Stopped", db.TrackingSessions.Single().Status);
    }

    [Fact]
    public async Task OnlyOwnerOrStaffCanEditGeofence()
    {
        await SeedAsync();
        var dto = new CarGeofenceDto { CenterLatitude = 21, CenterLongitude = 105.8, RadiusKm = 30 };
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().SaveGeofenceAsync(1, 2, false, dto));
        await Service().SaveGeofenceAsync(1, 1, false, dto);
        Assert.Equal(30_000, db.CarGeofences.Single().RadiusMeters);
    }
}
