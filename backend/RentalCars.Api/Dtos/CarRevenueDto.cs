namespace RentalCars.Api.Dtos
{
    public class CarRevenueDto
    {
        public int CarId
        {
            get; set;
        }
        public string CarName { get; set; } = "";
        public int CompletedTrips
        {
            get; set;
        }
        public decimal PaidToHost
        {
            get; set;
        }
        public decimal Commission
        {
            get; set;
        }
    }
}
