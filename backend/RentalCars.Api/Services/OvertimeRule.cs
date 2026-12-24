namespace RentalCars.Api.Services
{
    // Một cách tính chung cho phần lẻ khi đặt xe, khi gia hạn và khi trả trễ:
    // tính theo giờ, nhưng nếu quá số giờ cho phép hoặc tiền giờ đã bằng một ngày thì tính trọn ngày.
    public static class OvertimeRule
    {
        public readonly record struct Charge(int Days, int Hours, decimal Amount);

        public static Charge Calculate(TimeSpan over, decimal perHour, decimal dayPrice, int fullDayAfterHours)
        {
            if (over <= TimeSpan.Zero)
                return new Charge(0, 0, 0);
            var days = (int)Math.Floor(over.TotalDays);
            var rest = over - TimeSpan.FromDays(days);
            var hours = (int)Math.Ceiling(Math.Round(rest.TotalHours, 4));
            if (hours > fullDayAfterHours || hours > 0 && (perHour <= 0 || hours * perHour >= dayPrice))
            {
                days++;
                hours = 0;
            }
            return new Charge(days, hours, days * dayPrice + hours * perHour);
        }

        // Phí trả trễ: trong thời gian ân hạn thì miễn phí.
        public static Charge Late(DateTime due, DateTime actual, decimal perHour, decimal dayPrice, int graceMinutes, int fullDayAfterHours)
            => actual <= due.AddMinutes(graceMinutes) ? new Charge(0, 0, 0) : Calculate(actual - due, perHour, dayPrice, fullDayAfterHours);
    }
}
