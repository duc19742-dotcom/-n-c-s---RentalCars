namespace RentalCars.Api.Models
{
    public class Car
    {
        public int Id { get; set; }
        public string Brand { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
        public string LicensePlate { get; set; } = string.Empty; // Biển số

        public decimal PricePerDay { get; set; }
        public string Status { get; set; } = "Available";
        public string ImageUrl { get; set; } = string.Empty;
        public ICollection<CarImage> Images { get; set; } = new List<CarImage>();
        public string Characteristics { get; set; } = string.Empty; //Đặc trưng
        public string Description { get; set; } = string.Empty; // Miêu tả
        public string Amenities { get; set; } = string.Empty; //Tiện nghi
        public string Policies { get; set; } = string.Empty; // Chính sách
        public string RentalLocation { get; set; } = string.Empty; // Vị trí
    }
}
