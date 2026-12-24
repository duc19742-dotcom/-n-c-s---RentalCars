using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Services;
namespace RentalCars.Api.Data.Demo
{
    // Nạp dữ liệu mẫu cho buổi trình diễn: dotnet run -- --seed-demo
    // Chạy lại nhiều lần không tạo trùng: tài khoản nhận theo tên đăng nhập, xe nhận theo biển số.
    // Không sửa, không xóa đơn thuê hay tài khoản đang có.
    public class DemoSeeder
    {
        private const string Password = "123456";
        private readonly AppDbContext _context;
        private readonly RentalPolicyOptions _policy;
        private readonly string _root;
        // Hạt giống cố định để mọi máy trong nhóm ra cùng một bộ dữ liệu.
        private readonly Random _random = new(20261224);

        public DemoSeeder(AppDbContext context, RentalPolicyOptions policy, string contentRoot)
        {
            _context = context;
            _policy = policy;
            _root = contentRoot;
        }

        private sealed record Person(string Login, string FullName, string DisplayName, string Phone, int SinceDays);
        private sealed record DemoCar(string Key, string Host, string Brand, string Model, int Year, string City, string Location, double Lat, double Lng, int Seats, string Transmission,
            string Fuel, decimal Price, decimal Weekend, decimal Holiday, decimal Deposit, string DepositMethod, bool Instant, bool Delivery, int Km, decimal ExtraKm, string Plate,
            string Amenities, string Characteristics, string Description, string Policies);
        private sealed record ExistingCar(string Brand, string Model, double Lat, double Lng, decimal Holiday);
        private sealed record Comment(int Stars, string Text, string Group);
        private sealed record DemoData(List<Person> Hosts, List<Person> Customers, List<DemoCar> Cars, List<ExistingCar> Existing, List<Comment> Reviews);

        public async Task<string> RunAsync()
        {
            var data = JsonSerializer.Deserialize<DemoData>(await File.ReadAllTextAsync(Path.Combine(_root, "Data", "Demo", "demo-data.json")),
                new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
            await using var transaction = await _context.Database.BeginTransactionAsync();
            var hash = BCrypt.Net.BCrypt.HashPassword(Password);
            foreach (var person in data.Hosts)
                await HostAsync(person, hash);
            foreach (var person in data.Customers)
                await CustomerAsync(person, hash);
            await _context.SaveChangesAsync();

            foreach (var spot in data.Existing)
                foreach (var car in await _context.Cars.Where(c => c.Brand == spot.Brand && c.Model == spot.Model && c.Latitude == null).ToListAsync())
                {
                    car.Latitude = spot.Lat;
                    car.Longitude = spot.Lng;
                    car.HolidayPrice ??= spot.Holiday;
                }
            var added = 0;
            foreach (var item in data.Cars)
                added += await CarAsync(item) ? 1 : 0;
            await _context.SaveChangesAsync();

            var trips = await TripsAsync(data);
            await transaction.CommitAsync();
            return $"Dữ liệu mẫu: thêm {added} xe, {trips} chuyến đã hoàn tất kèm đánh giá. Tổng {await _context.Cars.CountAsync(c => c.ListingStatus == "Approved")} xe đang mở thuê.";
        }

        private async Task<User> UserAsync(Person person, string hash)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == person.Login);
            if (user == null)
            {
                user = new User { Email = person.Login, FullName = person.FullName, PhoneNumber = person.Phone, PasswordHash = hash, Role = "User" };
                _context.Users.Add(user);
                await _context.SaveChangesAsync();
            }
            return user;
        }
        private async Task HostAsync(Person person, string hash)
        {
            var user = await UserAsync(person, hash);
            if (!await _context.HostProfiles.AnyAsync(h => h.UserId == user.Id))
                _context.HostProfiles.Add(new HostProfile
                {
                    UserId = user.Id,
                    DisplayName = person.DisplayName,
                    PhoneNumber = person.Phone,
                    Status = "Approved",
                    ReviewNote = "Dữ liệu mẫu",
                    BankName = "MB Bank",
                    BankAccount = "0000" + person.Phone,
                    BankAccountHolder = person.FullName.ToUpperInvariant(),
                    CreatedAt = DateTime.UtcNow.AddDays(-person.SinceDays)
                });
        }
        private async Task CustomerAsync(Person person, string hash)
        {
            var user = await UserAsync(person, hash);
            if (await _context.DriverLicenseVerifications.AnyAsync(v => v.UserId == user.Id))
                return;
            user.IsDriverLicenseVerified = true;
            user.DriverLicenseStatus = "Approved";
            _context.DriverLicenseVerifications.Add(new DriverLicenseVerification
            {
                UserId = user.Id,
                LicenseClass = "B",
                LicenseNumber = "DEMO" + person.Phone,
                FullName = person.FullName,
                DateOfBirth = new DateTime(1992, 5, 20),
                ExpiresOn = RentalClock.VietnamNow.Date.AddYears(6),
                ApprovedMaxSeats = 8,
                Status = "Approved",
                SubmittedAt = DateTime.UtcNow.AddDays(-300),
                ReviewedAt = DateTime.UtcNow.AddDays(-299)
            });
        }

