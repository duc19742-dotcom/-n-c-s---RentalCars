namespace RentalCars.Api.Dtos
{
    public class RevenueReportDto
    {
        public decimal PaidToHosts
        {
            get; set;
        }
        public decimal RecognizedCommission
        {
            get; set;
        }
        public int PendingPayouts
        {
            get; set;
        }
        public decimal PendingAmount
        {
            get; set;
        }
        public int CompletedTrips
        {
            get; set;
        }
        public List<CarRevenueDto> Cars { get; set; } = [];
    }
}
