using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public class CarRepository : ICarRepository
    {
        private readonly AppDbContext _context;
        public CarRepository(AppDbContext context)
        {
            _context = context;
        }
        public async Task<List<Car>> GetAllAsync()
        {
            return await _context.Cars.Where(c => c.ListingStatus == "Approved" && c.OwnerUserId != null && _context.HostProfiles.Any(h => h.UserId == c.OwnerUserId && h.Status == "Approved"))
                .Include(c => c.Images)
                .ToListAsync();
        }

        public async Task<Car?> GetByIdAsync(int id)
        {
            return await _context.Cars
                .Include(c => c.Images)
                .FirstOrDefaultAsync(c => c.Id == id);
        }

        public async Task<Car> AddAsync(Car car)
        {
            _context.Cars.Add(car);
            await _context.SaveChangesAsync();
            return car;
        }

        public async Task<Car?> UpdateAsync(int id, Car updatedCar)
        {
            var existingCar = await _context.Cars
                .Include(c => c.Images)
                .FirstOrDefaultAsync(c => c.Id == id);
            if (existingCar == null)
            {
                return null;
            }
            if (existingCar.OwnerUserId != null)
                throw new RentalCars.Api.Services.BusinessRuleException("Xe trên sàn cần được chủ xe cập nhật qua Không gian chủ xe và gửi kiểm duyệt lại");
            existingCar.City = updatedCar.City;
            existingCar.Seats = updatedCar.Seats;
            existingCar.Year = updatedCar.Year;
            existingCar.Transmission = updatedCar.Transmission;
            existingCar.FuelType = updatedCar.FuelType;
            existingCar.DailyKmLimit = updatedCar.DailyKmLimit;
            existingCar.ExtraKmPrice = updatedCar.ExtraKmPrice;
            existingCar.SecurityDeposit = updatedCar.SecurityDeposit;
            existingCar.WeekendPrice = updatedCar.WeekendPrice;
            existingCar.HolidayPrice = updatedCar.HolidayPrice;
            existingCar.LateFeePerHour = updatedCar.LateFeePerHour;
            existingCar.DeliveryEnabled = updatedCar.DeliveryEnabled;
            existingCar.DeliveryFeePerKm = updatedCar.DeliveryFeePerKm;
            existingCar.DeliveryMaxKm = updatedCar.DeliveryMaxKm;
            existingCar.Latitude = updatedCar.Latitude;
            existingCar.Longitude = updatedCar.Longitude;
            existingCar.Brand = updatedCar.Brand;
            existingCar.Model = updatedCar.Model;
            existingCar.PricePerDay = updatedCar.PricePerDay;
            existingCar.LicensePlate = updatedCar.LicensePlate;
            existingCar.Status = updatedCar.Status;
            existingCar.ImageUrl = updatedCar.ImageUrl;
            existingCar.Characteristics = updatedCar.Characteristics;
            existingCar.Description = updatedCar.Description;
            existingCar.Amenities = updatedCar.Amenities;
            existingCar.Policies = updatedCar.Policies;
            existingCar.RentalLocation = updatedCar.RentalLocation;

            if (updatedCar.Images.Count > 0)
            {
                _context.CarImages.RemoveRange(existingCar.Images);
                existingCar.Images = updatedCar.Images;
            }
            await _context.SaveChangesAsync();
            return existingCar;
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var car = await _context.Cars.FirstOrDefaultAsync(c => c.Id == id);
            if (car == null)
            {
                return false;
            }
            if (car.OwnerUserId != null)
                throw new RentalCars.Api.Services.BusinessRuleException("Xe của chủ xe không xóa được, hãy tạm ẩn khỏi sàn");
            if (await _context.Bookings.AnyAsync(b => b.CarId == id))
                throw new RentalCars.Api.Services.BusinessRuleException("Xe đã có lịch sử thuê, hãy chuyển sang trạng thái Unavailable thay vì xóa");
            _context.Cars.Remove(car);
            await _context.SaveChangesAsync();

            return true;
        }
    }
}