        // Ảnh đặt tên theo mã xe: media/cars/vios-1.jpg, vios-2.jpg… Ảnh số 1 là ảnh bìa.
        private List<string> Photos(string key) => Enumerable.Range(1, 8).Select(i => $"media/cars/{key}-{i}.jpg")
            .Where(path => File.Exists(Path.Combine(_root, "wwwroot", path.Replace('/', Path.DirectorySeparatorChar)))).Select(path => "/" + path).ToList();

        private async Task<bool> CarAsync(DemoCar item)
        {
            var existing = await _context.Cars.Include(c => c.Images).FirstOrDefaultAsync(c => c.LicensePlate == item.Plate);
            var photos = Photos(item.Key);
            if (existing != null)
            {
                // Bổ sung ảnh mới vào bộ ảnh mẫu; ảnh chủ xe tự tải lên thì giữ nguyên.
                if (photos.Count > 0 && existing.Images.All(i => i.ImageUrl.StartsWith("/media/cars/")) && !existing.Images.OrderBy(i => i.SortOrder).Select(i => i.ImageUrl).SequenceEqual(photos))
                {
                    existing.Images.Clear();
                    AddPhotos(existing, photos);
                }
                return false;
            }
            var hostId = await _context.Users.Where(u => u.Email == item.Host).Select(u => (int?)u.Id).FirstOrDefaultAsync();
            if (hostId == null || photos.Count == 0)
                return false;
            var car = new Car
            {
                OwnerUserId = hostId,
                ListingStatus = "Approved",
                Status = "Available",
                Brand = item.Brand,
                Model = item.Model,
                Year = item.Year,
                City = item.City,
                RentalLocation = item.Location,
                Latitude = item.Lat,
                Longitude = item.Lng,
                Seats = item.Seats,
                Transmission = item.Transmission,
                FuelType = item.Fuel,
                PricePerDay = item.Price,
                WeekendPrice = item.Weekend,
                HolidayPrice = item.Holiday,
                SecurityDeposit = item.Deposit,
                DepositMethod = item.DepositMethod,
                InstantBook = item.Instant,
                DeliveryEnabled = item.Delivery,
                DailyKmLimit = item.Km,
                ExtraKmPrice = item.ExtraKm,
                LicensePlate = item.Plate,
                Amenities = item.Amenities,
                Characteristics = item.Characteristics,
                Description = item.Description,
                Policies = item.Policies,
                InspectionExpiresOn = RentalClock.VietnamNow.Date.AddMonths(18),
                InsuranceExpiresOn = RentalClock.VietnamNow.Date.AddMonths(12)
            };
            AddPhotos(car, photos);
            _context.Cars.Add(car);
            return true;
        }
        private static void AddPhotos(Car car, List<string> photos)
        {
            car.ImageUrl = photos[0];
            for (var i = 0; i < photos.Count; i++)
                car.Images.Add(new CarImage { ImageUrl = photos[i], IsCover = i == 0, SortOrder = i });
        }

