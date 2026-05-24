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
            return await _context.Cars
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
            _context.Cars.Remove(car);
            await _context.SaveChangesAsync();

            return true;
        }
    }
}
