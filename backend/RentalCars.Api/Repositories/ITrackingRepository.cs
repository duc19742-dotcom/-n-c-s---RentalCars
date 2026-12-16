using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface ITrackingRepository
    {
        Task<Booking?> BookingAsync(int bookingId);
        Task<Car?> CarAsync(int carId);
        Task<TrackingSession?> SessionAsync(int sessionId);
        Task<TrackingSession?> ActiveSessionAsync(int bookingId, int deviceUserId);
        Task<List<TrackingSession>> SessionsAsync(int bookingId);
        Task<List<TrackingSession>> ActiveSessionsAsync();
        Task<Dictionary<int, string>> BookingStatusesAsync(IReadOnlyCollection<int> bookingIds);
        Task<Dictionary<int, int?>> BookingHostsAsync(IReadOnlyCollection<int> bookingIds);
        Task<CarGeofence?> GeofenceAsync(int carId);
        void AddGeofence(CarGeofence geofence);
        Task<HashSet<DateTime>> ExistingTimestampsAsync(int sessionId, DateTime from, DateTime to);
        void AddSession(TrackingSession session);
        void AddPoints(IEnumerable<TrackingPoint> points);
        void AddAlert(TrackingAlert alert);
        void AddEvent(int bookingId, int? actorUserId, string action, string description);
        void Notify(int userId, int bookingId, string message);
        Task<List<TrackingPoint>> NewPointsAsync(int bookingId, long sinceId, int take);
        Task<List<TrackingPoint>> RoutePointsAsync(int bookingId, DateTime? from, DateTime? to, int take);
        Task<List<CarGeofence>> GeofencesAsync(IReadOnlyCollection<int> carIds);
        Task<List<TrackingAlert>> AlertsAsync(int? bookingId, int? hostUserId, bool openOnly, int take);
        Task<TrackingAlert?> AlertAsync(int id);
        Task<List<FleetRow>> FleetAsync(int? hostUserId);
        Task<List<Car>> HostCarsAsync(int? hostUserId);
        Task<int> PurgePointsAsync(DateTime endedBefore);
        Task SaveAsync();
    }

    public record FleetRow(TrackingSession Session, int BookingId, string BookingStatus, int CustomerId, string CustomerName, int? HostUserId,
        string Car, string LicensePlate);
}
