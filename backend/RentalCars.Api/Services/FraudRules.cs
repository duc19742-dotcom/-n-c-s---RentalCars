using RentalCars.Api.Options;
namespace RentalCars.Api.Services
{
    // Các luật hành vi đặt xe, viết dạng hàm thuần để kiểm thử và giải thích được cho nhân viên.
    public static class FraudRules
    {
        public static readonly string[] ActiveStatuses =
            ["Pending", "AwaitingDeposit", "Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation"];

        public static List<RiskFinding> EvaluateBookings(IReadOnlyList<BookingRiskRow> bookings, DateTime nowUtc, FraudDetectionOptions o)
        {
            var findings = new List<RiskFinding>();
            var since = nowUtc.AddDays(-o.LookbackDays);
            var recent = bookings.Where(b => b.CreatedAt >= since).OrderBy(b => b.CreatedAt).ToList();

            // 1. Đặt rồi hủy / để hết hạn giữ chỗ nhiều lần (giữ chỗ ảo, chặn lịch của chủ xe).
            var cancelled = recent.Where(b => b.Status == "Expired" || b.CustomerCancelled).ToList();
            if (recent.Count > 0 && cancelled.Count >= o.MinCancellations && (double)cancelled.Count / recent.Count >= o.MinCancelRatio)
                findings.Add(new RiskFinding("CancelPattern", cancelled.Count >= o.MinCancellations * 2 ? "High" : "Medium", null,
                    cancelled.Select(b => b.Id).ToList(),
                    $"Đặt rồi hủy/bỏ {cancelled.Count}/{recent.Count} đơn trong {o.LookbackDays} ngày",
                    $"Có {cancelled.Count} đơn bị khách hủy hoặc hết hạn giữ chỗ không thanh toán, tỉ lệ {(double)cancelled.Count / recent.Count:P0}."));

            // 2. Đặt dồn dập nhiều đơn trong thời gian ngắn.
            var bestStart = 0;
            var bestCount = 0;
            for (int start = 0, end = 0; end < recent.Count; end++)
            {
                while (recent[end].CreatedAt - recent[start].CreatedAt > TimeSpan.FromMinutes(o.RapidWindowMinutes))
                    start++;
                if (end - start + 1 > bestCount)
                {
                    bestCount = end - start + 1;
                    bestStart = start;
                }
            }
            if (bestCount >= o.RapidBookingCount)
                findings.Add(new RiskFinding("RapidBooking", "Medium", null,
                    recent.Skip(bestStart).Take(bestCount).Select(b => b.Id).ToList(),
                    $"Tạo {bestCount} đơn trong {o.RapidWindowMinutes} phút",
                    "Tốc độ đặt đơn cao bất thường so với hành vi thuê xe thông thường."));

            // 3. Cùng một người giữ nhiều xe trùng thời gian (một GPLX không thể lái hai xe).
            var active = bookings.Where(b => ActiveStatuses.Contains(b.Status)).ToList();
            var overlapping = new SortedSet<int>();
            for (var i = 0; i < active.Count; i++)
                for (var j = i + 1; j < active.Count; j++)
                    if (active[i].CarId != active[j].CarId && active[i].StartDate < active[j].EndDate && active[j].StartDate < active[i].EndDate)
                    {
                        overlapping.Add(active[i].Id);
                        overlapping.Add(active[j].Id);
                    }
            if (overlapping.Count > 0)
                findings.Add(new RiskFinding("OverlappingBookings", "Medium", null, overlapping.ToList(),
                    $"Giữ {overlapping.Count} xe trùng thời gian",
                    "Khách có nhiều đơn đang hoạt động chồng thời gian trên các xe khác nhau."));

            // 4. Giá trị đơn lệch mẫu so với lịch sử của chính khách.
            foreach (var booking in recent.Where(b => b.Status != "Expired" && !b.CustomerCancelled))
            {
                var history = bookings.Where(b => b.Status == "Completed" && b.CreatedAt < booking.CreatedAt).Select(b => b.TotalPrice).OrderBy(x => x).ToList();
                if (history.Count >= o.MinHistoryForOutlier)
                {
                    var median = history.Count % 2 == 1 ? history[history.Count / 2] : (history[history.Count / 2 - 1] + history[history.Count / 2]) / 2;
                    if (median > 0 && booking.TotalPrice > median * o.OutlierMultiplier)
                        findings.Add(new RiskFinding("AmountOutlier", "Medium", booking.Id, [booking.Id],
                            $"Đơn #{booking.Id} cao gấp {booking.TotalPrice / median:0.#} lần mức thường",
                            $"Giá trị {booking.TotalPrice:N0}đ so với trung vị {median:N0}đ của {history.Count} chuyến đã hoàn tất."));
                }
                else if (history.Count == 0 && booking.TotalPrice >= o.NewCustomerHighValue)
                    findings.Add(new RiskFinding("AmountOutlier", "Medium", booking.Id, [booking.Id],
                        $"Khách mới đặt đơn giá trị cao #{booking.Id}",
                        $"Chưa có chuyến hoàn tất nào nhưng đơn đầu có giá trị {booking.TotalPrice:N0}đ (ngưỡng {o.NewCustomerHighValue:N0}đ)."));
            }

            // 5. Chuyển thừa rồi yêu cầu hoàn nhiều lần (dấu hiệu rửa tiền / thử tài khoản).
            var overpaid = recent.Where(b => b.OverpaymentCount > 0).ToList();
            var overpayments = overpaid.Sum(b => b.OverpaymentCount);
            if (overpayments >= o.OverpaymentCount)
                findings.Add(new RiskFinding("OverpaymentPattern", "High", null, overpaid.Select(b => b.Id).ToList(),
                    $"Chuyển thừa {overpayments} lần trong {o.LookbackDays} ngày",
                    "Nhiều khoản chuyển vượt số phải trả tạo ra yêu cầu hoàn tiền; cần kiểm tra nguồn tiền trước khi hoàn."));
            return findings;
        }

        public static string SeverityMax(string a, string b) => Rank(a) >= Rank(b) ? a : b;
        public static int Rank(string severity) => severity switch
        {
            "High" => 3,
            "Medium" => 2,
            _ => 1
        };
    }

    public record BookingRiskRow(int Id, int CarId, string Status, DateTime StartDate, DateTime EndDate, decimal TotalPrice,
        DateTime CreatedAt, bool CustomerCancelled, int OverpaymentCount);

    public record RiskFinding(string Rule, string Severity, int? BookingId, IReadOnlyList<int> BookingIds, string Title, string Details);
}
