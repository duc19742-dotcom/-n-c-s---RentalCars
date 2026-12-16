using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public class TrackingRepository : ITrackingRepository
    {
        private readonly AppDbContext _context;
        public TrackingRepository(AppDbContext context)
        {
            _context = context;
        }

        public Task<Booking?> BookingAsync(int bookingId) => _context.Bookings.AsNoTracking()
            .Include(b => b.Car).Include(b => b.User).Include(b => b.HandoverReport).Include(b => b.ReturnReport)
            .FirstOrDefaultAsync(b => b.Id == bookingId);

        public Task<Car?> CarAsync(int carId) => _context.Cars.AsNoTracking().FirstOrDefaultAsync(c => c.Id == carId);

        public Task<TrackingSession?> SessionAsync(int sessionId) => _context.TrackingSessions.FirstOrDefaultAsync(s => s.Id == sessionId);

        public Task<TrackingSession?> ActiveSessionAsync(int bookingId, int deviceUserId)
            => _context.TrackingSessions.FirstOrDefaultAsync(s => s.BookingId == bookingId && s.DeviceUserId == deviceUserId && s.Status == "Active");

        public Task<List<TrackingSession>> SessionsAsync(int bookingId)
            => _context.TrackingSessions.AsNoTracking().Where(s => s.BookingId == bookingId).OrderByDescending(s => s.Id).ToListAsync();

        public Task<List<TrackingSession>> ActiveSessionsAsync() => _context.TrackingSessions.Where(s => s.Status == "Active").ToListAsync();

        public Task<Dictionary<int, string>> BookingStatusesAsync(IReadOnlyCollection<int> bookingIds)
            => _context.Bookings.Where(b => bookingIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.Status);

        public Task<Dictionary<int, int?>> BookingHostsAsync(IReadOnlyCollection<int> bookingIds)
            => _context.Bookings.Where(b => bookingIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.HostUserId);

        public Task<CarGeofence?> GeofenceAsync(int carId) => _context.CarGeofences.FirstOrDefaultAsync(g => g.CarId == carId);

        public void AddGeofence(CarGeofence geofence) => _context.CarGeofences.Add(geofence);

        public async Task<HashSet<DateTime>> ExistingTimestampsAsync(int sessionId, DateTime from, DateTime to)
            => (await _context.TrackingPoints.Where(p => p.SessionId == sessionId && p.RecordedAt >= from && p.RecordedAt <= to)
                .Select(p => p.RecordedAt).ToListAsync()).ToHashSet();

        public void AddSession(TrackingSession session) => _context.TrackingSessions.Add(session);

        public void AddPoints(IEnumerable<TrackingPoint> points) => _context.TrackingPoints.AddRange(points);

        public void AddAlert(TrackingAlert alert) => _context.TrackingAlerts.Add(alert);

        public void AddEvent(int bookingId, int? actorUserId, string action, string description)
            => _context.BookingEvents.Add(new BookingEvent { BookingId = bookingId, ActorUserId = actorUserId, Action = action, Description = description });

        public void Notify(int userId, int bookingId, string message)
            => _context.UserNotifications.Add(new UserNotification { UserId = userId, BookingId = bookingId, Message = message });

        // Theo Id để lần hỏi sau (sinceId) không bỏ sót điểm gửi bù đến muộn.
        public Task<List<TrackingPoint>> NewPointsAsync(int bookingId, long sinceId, int take)
            => _context.TrackingPoints.AsNoTracking().Where(p => p.BookingId == bookingId && p.Id > sinceId)
                .OrderBy(p => p.Id).Take(take).ToListAsync();

        public Task<List<TrackingPoint>> RoutePointsAsync(int bookingId, DateTime? from, DateTime? to, int take)
            => _context.TrackingPoints.AsNoTracking()
                .Where(p => p.BookingId == bookingId && (from == null || p.RecordedAt >= from) && (to == null || p.RecordedAt <= to))
                .OrderBy(p => p.RecordedAt).ThenBy(p => p.Id).Take(take).ToListAsync();

        public Task<List<CarGeofence>> GeofencesAsync(IReadOnlyCollection<int> carIds)
            => _context.CarGeofences.AsNoTracking().Where(g => carIds.Contains(g.CarId)).ToListAsync();

        public Task<List<TrackingAlert>> AlertsAsync(int? bookingId, int? hostUserId, bool openOnly, int take)
        {
            var query = _context.TrackingAlerts.AsNoTracking().Where(a => (bookingId == null || a.BookingId == bookingId) && (!openOnly || a.AcknowledgedAt == null));
            if (hostUserId.HasValue)
                query = query.Where(a => _context.Bookings.Any(b => b.Id == a.BookingId && b.HostUserId == hostUserId));
            return query.OrderByDescending(a => a.Id).Take(take).ToListAsync();
        }

        public Task<TrackingAlert?> AlertAsync(int id) => _context.TrackingAlerts.FirstOrDefaultAsync(a => a.Id == id);

        public Task<List<FleetRow>> FleetAsync(int? hostUserId)
            => (from s in _context.TrackingSessions.AsNoTracking()
                join b in _context.Bookings on s.BookingId equals b.Id
                join c in _context.Cars on b.CarId equals c.Id
                join u in _context.Users on b.UserId equals u.Id
                where s.Status == "Active" && (hostUserId == null || b.HostUserId == hostUserId)
                orderby s.LastSeenAt descending
                select new FleetRow(s, b.Id, b.Status, b.UserId, u.FullName, b.HostUserId, c.Brand + " " + c.Model, c.LicensePlate)).ToListAsync();

        public Task<List<Car>> HostCarsAsync(int? hostUserId)
            => _context.Cars.AsNoTracking().Where(c => c.OwnerUserId != null && (hostUserId == null || c.OwnerUserId == hostUserId))
                .OrderBy(c => c.Id).Take(500).ToListAsync();

        // Xóa điểm GPS của các phiên đã kết thúc quá hạn lưu; giữ lại phiên, quãng đường tổng và cảnh báo.
        public Task<int> PurgePointsAsync(DateTime endedBefore)
            => _context.TrackingPoints.Where(p => _context.TrackingSessions.Any(s => s.Id == p.SessionId && s.Status == "Stopped" && s.EndedAt < endedBefore))
                .ExecuteDeleteAsync();

        public Task SaveAsync() => _context.SaveChangesAsync();
    }
}