        // Mỗi xe chưa có chuyến nào hoàn tất được thêm vài chuyến cũ (hơn 35 ngày trước) kèm giao dịch, biên bản, quyết toán và đánh giá.
        private async Task<int> TripsAsync(DemoData data)
        {
            var logins = data.Customers.Select(c => c.Login).ToList();
            var customers = await _context.Users.Where(u => logins.Contains(u.Email)).OrderBy(u => u.Id).ToListAsync();
            var hosts = await _context.HostProfiles.AsNoTracking().Where(h => h.Status == "Approved").ToDictionaryAsync(h => h.UserId);
            var customerIds = customers.Select(c => c.Id).ToList();
            var cars = await _context.Cars.Where(c => c.ListingStatus == "Approved" && c.OwnerUserId != null &&
                !_context.Bookings.Any(b => b.CarId == c.Id && customerIds.Contains(b.UserId) && b.Status == "Completed")).OrderBy(c => c.Id).ToListAsync();
            var total = 0;
            foreach (var car in cars.Where(c => hosts.ContainsKey(c.OwnerUserId!.Value)))
            {
                var busy = await _context.Bookings.Where(b => b.CarId == car.Id && b.Status != "Cancelled" && b.Status != "Expired").Select(b => new { b.StartDate, b.EndDate }).ToListAsync();
                var comments = Pool(data.Reviews, car);
                var end = RentalClock.VietnamNow.Date.AddDays(-35 - _random.Next(0, 12)).AddHours(20);
                var count = _random.Next(3, 7);
                for (var i = 0; i < count; i++)
                {
                    var length = _random.Next(1, 5);
                    var start = end.AddDays(-length).AddHours(_random.Next(0, 2) == 0 ? 0 : -11);
                    if (!busy.Any(b => b.StartDate < end.AddHours(2) && start < b.EndDate.AddHours(2)))
                    {
                        var customer = customers[_random.Next(customers.Count)];
                        var booking = Trip(car, customer, hosts[car.OwnerUserId!.Value], start, end);
                        _context.Bookings.Add(booking);
                        await _context.SaveChangesAsync();
                        Payout(booking, hosts[car.OwnerUserId.Value]);
                        // Khoảng 4/5 chuyến có đánh giá, giống thực tế không phải ai cũng viết.
                        if (comments.Count > 0 && _random.Next(0, 5) > 0)
                        {
                            var comment = comments[_random.Next(comments.Count)];
                            comments.Remove(comment);
                            _context.CarReviews.Add(new CarReview { BookingId = booking.Id, CarId = car.Id, UserId = customer.Id, Rating = comment.Stars, Comment = comment.Text, CreatedAt = DateTime.SpecifyKind(end.AddHours(-7 + _random.Next(3, 40)), DateTimeKind.Utc) });
                        }
                        total++;
                    }
                    end = start.AddDays(-_random.Next(2, 14)).Date.AddHours(_random.Next(0, 2) == 0 ? 20 : 9);
                }
            }
            await _context.SaveChangesAsync();
            return total;
        }
        private static List<Comment> Pool(List<Comment> all, Car car)
        {
            var truck = car.Characteristics.Contains("Bán tải");
            var group = car.FuelType == "Electric" ? "ev" : truck ? "truck" : car.PricePerDay >= 1_500_000 && car.Seats == 5 ? "lux" : car.Seats >= 7 ? "seven" : car.PricePerDay < 600_000 ? "small" : "";
            // Nhận xét đúng loại xe được ưu tiên bằng cách cho xuất hiện hai lần trong danh sách bốc ngẫu nhiên.
            var own = all.Where(r => r.Group == group).ToList();
            var general = all.Where(r => r.Group == "any" && !(car.FuelType == "Electric" && r.Text.Contains("xăng"))).ToList();
            return [.. own, .. general];
        }

