using System.Text.Json;
using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    // Bản báo giá cho khách: bỏ hoa hồng của sàn; biển số và địa chỉ chính xác chỉ có sau khi đơn được xác nhận.
    public static class PublicQuote
    {
        public static object From(QuoteDto q, string area, bool revealCar = false) => new
        {
            q.TaxNote,
            q.CarName,
            licensePlate = revealCar ? q.LicensePlate : "",
            q.CarPolicies,
            pickupLocation = revealCar ? q.PickupLocation : area,
            q.CarId,
            q.StartDate,
            q.EndDate,
            q.DailyKmLimit,
            q.ExtraKmPrice,
            q.RentalDays,
            q.DailyPrices,
            q.DayKinds,
            q.ExtraHours,
            q.ExtraHoursFee,
            q.LateFeePerHour,
            q.LateGraceMinutes,
            q.LateFullDayAfterHours,
            q.RentalSubtotal,
            q.DeliveryFee,
            q.DeliveryKm,
            q.DeliveryFeePerKm,
            q.DepositPercent,
            q.DiscountAmount,
            q.PromotionCode,
            q.TotalPrice,
            q.DepositRequired,
            q.SecurityDepositRequired,
            q.NoShowFeePercent,
            q.CancellationFeePercent,
            q.FreeCancelMinutes,
            q.CancelTiers,
            q.InstantBook,
            q.DepositMethod,
            q.Fingerprint,
            q.PolicyVersion,
            q.ValidUntil
        };
        public static QuoteDto? Read(string? snapshot) => string.IsNullOrEmpty(snapshot) ? null : JsonSerializer.Deserialize<QuoteDto>(snapshot);
    }
}
