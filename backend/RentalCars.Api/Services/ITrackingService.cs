using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface ITrackingService
    {
        Task<object> StartAsync(int bookingId, int userId, StartTrackingDto dto);
        Task<object> IngestAsync(int sessionId, int userId, TrackingPointBatchDto dto);
        Task StopAsync(int sessionId, int userId, bool isStaff, StopTrackingDto dto);
        Task<object> LiveAsync(int bookingId, int userId, bool isStaff, long sinceId);
        Task<object> RouteAsync(int bookingId, int userId, bool isStaff, DateTime? from, DateTime? to);
        Task<object> FleetAsync(int userId, bool isStaff);
        Task<object> AlertsAsync(int userId, bool isStaff, bool openOnly);
        Task AcknowledgeAsync(int alertId, int userId, bool isStaff);
        Task<object?> GeofenceAsync(int carId, int userId, bool isStaff);
        Task SaveGeofenceAsync(int carId, int userId, bool isStaff, CarGeofenceDto dto);
        Task<int> MonitorAsync();
        Task<int> PurgeAsync();
    }
}
