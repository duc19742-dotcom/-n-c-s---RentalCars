using System.Globalization;
namespace RentalCars.Api.Services
{
    // Ngày lễ Việt Nam dùng để áp giá ngày lễ. Trả về tên dịp lễ hoặc null nếu là ngày thường.
    public static class HolidayCalendar
    {
        private static readonly ChineseLunisolarCalendar Lunar = new();
        // Âm lịch Việt Nam (UTC+7) đôi khi lệch một ngày so với lịch Trung Quốc (UTC+8) mà .NET dùng.
        private static readonly Dictionary<int, DateTime> TetOverrides = new() { [2030] = new DateTime(2030, 2, 2) };

        public static DateTime Tet(int year) => TetOverrides.TryGetValue(year, out var tet) ? tet : Lunar.ToDateTime(year, 1, 1, 0, 0, 0, 0);

        // Giỗ Tổ Hùng Vương: mùng 10 tháng 3 âm lịch, có tính năm nhuận.
        public static DateTime HungKings(int year)
        {
            var leap = Lunar.GetLeapMonth(year);
            var month = leap > 0 && leap <= 3 ? 4 : 3;
            return Lunar.ToDateTime(year, month, 10, 0, 0, 0, 0);
        }

        public static string? NameOf(DateTime date)
        {
            var day = date.Date;
            if (day.Month == 1 && day.Day == 1)
                return "Tết Dương lịch";
            // Nghỉ Tết: từ 28 tháng Chạp đến hết mùng 5.
            var tet = Tet(day.Year);
            if (day >= tet.AddDays(-2) && day <= tet.AddDays(4))
                return "Tết Nguyên đán";
            if (day == HungKings(day.Year))
                return "Giỗ Tổ Hùng Vương";
            if (day.Month == 4 && day.Day == 30 || day.Month == 5 && day.Day == 1)
                return "Lễ 30/4 - 1/5";
            if (day.Month == 9 && day.Day is 1 or 2)
                return "Quốc khánh";
            return null;
        }
    }
}
