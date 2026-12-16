namespace RentalCars.Api.Dtos
{
    public class ContractDto
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public string ContractNumber { get; set; } = string.Empty;
        public DateTime CreatedAt
        {
            get; set;
        }
        public string Terms { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;

        public string CustomerName { get; set; } = string.Empty;
        public string CarName { get; set; } = string.Empty;
    }
}
