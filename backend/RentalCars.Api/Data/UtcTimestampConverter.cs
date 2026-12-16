using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
namespace RentalCars.Api.Data
{
    // SQL Server datetime2 không lưu Kind. Gắn UTC lại khi đọc các dấu thời gian xử lý,
    // để JSON có hậu tố Z; không áp dụng cho lịch nhận/trả và ngày sinh/ngày hết hạn.
    public class UtcTimestampConverter : ValueConverter<DateTime, DateTime>
    {
        public UtcTimestampConverter() : base(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc)) { }
    }
}
