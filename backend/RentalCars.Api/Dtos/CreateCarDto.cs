using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateCarDto
    {
        [Required(ErrorMessage = "Brand is required")]
        public string Brand { get; set; } = string.Empty;
        
        [Required(ErrorMessage =  "Model is required")]
        public string Model { get; set; } = string.Empty;
        [Required(ErrorMessage = "License plate is required")]
        public string LicensePlate { get; set; } = string.Empty;

        [Range(1, 100000000, ErrorMessage = "PricePerDay must be greater than 0")]
        public decimal PricePerDay { get; set; }

        [Required(ErrorMessage = "Status is required")]
        public string Status { get; set; } = "Available";

        [Required(ErrorMessage = "ImageUrl is required")]
        public string ImageUrl { get; set; } = string.Empty;
        public List<string> ImageUrls { get; set; } = new();

        public string Characteristics { get; set; } = string.Empty; //Đặc trưng

        public string Description { get; set; } = string.Empty; //Miêu tả

        public string Amenities { get; set; } = string.Empty; //Tiện nghi

        public string Policies { get; set; } = string.Empty; //Chính sách

        public string RentalLocation { get; set; } = string.Empty; //Vị trí
    }
}
