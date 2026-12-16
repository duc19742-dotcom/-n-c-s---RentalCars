using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
namespace RentalCars.Api.Services
{
    public class QuoteService : IQuoteService
    {
        private readonly RentalPolicyOptions _policy;
        private readonly string _taxNote;
        public QuoteService(IOptions<RentalPolicyOptions> policy, IOptions<BusinessOptions>? business = null)
        {
            _policy = policy.Value;
            _taxNote = business?.Value.TaxNote ?? "";
        }
        // Mỗi 24 giờ hoặc phần lẻ tính một ngày; đơn giá dựa vào ngày bắt đầu từng khoảng.
        public QuoteDto Calculate(Car car, DateTime start, DateTime end, string pickupMethod)
        {
            start = RentalClock.Local(start);
            end = RentalClock.Local(end);
            if (start < RentalClock.VietnamNow || end <= start || (end - start).TotalDays > _policy.MaxRentalDays)
                throw new BusinessRuleException("Thời gian thuê không hợp lệ hoặc vượt giới hạn cho phép");
            if (pickupMethod != "Delivery" && pickupMethod != "AtLocation")
                throw new BusinessRuleException("Cách nhận xe không hợp lệ");
            if (car.PricePerDay <= 0)
                throw new BusinessRuleException("Xe chưa có giá hợp lệ");
            var days = (int)Math.Ceiling((end - start).TotalDays);
            var prices = Enumerable.Range(0, days).Select(i =>
                start.AddDays(i).DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday ? car.WeekendPrice ?? car.PricePerDay : car.PricePerDay).ToList();
            var delivery = pickupMethod == "Delivery" ? _policy.DeliveryFee : 0;
            var total = prices.Sum() + delivery;
            if (total > 1000000000m)
                throw new BusinessRuleException("Giá trị chuyến vượt giới hạn nhận đơn của sàn, vui lòng liên hệ hỗ trợ");
            return new QuoteDto
            {
                TaxNote = _taxNote,
                CarName = car.Brand + " " + car.Model,
                LicensePlate = car.LicensePlate,
                CarPolicies = car.Policies,
                PickupLocation = car.RentalLocation,
                DailyKmLimit = car.DailyKmLimit,
                ExtraKmPrice = car.ExtraKmPrice,
                CarId = car.Id,
                StartDate = start,
                EndDate = end,
                RentalDays = days,
                DailyPrices = prices,
                RentalSubtotal = prices.Sum(),
                DeliveryFee = delivery,
                TotalPrice = total,
                DepositPercent = _policy.DepositPercent,
                DepositRequired = decimal.Ceiling(total * _policy.DepositPercent / 100),
                // Cọc do chủ xe nhận trực tiếp lúc giao xe; "Không cần cọc" thì số tiền bằng 0.
                SecurityDepositRequired = car.DepositMethod == "None" ? 0 : car.SecurityDeposit,
                DepositMethod = string.IsNullOrEmpty(car.DepositMethod) ? "CashAtPickup" : car.DepositMethod,
                InstantBook = car.InstantBook,
                CommissionPercent = _policy.CommissionPercent,
                CommissionAmount = decimal.Round(prices.Sum() * _policy.CommissionPercent / 100, 0),
                NoShowFeePercent = _policy.NoShowFeePercent,
                CancellationFeePercent = _policy.CancellationFeePercent,
                PolicyVersion = _policy.Version,
                ValidUntil = DateTime.UtcNow.AddMinutes(5)
            };
        }
    }
}
