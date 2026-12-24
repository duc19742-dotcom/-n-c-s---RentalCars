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
        private readonly RentalCars.Api.Repositories.IHostRepository _hosts;
        private readonly IWebHostEnvironment _environment;
        private readonly ICarSearchService _search;

        public CarsController(ICarService carService, IWebHostEnvironment environment, RentalCars.Api.Repositories.IHostRepository hosts, ICarSearchService search)
        {
            _carService = carService;
            _hosts = hosts;
            _search = search;
            _environment = environment;
        }

        // Danh mục đầy đủ (có biển số, địa chỉ) chỉ dành cho nhân viên sàn; khách dùng /api/car-search.
        [Authorize(Roles = "Admin,Employee")]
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

            if (car == null || car.ListingStatus != "Approved" && !User.IsInRole("Admin") && !(User.Identity?.IsAuthenticated == true && car.OwnerUserId?.ToString() == User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value))
            {
                return NotFound(new
                {
                    message = "Car not found"
                });
            }
            // Chủ xe và quản trị xem bản đầy đủ; người khác chỉ nhận thông tin công khai, không có biển số và địa chỉ chính xác.
            if (User.IsInRole("Admin") || car.OwnerUserId?.ToString() == User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value)
                return Ok(car);
            var detail = await _search.DetailAsync(id);
            return detail == null ? NotFound(new { message = "Xe này không tồn tại hoặc đã ngừng cho thuê" }) : Ok(detail);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> CreateCar(CreateCarDto createCarDto)
        {
            var car = new Car
            {
                City = createCarDto.City,
                Seats = createCarDto.Seats,
                Year = createCarDto.Year,
                Transmission = createCarDto.Transmission,
                FuelType = createCarDto.FuelType,
                DailyKmLimit = createCarDto.DailyKmLimit,
                ExtraKmPrice = createCarDto.ExtraKmPrice,
                SecurityDeposit = createCarDto.SecurityDeposit,
                InstantBook = createCarDto.InstantBook,
                DepositMethod = createCarDto.DepositMethod,
                WeekendPrice = createCarDto.WeekendPrice,
                HolidayPrice = createCarDto.HolidayPrice,
                LateFeePerHour = createCarDto.LateFeePerHour,
                DeliveryEnabled = createCarDto.DeliveryEnabled,
                DeliveryFeePerKm = createCarDto.DeliveryFeePerKm,
                DeliveryMaxKm = createCarDto.DeliveryMaxKm,
                Latitude = createCarDto.Latitude,
                Longitude = createCarDto.Longitude,
                Brand = createCarDto.Brand,
                Model = createCarDto.Model,
                PricePerDay = createCarDto.PricePerDay,
                LicensePlate = createCarDto.LicensePlate.Trim().ToUpperInvariant(),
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
            return CreatedAtAction(nameof(GetCarById), new
            {
                id = createdCar.Id
            }, createdCar);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateCar(int id, UpdateCarDto updateCarDto)
        {
            var updatedCar = new Car
            {
                City = updateCarDto.City,
                Seats = updateCarDto.Seats,
                Year = updateCarDto.Year,
                Transmission = updateCarDto.Transmission,
                FuelType = updateCarDto.FuelType,
                DailyKmLimit = updateCarDto.DailyKmLimit,
                ExtraKmPrice = updateCarDto.ExtraKmPrice,
                SecurityDeposit = updateCarDto.SecurityDeposit,
                WeekendPrice = updateCarDto.WeekendPrice,
                HolidayPrice = updateCarDto.HolidayPrice,
                LateFeePerHour = updateCarDto.LateFeePerHour,
                DeliveryEnabled = updateCarDto.DeliveryEnabled,
                DeliveryFeePerKm = updateCarDto.DeliveryFeePerKm,
                DeliveryMaxKm = updateCarDto.DeliveryMaxKm,
                Latitude = updateCarDto.Latitude,
                Longitude = updateCarDto.Longitude,
                Brand = updateCarDto.Brand,
                Model = updateCarDto.Model,
                PricePerDay = updateCarDto.PricePerDay,
                LicensePlate = updateCarDto.LicensePlate.Trim().ToUpperInvariant(),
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
                return NotFound(new
                {
                    message = " Car not found"
                });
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
                return NotFound(new
                {
                    message = "Car not found"
                });
            }
            return Ok(new
            {
                message = "Car deleted successfully"
            });
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}/image")]
        public async Task<IActionResult> DeleteCarImage(int id)
        {
            var car = await _carService.GetCarByIdAsync(id);

            if (car == null)
            {
                return NotFound(new
                {
                    message = "Car not found"
                });
            }

            if (string.IsNullOrWhiteSpace(car.ImageUrl))
            {
                return BadRequest(new
                {
                    message = "Car does not have an image"
                });
            }

            if (car.OwnerUserId != null)
                return BadRequest(new
                {
                    message = "Chủ xe quản lý ảnh trong Không gian chủ xe"
                });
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
