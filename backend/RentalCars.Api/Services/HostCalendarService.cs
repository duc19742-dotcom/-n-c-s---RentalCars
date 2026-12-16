using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class HostCalendarService : IHostCalendarService
    {
        private readonly IHostCalendarRepository _repository;
        private readonly IHostRepository _hosts;
        public HostCalendarService(IHostCalendarRepository repository, IHostRepository hosts)
        {
            _repository = repository;
            _hosts = hosts;
        }
        public async Task<object> ListAsync(int carId, int userId, bool isAdmin)
        {
            var car = await _hosts.CarAsync(carId);
            if (car == null || !isAdmin && car.OwnerUserId != userId)
                throw new BusinessRuleException("Xe không thuộc quyền quản lý");
            return await _repository.ListAsync(carId);
        }
        public Task AddAsync(int carId, int userId, bool isAdmin, CalendarBlockDto dto)
        {
            if (dto.EndDate <= dto.StartDate || dto.StartDate < RentalClock.VietnamNow)
                throw new BusinessRuleException("Khoảng thời gian chặn không hợp lệ");
            return _repository.AddAsync(new CarAvailabilityBlock { CarId = carId, StartDate = RentalClock.Local(dto.StartDate), EndDate = RentalClock.Local(dto.EndDate), Reason = dto.Reason, CreatedByUserId = userId }, userId, isAdmin);
        }
        public Task RemoveAsync(int id, int userId, bool isAdmin) => _repository.RemoveAsync(id, userId, isAdmin);
    }
}
