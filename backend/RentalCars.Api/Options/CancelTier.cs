namespace RentalCars.Api.Options
{
    // Hủy khi còn từ HoursBefore giờ trở lên đến giờ nhận xe thì giữ lại FeePercent % tiền giữ chỗ.
    public class CancelTier
    {
        public int HoursBefore
        {
            get; set;
        }
        public decimal FeePercent
        {
            get; set;
        }
    }
}
