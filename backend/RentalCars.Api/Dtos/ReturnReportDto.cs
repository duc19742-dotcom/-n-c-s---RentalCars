namespace RentalCars.Api.Dtos
{
    public class ReturnReportDto
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public string FuelLevel { get; set; } = string.Empty;
        public string CarCondition { get; set; } = string.Empty;
        public decimal LateFee
        {
            get; set;
        }
        public decimal DamageFee
        {
            get; set;
        }
        public string Note { get; set; } = string.Empty;
        public DateTime CreatedAt
        {
            get; set;
        }

        public string CustomerName { get; set; } = string.Empty;
        public string CarName { get; set; } = string.Empty;
    }
}