        private Booking Trip(Car car, User customer, HostProfile host, DateTime start, DateTime end)
        {
            var hours = (end - start).TotalHours;
            var days = (int)Math.Ceiling(hours / 24);
            var prices = Enumerable.Range(0, days).Select(i => QuoteService.DayPrice(car, start.AddDays(i))).ToList();
            var rental = prices.Sum(p => p.Price);
            var deposit = decimal.Ceiling(rental * _policy.DepositPercent / 100);
            var commission = decimal.Round(rental * _policy.CommissionPercent / 100, 0);
            var created = DateTime.SpecifyKind(start.AddDays(-_random.Next(2, 9)).AddHours(-7), DateTimeKind.Utc);
            DateTime Utc(DateTime local) => DateTime.SpecifyKind(local.AddHours(-7), DateTimeKind.Utc);
            var quote = new QuoteDto
            {
                CarId = car.Id,
                CarName = $"{car.Brand} {car.Model}",
                LicensePlate = car.LicensePlate,
                CarPolicies = car.Policies,
                PickupLocation = car.RentalLocation,
                StartDate = start,
                EndDate = end,
                DailyKmLimit = car.DailyKmLimit,
                ExtraKmPrice = car.ExtraKmPrice,
                RentalDays = days,
                DailyPrices = prices.Select(p => p.Price).ToList(),
                DayKinds = prices.Select(p => p.Kind).ToList(),
                LateFeePerHour = _policy.LateFeePerHour,
                LateGraceMinutes = _policy.LateGraceMinutes,
                LateFullDayAfterHours = _policy.LateFullDayAfterHours,
                FreeCancelMinutes = _policy.FreeCancelMinutes,
                CancelTiers = _policy.EffectiveCancelTiers(),
                CommissionPercent = _policy.CommissionPercent,
                CommissionAmount = commission,
                RentalSubtotal = rental,
                DepositPercent = _policy.DepositPercent,
                TotalPrice = rental,
                DepositRequired = deposit,
                SecurityDepositRequired = car.DepositMethod == "None" ? 0 : car.SecurityDeposit,
                NoShowFeePercent = _policy.NoShowFeePercent,
                InstantBook = car.InstantBook,
                DepositMethod = car.DepositMethod,
                PolicyVersion = _policy.Version
            };
            var snapshot = JsonSerializer.Serialize(quote);
            var odometer = _random.Next(18, 60) * 1000 + _random.Next(0, 999);
            var driven = days * _random.Next(60, Math.Max(80, (car.DailyKmLimit ?? 300) - 60));
            var events = new List<BookingEvent>
            {
                new() { ActorUserId = customer.Id, Action = "Created", Description = (car.InstantBook ? "Đặt nhanh. " : "Gửi yêu cầu thuê. ") + "Khách đồng ý điều khoản và hợp đồng " + _policy.Version, CreatedAt = created }
            };
            if (!car.InstantBook)
                events.Add(new() { ActorUserId = host.UserId, Action = "HostDecision", Description = "Chủ xe nhận đơn. ", CreatedAt = created.AddMinutes(_random.Next(4, 55)) });
            events.Add(new() { Action = "PaymentAutoConfirmed", Description = $"Đã nhận {deposit:N0} VND tiền giữ chỗ", CreatedAt = created.AddMinutes(70) });
            events.Add(new() { ActorUserId = customer.Id, Action = "HandoverConfirmed", Description = "Khách xác nhận biên bản", CreatedAt = Utc(start.AddMinutes(12)) });
            events.Add(new() { ActorUserId = customer.Id, Action = "ReturnConfirmed", Description = "Khách xác nhận biên bản", CreatedAt = Utc(end.AddMinutes(15)) });
            return new Booking
            {
                CarId = car.Id,
                UserId = customer.Id,
                HostUserId = host.UserId,
                StartDate = start,
                EndDate = end,
                Status = "Completed",
                CreatedAt = created,
                TotalPrice = rental,
                RentalSubtotal = rental,
                DepositRequired = deposit,
                SecurityDepositRequired = quote.SecurityDepositRequired,
                DepositMethod = car.DepositMethod,
                InstantBooked = car.InstantBook,
                CommissionPercent = _policy.CommissionPercent,
                CommissionAmount = commission,
                PaymentPlan = "Deposit",
                PickupMethod = "AtLocation",
                QuoteSnapshot = snapshot,
                SecurityCollectedAt = quote.SecurityDepositRequired > 0 ? Utc(start) : null,
                SecurityReturnedAt = quote.SecurityDepositRequired > 0 ? Utc(end) : null,
                Payment = new Payment { Amount = rental, PaymentMethod = "BankTransfer", Status = "Paid", TransactionCode = "", CreatedAt = created, ConfirmedAt = Utc(start) },
                Contract = new Contract { ContractNumber = $"HD-{created:yyyyMMddHHmmss}-{customer.Id}", Terms = ContractService.DefaultTerms, Status = "Completed", CreatedAt = created },
                HandoverReport = new HandoverReport { Odometer = odometer, FuelPercent = 100, FuelLevel = "100%", CarCondition = "Xe sạch, không trầy xước mới", Accessories = "Bánh dự phòng, kích, tam giác cảnh báo", SubmittedByUserId = host.UserId, ActualAt = Utc(start), CustomerConfirmedAt = Utc(start.AddMinutes(12)), CreatedAt = Utc(start) },
                ReturnReport = new ReturnReport { Odometer = odometer + driven, FuelPercent = 100, FuelLevel = "100%", CarCondition = "Trả xe đúng hiện trạng", Accessories = "Đủ như lúc nhận", SubmittedByUserId = host.UserId, ActualAt = Utc(end), CustomerConfirmedAt = Utc(end.AddMinutes(15)), CreatedAt = Utc(end) },
                Transactions =
                [
                    new() { Kind = "Rental", Amount = deposit, ExpectedAmount = deposit, Status = "Paid", TransferContent = "", BankReference = $"DEMO{created:yyMMddHHmm}{car.Id}", CreatedAt = created.AddMinutes(60), ConfirmedAt = created.AddMinutes(70) },
                    new() { Kind = "RentalCash", Amount = rental - deposit, ExpectedAmount = rental - deposit, Status = "Paid", Note = "Chủ xe thu trực tiếp khi giao xe", CreatedAt = Utc(start), ConfirmedAt = Utc(start) }
                ],
                Events = events
            };
        }

        // Tiền giữ chỗ sàn đã thu, trừ hoa hồng, phần còn lại đã chuyển cho chủ xe.
        private void Payout(Booking booking, HostProfile host)
        {
            var paidAt = DateTime.SpecifyKind(booking.EndDate.AddHours(-7).AddDays(1), DateTimeKind.Utc);
            booking.Payment!.TransactionCode = $"INV-{booking.Id}";
            foreach (var t in booking.Transactions.Where(t => t.Kind == "Rental"))
                t.TransferContent = $"RC{booking.Id}T{t.Id}";
            _context.HostPayouts.Add(new HostPayout
            {
                BookingId = booking.Id,
                HostUserId = host.UserId,
                GrossRental = booking.RentalSubtotal,
                Commission = booking.CommissionAmount,
                Amount = Math.Max(0, booking.DepositRequired - booking.CommissionAmount),
                Status = "Paid",
                BankReference = $"DEMO-CHI-{booking.Id}",
                BankAccountSnapshot = JsonSerializer.Serialize(new { host.BankName, host.BankAccount, host.BankAccountHolder }),
                CreatedAt = paidAt,
                PaidAt = paidAt
            });
        }
    }
}
