using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    // Luồng: điện thoại trên xe (tracker.html) bật chia sẻ → gửi lô điểm GPS → server lọc nhiễu, cộng quãng đường,
    // kiểm tra vùng theo dõi → bản đồ (tracking.html, fleet-map.html) hỏi điểm mới. Worker phát hiện mất kết nối.
    public class TrackingService : ITrackingService
    {
        // Chỉ theo dõi từ lúc bàn giao tới khi khách xác nhận trả xe.
        public static readonly string[] SharableStatuses = ["AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation"];
        private const int MaxRoutePoints = 200_000, MaxDisplayPoints = 4_000, MaxLivePoints = 1_000;

        private readonly ITrackingRepository _repository;
        private readonly TrackingOptions _options;
        public TrackingService(ITrackingRepository repository, IOptions<TrackingOptions> options)
        {
            _repository = repository;
            _options = options.Value;
        }

        public async Task<object> StartAsync(int bookingId, int userId, StartTrackingDto dto)
        {
            EnsureEnabled();
            var booking = await _repository.BookingAsync(bookingId) ?? throw new BusinessRuleException("Không tìm thấy chuyến");
            if (userId != booking.UserId && userId != booking.HostUserId)
                throw new BusinessRuleException("Chỉ khách thuê hoặc chủ xe của chuyến được chia sẻ vị trí");
            if (!dto.Consent)
                throw new BusinessRuleException("Cần đồng ý chia sẻ vị trí của điện thoại trong thời gian chuyến");
            if (!SharableStatuses.Contains(booking.Status))
                throw new BusinessRuleException("Chỉ chia sẻ vị trí khi chuyến đang diễn ra (từ bàn giao đến khi trả xe)");
            var role = userId == booking.UserId ? "khách thuê" : "chủ xe";
            var session = await _repository.ActiveSessionAsync(bookingId, userId);
            if (session == null)
            {
                session = new TrackingSession
                {
                    BookingId = bookingId, CarId = booking.CarId, DeviceUserId = userId, ConsentAt = DateTime.UtcNow, StartedAt = DateTime.UtcNow,
                    DeviceLabel = string.IsNullOrWhiteSpace(dto.DeviceLabel) ? "Điện thoại " + role : dto.DeviceLabel.Trim()
                };
                _repository.AddSession(session);
                _repository.AddEvent(bookingId, userId, "TrackingStarted", $"Bắt đầu chia sẻ vị trí từ điện thoại của {role}");
                // Minh bạch với bên còn lại: luôn báo khi xe bắt đầu bị theo dõi.
                var other = userId == booking.UserId ? booking.HostUserId : booking.UserId;
                if (other.HasValue)
                    _repository.Notify(other.Value, bookingId, $"Chuyến #{bookingId}: {role} đã bật chia sẻ vị trí xe {booking.Car.LicensePlate}.");
            }
            else if (!string.IsNullOrWhiteSpace(dto.DeviceLabel))
                session.DeviceLabel = dto.DeviceLabel.Trim();
            await _repository.SaveAsync();
            return new
            {
                sessionId = session.Id, sendIntervalSeconds = _options.SendIntervalSeconds, maxPointsPerRequest = _options.MaxPointsPerRequest,
                car = $"{booking.Car.Brand} {booking.Car.Model} · {booking.Car.LicensePlate}"
            };
        }

        public async Task<object> IngestAsync(int sessionId, int userId, TrackingPointBatchDto dto)
        {
            EnsureEnabled();
            var session = await _repository.SessionAsync(sessionId) ?? throw new BusinessRuleException("Không tìm thấy phiên chia sẻ");
            if (session.DeviceUserId != userId)
                throw new BusinessRuleException("Phiên chia sẻ thuộc thiết bị khác");
            if (session.Status != "Active")
                throw new BusinessRuleException("Phiên chia sẻ đã dừng");
            var booking = await _repository.BookingAsync(session.BookingId) ?? throw new BusinessRuleException("Không tìm thấy chuyến");
            var now = DateTime.UtcNow;
            if (!SharableStatuses.Contains(booking.Status))
            {
                Stop(session, now, "Chuyến đã kết thúc");
                await _repository.SaveAsync();
                throw new BusinessRuleException("Chuyến không còn diễn ra; đã dừng chia sẻ vị trí");
            }
            var candidates = dto.Points.Take(_options.MaxPointsPerRequest)
                .Select(p => new { p, at = p.RecordedAt.UtcDateTime })
                .Where(x => GeoMath.IsValidCoordinate(x.p.Latitude, x.p.Longitude) && x.at <= now.AddMinutes(2) && x.at >= session.StartedAt.AddMinutes(-5))
                .OrderBy(x => x.at).ToList();
            var accepted = 0;
            if (candidates.Count > 0)
            {
                var existing = await _repository.ExistingTimestampsAsync(session.Id, candidates[0].at, candidates[^1].at);
                var geofence = await _repository.GeofenceAsync(session.CarId);
                RoutePoint? previous = session.LastPointAt.HasValue && session.LastLatitude.HasValue && session.LastLongitude.HasValue
                    ? new RoutePoint(session.LastLatitude.Value, session.LastLongitude.Value, session.LastAccuracyMeters, session.LastPointAt.Value)
                    : null;
                var points = new List<TrackingPoint>();
                foreach (var x in candidates)
                {
                    if (!existing.Add(x.at))
                        continue;
                    var point = new TrackingPoint
                    {
                        SessionId = session.Id, BookingId = session.BookingId, Latitude = x.p.Latitude, Longitude = x.p.Longitude,
                        AccuracyMeters = x.p.Accuracy, SpeedKmh = x.p.Speed * 3.6, Heading = x.p.Heading, RecordedAt = x.at, ReceivedAt = now
                    };
                    points.Add(point);
                    var current = new RoutePoint(point.Latitude, point.Longitude, point.AccuracyMeters, point.RecordedAt);
                    var decision = GeoMath.Evaluate(previous, current, _options);
                    if (!decision.Accepted)
                        continue;
                    if (previous != null && decision.Meters > 0)
                    {
                        session.DistanceMeters += decision.Meters;
                        point.SpeedKmh ??= decision.Meters / (current.RecordedAt - previous.RecordedAt).TotalSeconds * 3.6;
                    }
                    session.LastLatitude = point.Latitude;
                    session.LastLongitude = point.Longitude;
                    session.LastAccuracyMeters = point.AccuracyMeters;
                    session.LastPointAt = point.RecordedAt;
                    session.LastSpeedKmh = point.SpeedKmh;
                    previous = current;
                    if (geofence is { IsEnabled: true })
                        CheckGeofence(session, booking, geofence, point);
                }
                _repository.AddPoints(points);
                accepted = points.Count;
                session.PointCount += accepted;
            }
            if (session.IsConnectionLost)
            {
                var gap = now - (session.LastSeenAt ?? session.StartedAt);
                session.IsConnectionLost = false;
                _repository.AddAlert(new TrackingAlert
                {
                    BookingId = session.BookingId, SessionId = session.Id, CarId = session.CarId, Kind = "Reconnected",
                    Message = $"Đã kết nối lại sau {FormatDuration(gap)} mất tín hiệu", Latitude = session.LastLatitude, Longitude = session.LastLongitude
                });
            }
            session.LastSeenAt = now;
            await _repository.SaveAsync();
            return new
            {
                accepted, distanceKm = Math.Round(session.DistanceMeters / 1000, 2), outOfZone = session.IsOutOfZone, lastPointAt = session.LastPointAt
            };
        }

        public async Task StopAsync(int sessionId, int userId, bool isStaff, StopTrackingDto dto)
        {
            var session = await _repository.SessionAsync(sessionId) ?? throw new BusinessRuleException("Không tìm thấy phiên chia sẻ");
            var booking = await _repository.BookingAsync(session.BookingId) ?? throw new BusinessRuleException("Không tìm thấy chuyến");
            if (session.DeviceUserId != userId && !isStaff)
                throw new BusinessRuleException("Chỉ thiết bị đang chia sẻ hoặc nhân viên được dừng phiên");
            if (session.Status != "Active")
                return;
            var reason = string.IsNullOrWhiteSpace(dto.Reason) ? "Người dùng dừng chia sẻ" : dto.Reason.Trim();
            Stop(session, DateTime.UtcNow, reason);
            _repository.AddEvent(session.BookingId, userId, "TrackingStopped", "Dừng chia sẻ vị trí: " + reason);
            // Khách tự tắt chia sẻ khi chuyến còn chạy là thông tin chủ xe cần biết.
            if (SharableStatuses.Contains(booking.Status) && session.DeviceUserId == booking.UserId)
            {
                _repository.AddAlert(new TrackingAlert
                {
                    BookingId = session.BookingId, SessionId = session.Id, CarId = session.CarId, Kind = "SharingStopped",
                    Message = "Khách đã dừng chia sẻ vị trí khi chuyến còn diễn ra: " + reason, Latitude = session.LastLatitude, Longitude = session.LastLongitude
                });
                if (booking.HostUserId.HasValue)
                    _repository.Notify(booking.HostUserId.Value, booking.Id, $"Chuyến #{booking.Id}: khách đã dừng chia sẻ vị trí xe.");
            }
            await _repository.SaveAsync();
        }

        public async Task<object> LiveAsync(int bookingId, int userId, bool isStaff, long sinceId)
        {
            var booking = await ReadableBookingAsync(bookingId, userId, isStaff);
            var sessions = await _repository.SessionsAsync(bookingId);
            var points = await _repository.NewPointsAsync(bookingId, sinceId, MaxLivePoints);
            var geofence = await _repository.GeofenceAsync(booking.CarId);
            var alerts = await _repository.AlertsAsync(bookingId, null, false, 50);
            return new
            {
                booking = new
                {
                    booking.Id, booking.Status, booking.StartDate, booking.EndDate, booking.UserId, booking.HostUserId, booking.CarId,
                    customerName = booking.User.FullName,
                    car = new
                    {
                        booking.Car.Brand, booking.Car.Model, booking.Car.LicensePlate
                    }
                },
                sessions = sessions.Select(s => MapSession(s, booking)),
                points = points.Select(MapPoint),
                hasMore = points.Count == MaxLivePoints,
                geofence = MapGeofence(geofence),
                alerts,
                settings = new
                {
                    _options.SendIntervalSeconds, _options.ConnectionLostMinutes
                },
                canShare = (userId == booking.UserId || userId == booking.HostUserId) && SharableStatuses.Contains(booking.Status),
                canEditGeofence = isStaff || userId == booking.HostUserId,
                canAcknowledge = isStaff || userId == booking.HostUserId
            };
        }

        public async Task<object> RouteAsync(int bookingId, int userId, bool isStaff, DateTime? from, DateTime? to)
        {
            var booking = await ReadableBookingAsync(bookingId, userId, isStaff);
            var raw = await _repository.RoutePointsAsync(bookingId, from, to, MaxRoutePoints);
            var merged = MergeSessions(raw);
            var summary = GeoMath.Summarize(merged.Select(p => new RoutePoint(p.Latitude, p.Longitude, p.AccuracyMeters, p.RecordedAt)), _options);
            int? odometerKm = booking.HandoverReport != null && booking.ReturnReport != null
                ? booking.ReturnReport.Odometer - booking.HandoverReport.Odometer
                : null;
            var stride = Math.Max(1, (int)Math.Ceiling(merged.Count / (double)MaxDisplayPoints));
            var display = merged.Where((_, i) => i % stride == 0 || i == merged.Count - 1).Select(MapPoint).ToList();
            var sessions = await _repository.SessionsAsync(bookingId);
            return new
            {
                summary,
                odometer = new
                {
                    handover = booking.HandoverReport?.Odometer,
                    returned = booking.ReturnReport?.Odometer,
                    distanceKm = odometerKm,
                    // Chênh lệch lớn có thể do mất sóng, tắt chia sẻ hoặc đồng hồ khai sai — nhân viên đối chiếu.
                    gpsCoveragePercent = odometerKm > 0 ? Math.Round(summary.DistanceKm / odometerKm.Value * 100, 0) : (double?)null
                },
                points = display,
                maxPointId = raw.Count > 0 ? raw.Max(p => p.Id) : 0,
                truncated = raw.Count == MaxRoutePoints,
                sessions = sessions.Select(s => MapSession(s, booking))
            };
        }

        public async Task<object> FleetAsync(int userId, bool isStaff)
        {
            var hostFilter = isStaff ? (int?)null : userId;
            var rows = await _repository.FleetAsync(hostFilter);
            var cars = await _repository.HostCarsAsync(hostFilter);
            var geofences = (await _repository.GeofencesAsync(cars.Select(c => c.Id).ToList())).ToDictionary(g => g.CarId);
            var alerts = await _repository.AlertsAsync(null, hostFilter, true, 100);
            return new
            {
                vehicles = rows.Select(r => new
                {
                    sessionId = r.Session.Id, r.BookingId, r.BookingStatus, r.CustomerId, r.CustomerName, r.Car, r.LicensePlate, r.Session.CarId,
                    r.Session.DeviceLabel, r.Session.LastSeenAt, r.Session.LastPointAt, latitude = r.Session.LastLatitude, longitude = r.Session.LastLongitude,
                    speedKmh = r.Session.LastSpeedKmh, distanceKm = Math.Round(r.Session.DistanceMeters / 1000, 2),
                    r.Session.IsOutOfZone, r.Session.IsConnectionLost
                }),
                cars = cars.Select(c => new
                {
                    c.Id, name = $"{c.Brand} {c.Model}", c.LicensePlate, c.City, geofence = MapGeofence(geofences.GetValueOrDefault(c.Id))
                }),
                alerts,
                settings = new
                {
                    _options.ConnectionLostMinutes, _options.DefaultGeofenceRadiusKm
                }
            };
        }

        public async Task<object> AlertsAsync(int userId, bool isStaff, bool openOnly)
            => await _repository.AlertsAsync(null, isStaff ? null : userId, openOnly, 200);

        public async Task AcknowledgeAsync(int alertId, int userId, bool isStaff)
        {
            var alert = await _repository.AlertAsync(alertId) ?? throw new BusinessRuleException("Không tìm thấy cảnh báo");
            var booking = await _repository.BookingAsync(alert.BookingId) ?? throw new BusinessRuleException("Không tìm thấy chuyến");
            if (!isStaff && booking.HostUserId != userId)
                throw new BusinessRuleException("Chỉ chủ xe hoặc nhân viên xử lý cảnh báo này");
            if (alert.AcknowledgedAt != null)
                return;
            alert.AcknowledgedAt = DateTime.UtcNow;
            alert.AcknowledgedByUserId = userId;
            await _repository.SaveAsync();
        }

        public async Task<object?> GeofenceAsync(int carId, int userId, bool isStaff)
        {
            var car = await _repository.CarAsync(carId) ?? throw new BusinessRuleException("Không tìm thấy xe");
            if (!isStaff && car.OwnerUserId != userId)
                throw new BusinessRuleException("Xe không thuộc tài khoản của bạn");
            return MapGeofence(await _repository.GeofenceAsync(carId));
        }

        public async Task SaveGeofenceAsync(int carId, int userId, bool isStaff, CarGeofenceDto dto)
        {
            var car = await _repository.CarAsync(carId) ?? throw new BusinessRuleException("Không tìm thấy xe");
            if (!isStaff && car.OwnerUserId != userId)
                throw new BusinessRuleException("Xe không thuộc tài khoản của bạn");
            if (!GeoMath.IsValidCoordinate(dto.CenterLatitude, dto.CenterLongitude))
                throw new BusinessRuleException("Tọa độ tâm vùng không hợp lệ");
            var geofence = await _repository.GeofenceAsync(carId);
            if (geofence == null)
            {
                geofence = new CarGeofence { CarId = carId };
                _repository.AddGeofence(geofence);
            }
            geofence.CenterLatitude = dto.CenterLatitude;
            geofence.CenterLongitude = dto.CenterLongitude;
            geofence.RadiusMeters = dto.RadiusKm * 1000;
            geofence.IsEnabled = dto.IsEnabled;
            geofence.UpdatedByUserId = userId;
            geofence.UpdatedAt = DateTime.UtcNow;
            await _repository.SaveAsync();
        }

        // Worker mỗi phút: dừng phiên của chuyến đã kết thúc, phát hiện điện thoại mất kết nối.
        public async Task<int> MonitorAsync()
        {
            var sessions = await _repository.ActiveSessionsAsync();
            if (sessions.Count == 0)
                return 0;
            var bookingIds = sessions.Select(s => s.BookingId).Distinct().ToList();
            var statuses = await _repository.BookingStatusesAsync(bookingIds);
            var hosts = await _repository.BookingHostsAsync(bookingIds);
            var now = DateTime.UtcNow;
            var changes = 0;
            foreach (var session in sessions)
            {
                if (!SharableStatuses.Contains(statuses.GetValueOrDefault(session.BookingId)))
                {
                    Stop(session, now, "Chuyến đã kết thúc");
                    changes++;
                    continue;
                }
                var lastSeen = session.LastSeenAt ?? session.StartedAt;
                if (session.IsConnectionLost || now - lastSeen < TimeSpan.FromMinutes(_options.ConnectionLostMinutes))
                    continue;
                session.IsConnectionLost = true;
                var message = $"Mất kết nối GPS: không nhận được vị trí từ {RentalClock.Local(lastSeen.AddHours(7)):HH:mm dd/MM} (quá {_options.ConnectionLostMinutes} phút)";
                _repository.AddAlert(new TrackingAlert
                {
                    BookingId = session.BookingId, SessionId = session.Id, CarId = session.CarId, Kind = "ConnectionLost", Message = message,
                    Latitude = session.LastLatitude, Longitude = session.LastLongitude
                });
                var host = hosts.GetValueOrDefault(session.BookingId);
                if (host.HasValue)
                    _repository.Notify(host.Value, session.BookingId, $"Chuyến #{session.BookingId}: {message}.");
                if (host != session.DeviceUserId)
                    _repository.Notify(session.DeviceUserId, session.BookingId,
                        $"Chuyến #{session.BookingId}: điện thoại của bạn đã ngừng gửi vị trí. Mở lại trang chia sẻ vị trí để tiếp tục.");
                changes++;
            }
            await _repository.SaveAsync();
            return changes;
        }

        public Task<int> PurgeAsync() => _repository.PurgePointsAsync(DateTime.UtcNow.AddDays(-_options.PointRetentionDays));

        private void CheckGeofence(TrackingSession session, Booking booking, CarGeofence geofence, TrackingPoint point)
        {
            var distance = GeoMath.DistanceMeters(geofence.CenterLatitude, geofence.CenterLongitude, point.Latitude, point.Longitude);
            var accuracy = Math.Min(point.AccuracyMeters ?? 0, _options.MaxAccuracyMeters);
            // Trừ/cộng sai số và giữ khoảng đệm 5% để không cảnh báo lặp khi xe chạy sát mép vùng.
            if (!session.IsOutOfZone && distance - accuracy > geofence.RadiusMeters)
            {
                session.IsOutOfZone = true;
                var message = $"Xe ra khỏi vùng theo dõi: cách tâm {distance / 1000:0.0} km (giới hạn {geofence.RadiusMeters / 1000:0.#} km)";
                _repository.AddAlert(new TrackingAlert
                {
                    BookingId = session.BookingId, SessionId = session.Id, CarId = session.CarId, Kind = "OutOfZone", Message = message,
                    Latitude = point.Latitude, Longitude = point.Longitude, CreatedAt = DateTime.UtcNow
                });
                if (booking.HostUserId.HasValue)
                    _repository.Notify(booking.HostUserId.Value, booking.Id, $"Chuyến #{booking.Id} ({booking.Car.LicensePlate}): {message}.");
            }
            else if (session.IsOutOfZone && distance + accuracy < geofence.RadiusMeters * 0.95)
            {
                session.IsOutOfZone = false;
                _repository.AddAlert(new TrackingAlert
                {
                    BookingId = session.BookingId, SessionId = session.Id, CarId = session.CarId, Kind = "BackInZone",
                    Message = "Xe đã quay lại vùng theo dõi", Latitude = point.Latitude, Longitude = point.Longitude
                });
            }
        }

        // Khi cả khách và chủ xe cùng chia sẻ, chỉ dùng điểm của thiết bị nhiều dữ liệu hơn trong khoảng trùng giờ
        // để quãng đường không bị cộng thêm do hai điện thoại lệch nhau vài mét.
        private static List<TrackingPoint> MergeSessions(List<TrackingPoint> points)
        {
            var groups = points.GroupBy(p => p.SessionId).OrderByDescending(g => g.Count()).ToList();
            if (groups.Count <= 1)
                return points;
            var covered = new List<(DateTime From, DateTime To)>();
            var result = new List<TrackingPoint>();
            foreach (var group in groups)
            {
                result.AddRange(group.Where(p => !covered.Any(c => p.RecordedAt >= c.From && p.RecordedAt <= c.To)));
                covered.Add((group.Min(p => p.RecordedAt), group.Max(p => p.RecordedAt)));
            }
            return result.OrderBy(p => p.RecordedAt).ToList();
        }

        private async Task<Booking> ReadableBookingAsync(int bookingId, int userId, bool isStaff)
        {
            var booking = await _repository.BookingAsync(bookingId) ?? throw new BusinessRuleException("Không tìm thấy chuyến");
            RentalAccess.Read(booking, userId, isStaff);
            return booking;
        }

        private void EnsureEnabled()
        {
            if (!_options.Enabled)
                throw new BusinessRuleException("Chức năng theo dõi vị trí đang tắt");
        }

        private static void Stop(TrackingSession session, DateTime now, string reason)
        {
            session.Status = "Stopped";
            session.EndedAt = now;
            session.StopReason = reason;
        }

        private static object MapSession(TrackingSession s, Booking booking) => new
        {
            s.Id, s.DeviceUserId, deviceRole = s.DeviceUserId == booking.UserId ? "Khách thuê" : s.DeviceUserId == booking.HostUserId ? "Chủ xe" : "Khác",
            s.DeviceLabel, s.Status, s.StopReason, s.StartedAt, s.EndedAt, s.LastSeenAt, s.LastPointAt, latitude = s.LastLatitude, longitude = s.LastLongitude,
            accuracy = s.LastAccuracyMeters, speedKmh = s.LastSpeedKmh, distanceKm = Math.Round(s.DistanceMeters / 1000, 2), s.PointCount, s.IsOutOfZone, s.IsConnectionLost
        };

        private static object MapPoint(TrackingPoint p) => new
        {
            p.Id, p.SessionId, lat = p.Latitude, lng = p.Longitude, accuracy = p.AccuracyMeters, speedKmh = p.SpeedKmh, at = p.RecordedAt
        };

        private static object? MapGeofence(CarGeofence? g) => g == null ? null : new
        {
            g.CarId, g.CenterLatitude, g.CenterLongitude, radiusKm = g.RadiusMeters / 1000, g.IsEnabled, g.UpdatedAt
        };

        private static string FormatDuration(TimeSpan span) => span.TotalHours >= 1 ? $"{(int)span.TotalHours} giờ {span.Minutes} phút" : $"{Math.Max(1, (int)span.TotalMinutes)} phút";
    }
}
