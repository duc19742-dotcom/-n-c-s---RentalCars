using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public static class QuoteFingerprint
    {
        public static string Calculate(QuoteDto q)
        {
            var value = JsonSerializer.Serialize(new
            {
                q.TaxNote,
                q.CarName,
                q.LicensePlate,
                q.CarPolicies,
                q.PickupLocation,
                q.CarId,
                q.StartDate,
                q.EndDate,
                q.DailyPrices,
                q.TotalPrice,
                q.DepositRequired,
                q.SecurityDepositRequired,
                q.DailyKmLimit,
                q.ExtraKmPrice,
                q.CommissionAmount,
                q.CommissionPercent,
                q.CancellationFeePercent,
                q.NoShowFeePercent,
                q.PolicyVersion,
                q.PromotionCode,
                q.DiscountAmount,
                q.DepositMethod,
                q.InstantBook,
                q.ExtraHours,
                q.ExtraHoursFee,
                q.LateFeePerHour,
                q.DeliveryKm,
                q.DeliveryFee,
                q.FreeCancelMinutes,
                q.CancelTiers
            });
            return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
        }
    }
}
