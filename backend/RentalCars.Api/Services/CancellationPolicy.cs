using System.Text.Json;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Services
{
    // Tính phí hủy và tiền hoàn theo đúng chính sách đã chốt trong đơn (QuoteSnapshot), không theo cấu hình hiện tại.
    // Phí luôn tính trên tiền giữ chỗ; phần khách trả nhiều hơn tiền giữ chỗ được hoàn đủ.
    public static class CancellationPolicy
    {
        public sealed record Outcome(decimal Paid, decimal FeePercent, decimal Fee, decimal Refund, string Explanation);

        public static Outcome Evaluate(Booking b, bool byCustomer, bool noShow, DateTime vietnamNow, DateTime utcNow)
        {
            var paid = Math.Max(0, BookingBalance.RentalNet(b));
            if (paid == 0)
                return new Outcome(0, 0, 0, 0, "Chưa thanh toán nên không mất phí.");
            if (!byCustomer && !noShow)
                return new Outcome(paid, 0, 0, paid, "Chủ xe hoặc sàn hủy chuyến: khách được hoàn đủ 100%.");
            var quote = string.IsNullOrEmpty(b.QuoteSnapshot) ? null : JsonSerializer.Deserialize<QuoteDto>(b.QuoteSnapshot);
            var tiers = quote?.CancelTiers ?? [];
            if (noShow)
                return tiers.Count > 0
                    ? Charge(paid, Math.Min(paid, b.DepositRequired), quote!.NoShowFeePercent, "Khách không đến nhận xe")
                    : Charge(paid, paid, quote?.NoShowFeePercent ?? 0, "Khách không đến nhận xe");
            // Đơn đặt trước khi có chính sách theo bậc: giữ nguyên cách tính cũ.
            if (tiers.Count == 0)
                return Charge(paid, paid, quote?.CancellationFeePercent ?? 0, "Theo chính sách lúc đặt");
            var firstPaid = b.Transactions.Where(t => t.Kind is "Rental" && t.Status == "Paid" && t.ConfirmedAt != null).Min(t => t.ConfirmedAt);
            if (firstPaid != null && utcNow <= firstPaid.Value.AddMinutes(quote!.FreeCancelMinutes) && vietnamNow < b.StartDate)
                return new Outcome(paid, 0, 0, paid, $"Hủy trong {quote.FreeCancelMinutes} phút sau khi thanh toán: hoàn đủ 100%.");
            var hoursLeft = (b.StartDate - vietnamNow).TotalHours;
            var tier = tiers.OrderByDescending(t => t.HoursBefore).FirstOrDefault(t => hoursLeft >= t.HoursBefore);
            var percent = tier?.FeePercent ?? 100;
            return Charge(paid, Math.Min(paid, b.DepositRequired), percent, hoursLeft <= 0 ? "Đã quá giờ nhận xe" : $"Còn {Left(hoursLeft)} đến giờ nhận xe");
        }

        private static string Left(double hours) => hours >= 48 ? $"{Math.Floor(hours / 24):0} ngày" : hours >= 1 ? $"{Math.Floor(hours):0} giờ" : "dưới 1 giờ";

        private static Outcome Charge(decimal paid, decimal basis, decimal percent, string reason)
        {
            var fee = Math.Min(paid, decimal.Round(basis * percent / 100, 0));
            return new Outcome(paid, percent, fee, paid - fee, percent == 0 ? $"{reason}: hoàn đủ 100%." : $"{reason}: giữ lại {percent:0.##}% tiền giữ chỗ.");
        }
    }
}
