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

        // Giá của một ngày thuê (tính theo ngày bắt đầu khoảng 24 giờ) và loại ngày: ngày lễ > cuối tuần > ngày thường.
        public static (decimal Price, string Kind) DayPrice(Car car, DateTime day)
        {
            var weekend = day.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;
            var normal = weekend ? car.WeekendPrice ?? car.PricePerDay : car.PricePerDay;
            if (car.HolidayPrice is > 0 && HolidayCalendar.NameOf(day) is { } holiday)
                return (Math.Max(car.HolidayPrice.Value, normal), holiday);
            return (normal, weekend && car.WeekendPrice != null && car.WeekendPrice != car.PricePerDay ? "Weekend" : "Weekday");
        }

        // Mỗi 24 giờ là một ngày. Phần lẻ tính theo giờ như trả trễ, quá vài giờ thì tròn thành một ngày.
        // extension: gia hạn chuyến đang có nên được phép chỉ thêm vài giờ, không bắt buộc tối thiểu một ngày.
        public QuoteDto Calculate(Car car, DateTime start, DateTime end, string pickupMethod, double? deliveryLat = null, double? deliveryLng = null, bool extension = false)
        {
            start = RentalClock.Local(start);
            end = RentalClock.Local(end);
            if (start < RentalClock.VietnamNow || end <= start || (end - start).TotalDays > _policy.MaxRentalDays)
                throw new BusinessRuleException("Thời gian thuê không hợp lệ hoặc vượt giới hạn cho phép");
            if (pickupMethod != "Delivery" && pickupMethod != "AtLocation")
                throw new BusinessRuleException("Cách nhận xe không hợp lệ");
            if (car.PricePerDay <= 0)
                throw new BusinessRuleException("Xe chưa có giá hợp lệ");

            var perHour = car.LateFeePerHour ?? _policy.LateFeePerHour;
            var length = end - start;
            var fullDays = (int)Math.Floor(length.TotalDays);
            var overtime = new OvertimeRule.Charge(0, 0, 0);
            if (fullDays == 0 && !extension)
                fullDays = 1;
            else
                overtime = OvertimeRule.Calculate(length - TimeSpan.FromDays(fullDays), perHour, DayPrice(car, start.AddDays(fullDays)).Price, _policy.LateFullDayAfterHours);
            var days = Enumerable.Range(0, fullDays + overtime.Days).Select(i => DayPrice(car, start.AddDays(i))).ToList();
            var hoursFee = overtime.Hours * perHour;
            var rental = days.Sum(d => d.Price) + hoursFee;

            var (delivery, km) = Delivery(car, pickupMethod, deliveryLat, deliveryLng);
            var total = rental + delivery;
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
                RentalDays = days.Count,
                DailyPrices = days.Select(d => d.Price).ToList(),
                DayKinds = days.Select(d => d.Kind).ToList(),
                ExtraHours = overtime.Hours,
                ExtraHoursFee = hoursFee,
                LateFeePerHour = perHour,
                LateGraceMinutes = _policy.LateGraceMinutes,
                LateFullDayAfterHours = _policy.LateFullDayAfterHours,
                RentalSubtotal = rental,
                DeliveryFee = delivery,
                DeliveryKm = km,
                DeliveryFeePerKm = car.DeliveryFeePerKm ?? _policy.DeliveryFeePerKm,
                TotalPrice = total,
                DepositPercent = _policy.DepositPercent,
                DepositRequired = decimal.Ceiling(total * _policy.DepositPercent / 100),
                // Cọc do chủ xe nhận trực tiếp lúc giao xe; "Không cần cọc" thì số tiền bằng 0.
                SecurityDepositRequired = car.DepositMethod == "None" ? 0 : car.SecurityDeposit,
                DepositMethod = string.IsNullOrEmpty(car.DepositMethod) ? "CashAtPickup" : car.DepositMethod,
                InstantBook = car.InstantBook,
                CommissionPercent = _policy.CommissionPercent,
                CommissionAmount = decimal.Round(rental * _policy.CommissionPercent / 100, 0),
                NoShowFeePercent = _policy.NoShowFeePercent,
                CancellationFeePercent = _policy.CancellationFeePercent,
                FreeCancelMinutes = _policy.FreeCancelMinutes,
                CancelTiers = _policy.EffectiveCancelTiers(),
                PolicyVersion = _policy.Version,
                ValidUntil = DateTime.UtcNow.AddMinutes(5)
            };
        }

        // Phí giao xe theo km từ chỗ xe đến điểm khách chọn. Xe chưa khai báo vị trí thì dùng phí cố định của sàn.
        private (decimal Fee, decimal? Km) Delivery(Car car, string pickupMethod, double? lat, double? lng)
        {
            if (pickupMethod != "Delivery")
                return (0, null);
            if (!car.DeliveryEnabled)
                throw new BusinessRuleException("Xe này không nhận giao tận nơi, vui lòng chọn tự đến nhận xe");
            if (car.Latitude == null || car.Longitude == null)
                return (_policy.DeliveryFee, null);
            if (lat == null || lng == null || !GeoMath.IsValidCoordinate(lat.Value, lng.Value))
                throw new BusinessRuleException("Hãy chọn điểm giao xe trên bản đồ để tính phí giao");
            var km = (decimal)Math.Round(GeoMath.DistanceMeters(car.Latitude.Value, car.Longitude.Value, lat.Value, lng.Value) / 1000 * _policy.RoadFactor, 1);
            var max = car.DeliveryMaxKm ?? _policy.DeliveryMaxKm;
            if (km > max)
                throw new BusinessRuleException($"Chủ xe chỉ giao trong {max} km. Điểm bạn chọn cách khoảng {km:0.#} km, hãy chọn điểm gần hơn hoặc tự đến nhận xe.");
            var perKm = car.DeliveryFeePerKm ?? _policy.DeliveryFeePerKm;
            // Làm tròn đến nghìn đồng cho dễ trả tiền.
            var fee = perKm == 0 ? 0 : Math.Max(_policy.DeliveryMinFee, decimal.Ceiling(km * perKm / 1000) * 1000);
            return (fee, km);
        }
    }
}
