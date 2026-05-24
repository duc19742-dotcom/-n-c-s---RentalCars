using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Services;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using Microsoft.AspNetCore.Authorization;
using System.IO;

namespace RentalCars.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class CarsController : ControllerBase
    {
        private readonly ICarService _carService;
        private readonly IWebHostEnvironment _environment;

        public CarsController(ICarService carService, IWebHostEnvironment environment)
        {
            _carService = carService;
            _environment = environment;
        }

        [AllowAnonymous]
        [HttpGet]
        public async Task<IActionResult> GetAllCars()
        {
            var cars = await _carService.GetAllCarsAsync();

            return Ok(cars);
        }

        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<IActionResult> GetCarById(int id)
        {
            var car = await _carService.GetCarByIdAsync(id);

            if (car == null)
            {
                return NotFound(new {message = "Car not found"});
            }
            return Ok(car);
        }
        
        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> CreateCar(CreateCarDto createCarDto)
        {
            var car = new Car
            {
                Brand = createCarDto.Brand,
                Model = createCarDto.Model,
                PricePerDay = createCarDto.PricePerDay,
                LicensePlate = createCarDto.LicensePlate,
                Status = createCarDto.Status,
                ImageUrl = createCarDto.ImageUrls.FirstOrDefault() ?? createCarDto.ImageUrl,
                Characteristics = createCarDto.Characteristics, //Đặc trưng
                Description = createCarDto.Description, //Sự miêu tả
                Amenities = createCarDto.Amenities, //Tiện nghi
                Policies = createCarDto.Policies, //Chính sách
                RentalLocation = createCarDto.RentalLocation,
                 //Vị trí
                Images = createCarDto.ImageUrls
                    .Select((url, index) => new CarImage
                    {
                        ImageUrl = url,
                        IsCover = index == 0,
                        SortOrder = index
                    })
                    .ToList()
            };
            
            
            var createdCar = await _carService.AddCarAsync(car);
            return CreatedAtAction(nameof(GetCarById), new {id = createdCar.Id}, createdCar);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateCar(int id, UpdateCarDto updateCarDto)
        {
            var updatedCar = new Car
            {
                Brand = updateCarDto.Brand,
                Model = updateCarDto.Model,
                PricePerDay = updateCarDto.PricePerDay,
                LicensePlate = updateCarDto.LicensePlate,
                Status = updateCarDto.Status,
                ImageUrl = updateCarDto.ImageUrls.FirstOrDefault() ?? updateCarDto.ImageUrl,
                Characteristics = updateCarDto.Characteristics, //Đặc trưng
                Description = updateCarDto.Description, //Sự miêu tả
                Amenities = updateCarDto.Amenities, //Tiện nghi
                Policies = updateCarDto.Policies, //chính sách
                RentalLocation = updateCarDto.RentalLocation, //vị trí
                Images = updateCarDto.ImageUrls
                    .Select((url, index) => new CarImage
                    {
                        ImageUrl = url,
                        IsCover = index == 0,
                        SortOrder = index
                    })
                    .ToList()
            };

            var result = await _carService.UpdateCarAsync(id, updatedCar);
            if (result == null)
            {
                return NotFound(new { message = " Car not found"});
            }
            return Ok(result);
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteCar(int id)
        {
            var deleted = await _carService.DeleteCarAsync(id);
            if (!deleted)
            {
                return NotFound(new { message = "Car not found"});
            }
            return Ok(new {  message = "Car deleted successfully"});
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}/image")]
        public async Task<IActionResult> DeleteCarImage(int id)
        {
            var car = await _carService.GetCarByIdAsync(id);

            if (car == null)
            {
                return NotFound(new { message = "Car not found" });
            }

            if (string.IsNullOrWhiteSpace(car.ImageUrl))
            {
                return BadRequest(new { message = "Car does not have an image" });
            }

            DeleteLocalUploadFile(car.ImageUrl);

            car.ImageUrl = string.Empty;
            var updatedCar = await _carService.UpdateCarAsync(id, car);

            return Ok(new
            {
                message = "Car image deleted successfully",
                car = updatedCar
            });
        }

        private void DeleteLocalUploadFile(string imageUrl)
        {
            try
            {
                var uploadsRoot = Path.Combine(_environment.WebRootPath, "uploads");
                var uploadsRootFullPath = Path.GetFullPath(uploadsRoot);

                if (!Uri.TryCreate(imageUrl, UriKind.Absolute, out var imageUri))
                {
                    return;
                }

                var fileName = Path.GetFileName(imageUri.LocalPath);

                if (string.IsNullOrWhiteSpace(fileName))
                {
                    return;
                }

                var filePath = Path.Combine(uploadsRoot, fileName);
                var fileFullPath = Path.GetFullPath(filePath);

                if (!fileFullPath.StartsWith(uploadsRootFullPath, StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }

                if (System.IO.File.Exists(fileFullPath))
                {
                    System.IO.File.Delete(fileFullPath);
                }
            }
            catch
            {
                // If file deletion fails, we still allow the request to continue.
            }
        }
    }
}
