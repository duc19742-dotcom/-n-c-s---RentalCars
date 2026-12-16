namespace RentalCars.Api.Services
{
    // Lịch nhận/trả dùng giờ Việt Nam; dấu thời gian xử lý và hết hạn dùng UTC.
    public static class RentalClock
    {
        public static DateTime VietnamNow => DateTime.UtcNow.AddHours(7);
        public static DateTime Local(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Unspecified);
    }
}
