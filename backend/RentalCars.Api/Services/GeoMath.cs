using RentalCars.Api.Options;
namespace RentalCars.Api.Services
{
    // Tính toán địa lý thuần (không truy cập DB) để kiểm thử độc lập.
    public static class GeoMath
    {
        private const double EarthRadiusMeters = 6_371_000;

        // Khoảng cách theo đường tròn lớn (Haversine), sai số < 0,5% với quãng đường ô tô.
        public static double DistanceMeters(double lat1, double lon1, double lat2, double lon2)
        {
            static double Rad(double degrees) => degrees * Math.PI / 180;
            var dLat = Rad(lat2 - lat1);
            var dLon = Rad(lon2 - lon1);
            var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                    Math.Cos(Rad(lat1)) * Math.Cos(Rad(lat2)) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
            return 2 * EarthRadiusMeters * Math.Asin(Math.Min(1, Math.Sqrt(a)));
        }

        public static bool IsValidCoordinate(double latitude, double longitude)
            => double.IsFinite(latitude) && double.IsFinite(longitude) && latitude is >= -90 and <= 90 && longitude is >= -180 and <= 180;

        // Điểm có dùng để cộng quãng đường không: đủ chính xác, đủ xa điểm trước, không nhảy vọt bất thường.
        public static SegmentDecision Evaluate(RoutePoint? previous, RoutePoint current, TrackingOptions options)
        {
            if (current.AccuracyMeters is { } accuracy && accuracy > options.MaxAccuracyMeters)
                return new SegmentDecision(false, 0, "LowAccuracy");
            if (previous == null)
                return new SegmentDecision(true, 0, "First");
            var seconds = (current.RecordedAt - previous.RecordedAt).TotalSeconds;
            if (seconds <= 0)
                return new SegmentDecision(false, 0, "OutOfOrder");
            var meters = DistanceMeters(previous.Latitude, previous.Longitude, current.Latitude, current.Longitude);
            if (meters < options.MinSegmentMeters)
                return new SegmentDecision(false, 0, "Stationary");
            if (meters / seconds * 3.6 > options.MaxSpeedKmh)
                return new SegmentDecision(false, 0, "Jump");
            return new SegmentDecision(true, meters, "Moved");
        }

        // Tổng hợp hành trình đầy đủ từ toàn bộ điểm đã lưu (dùng cho thống kê / xem lại).
        public static RouteSummary Summarize(IEnumerable<RoutePoint> points, TrackingOptions options)
        {
            var ordered = points.OrderBy(p => p.RecordedAt).ToList();
            RoutePoint? last = null;
            double distance = 0, maxSpeed = 0, movingSeconds = 0;
            var perDay = new SortedDictionary<DateOnly, double>();
            foreach (var point in ordered)
            {
                var decision = Evaluate(last, point, options);
                if (!decision.Accepted)
                    continue;
                if (last != null && decision.Meters > 0)
                {
                    var seconds = (point.RecordedAt - last.RecordedAt).TotalSeconds;
                    distance += decision.Meters;
                    // Khoảng cách dài giữa hai điểm (mất sóng) không tính là thời gian di chuyển liên tục.
                    if (seconds <= 300)
                    {
                        movingSeconds += seconds;
                        maxSpeed = Math.Max(maxSpeed, decision.Meters / seconds * 3.6);
                    }
                    var day = DateOnly.FromDateTime(point.RecordedAt.AddHours(7));
                    perDay[day] = perDay.GetValueOrDefault(day) + decision.Meters;
                }
                last = point;
            }
            var duration = ordered.Count > 1 ? (ordered[^1].RecordedAt - ordered[0].RecordedAt).TotalSeconds : 0;
            return new RouteSummary
            {
                DistanceKm = Math.Round(distance / 1000, 2),
                DurationMinutes = Math.Round(duration / 60, 1),
                MovingMinutes = Math.Round(movingSeconds / 60, 1),
                AverageMovingSpeedKmh = movingSeconds > 0 ? Math.Round(distance / movingSeconds * 3.6, 1) : 0,
                MaxSpeedKmh = Math.Round(maxSpeed, 1),
                PointCount = ordered.Count,
                PerDay = perDay.Select(d => new DailyDistance(d.Key.ToString("yyyy-MM-dd"), Math.Round(d.Value / 1000, 2))).ToList()
            };
        }
    }

    public record RoutePoint(double Latitude, double Longitude, double? AccuracyMeters, DateTime RecordedAt);
    public record SegmentDecision(bool Accepted, double Meters, string Reason);
    public record DailyDistance(string Date, double DistanceKm);
    public class RouteSummary
    {
        public double DistanceKm
        {
            get; set;
        }
        public double DurationMinutes
        {
            get; set;
        }
        public double MovingMinutes
        {
            get; set;
        }
        public double AverageMovingSpeedKmh
        {
            get; set;
        }
        public double MaxSpeedKmh
        {
            get; set;
        }
        public int PointCount
        {
            get; set;
        }
        public List<DailyDistance> PerDay { get; set; } = [];
    }
}
