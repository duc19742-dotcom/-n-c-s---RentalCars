using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    // Luồng: sự kiện (nộp GPLX / đăng ký chủ xe / lưu xe) hoặc worker định kỳ → chạy luật → tạo RiskAlert
    // → nhân viên xem bằng chứng và kết luận. Không tự khóa tài khoản, không báo cho người bị nghi ngờ.
    public class FraudDetectionService : IFraudDetectionService
    {
        private readonly IFraudRepository _repository;
        private readonly FraudDetectionOptions _options;
        private readonly IWebHostEnvironment _environment;
        private readonly ILogger<FraudDetectionService> _logger;
        private int _changes;

        public FraudDetectionService(IFraudRepository repository, IOptions<FraudDetectionOptions> options, IWebHostEnvironment environment,
            ILogger<FraudDetectionService> logger)
        {
            _repository = repository;
            _options = options.Value;
            _environment = environment;
            _logger = logger;
        }

        public Task OnDriverLicenseSubmittedAsync(int userId, string licenseNumber, params string[] imageUrls) => SafeAsync(async () =>
        {
            for (var i = 0; i < imageUrls.Length; i++)
                await ScanDocumentAsync(userId, i == 0 ? "DriverLicenseFront" : "DriverLicenseBack", imageUrls[i]);
            await ScanLicenseNumberAsync(Normalize(licenseNumber), userId);
            await _repository.SaveAsync();
        });

        public Task OnHostRegisteredAsync(int userId, string identityDocumentUrl, string bankAccount) => SafeAsync(async () =>
        {
            await ScanDocumentAsync(userId, "HostIdentity", identityDocumentUrl);
            await ScanSharedBankAccountsAsync(userId);
            await _repository.SaveAsync();
        });

        public Task OnCarDocumentsSavedAsync(int userId, string registrationUrl, string inspectionUrl, string insuranceUrl) => SafeAsync(async () =>
        {
            await ScanDocumentAsync(userId, "CarRegistration", registrationUrl);
            await ScanDocumentAsync(userId, "CarInspection", inspectionUrl);
            await ScanDocumentAsync(userId, "CarInsurance", insuranceUrl);
            await _repository.SaveAsync();
        });

        public async Task ScanUserAsync(int userId)
        {
            var bookings = await _repository.CustomerBookingsAsync(userId);
            foreach (var finding in FraudRules.EvaluateBookings(bookings, DateTime.UtcNow, _options))
            {
                // Bằng chứng đã được nhân viên kết luận thì không cảnh báo lại, trừ khi có đơn mới.
                var reviewed = (await _repository.ReviewedBookingIdsAsync(finding.Rule, userId))
                    .SelectMany(ids => ids.Split(',', StringSplitOptions.RemoveEmptyEntries)).ToHashSet();
                if (finding.BookingIds.All(id => reviewed.Contains(id.ToString())))
                    continue;
                var key = $"{finding.Rule}:u{userId}:{Hash(string.Join(',', finding.BookingIds))}";
                await UpsertAsync(userId, finding, key, [], new
                {
                    bookingIds = finding.BookingIds
                }, mergeOpen: true);
            }
            await _repository.SaveAsync();
        }

        // Worker gọi định kỳ: quét bù ảnh giấy tờ cũ, số GPLX trùng, tài khoản ngân hàng dùng chung, hành vi đặt xe.
        public async Task<int> ScanAllAsync()
        {
            _changes = 0;
            foreach (var document in await _repository.UnscannedDocumentsAsync(_options.BackfillBatchSize))
                await ScanDocumentAsync(document.UserId, document.Source, document.FileUrl);
            await _repository.SaveAsync();
            foreach (var number in await _repository.DuplicateLicenseNumbersAsync())
                await ScanLicenseNumberAsync(number, null);
            await ScanSharedBankAccountsAsync(null);
            await _repository.SaveAsync();
            foreach (var userId in await _repository.RecentCustomerIdsAsync(DateTime.UtcNow.AddDays(-_options.LookbackDays)))
                await ScanUserAsync(userId);
            return _changes;
        }

        public async Task<object> ListAsync(string? status, string? severity, string? rule, int? userId)
        {
            var alerts = await _repository.ListAsync(status, severity, rule, userId);
            var users = (await _repository.UsersAsync(alerts.Select(a => a.UserId).Distinct().ToList())).ToDictionary(u => u.Id);
            var counts = await _repository.CountByStatusAsync();
            return new
            {
                counts,
                items = alerts.Select(a => new
                {
                    a.Id, a.Rule, a.Severity, a.Status, a.UserId, a.BookingId, a.Title, a.Details, a.RelatedUserIds, a.RelatedBookingIds,
                    a.CreatedAt, a.LastDetectedAt, a.ReviewedAt, a.ReviewerUserId,
                    userName = users.GetValueOrDefault(a.UserId)?.FullName ?? "",
                    userEmail = users.GetValueOrDefault(a.UserId)?.Email ?? "",
                    userActive = users.GetValueOrDefault(a.UserId)?.IsActive ?? false
                })
            };
        }

        public async Task<object> DetailsAsync(int id)
        {
            var alert = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy cảnh báo");
            var relatedIds = ParseIds(alert.RelatedUserIds);
            var bookingIds = ParseIds(alert.RelatedBookingIds);
            if (alert.BookingId.HasValue)
                bookingIds.Add(alert.BookingId.Value);
            var users = await _repository.UsersAsync(relatedIds.Append(alert.UserId).Distinct().ToList());
            var profiles = new List<object>();
            foreach (var user in users.OrderBy(u => u.Id == alert.UserId ? 0 : 1))
            {
                var license = await _repository.LicenseAsync(user.Id);
                var host = await _repository.HostAsync(user.Id);
                profiles.Add(new
                {
                    user.Id, user.FullName, user.Email, user.PhoneNumber, user.Role, user.IsActive,
                    isSubject = user.Id == alert.UserId,
                    license = license == null ? null : new
                    {
                        license.LicenseNumber, license.FullName, license.Status, license.FrontImageUrl, license.BackImageUrl, license.SubmittedAt
                    },
                    host = host == null ? null : new
                    {
                        host.DisplayName, host.Status, host.PhoneNumber, host.IdentityDocumentUrl,
                        bankAccountTail = host.BankAccount.Length > 4 ? host.BankAccount[^4..] : host.BankAccount
                    }
                });
            }
            var bookings = (await _repository.BookingsAsync(bookingIds.Distinct().ToList())).Select(b => new
            {
                b.Id, b.Status, b.StartDate, b.EndDate, b.TotalPrice, b.CreatedAt,
                car = b.Car == null ? "" : $"{b.Car.Brand} {b.Car.Model} {b.Car.LicensePlate}".Trim()
            });
            var history = (await _repository.ListAsync(null, null, null, alert.UserId)).Where(a => a.Id != alert.Id)
                .Select(a => new
                {
                    a.Id, a.Rule, a.Severity, a.Status, a.Title, a.CreatedAt
                });
            return new
            {
                alert, profiles, bookings, history
            };
        }

        public async Task<object> SummaryAsync(IReadOnlyCollection<int> userIds)
        {
            var alerts = await _repository.OpenAlertsForUsersAsync(userIds);
            return alerts.GroupBy(a => a.UserId).ToDictionary(g => g.Key.ToString(), g => new
            {
                open = g.Count(),
                severity = g.Select(a => a.Severity).Aggregate("Low", FraudRules.SeverityMax),
                alertIds = g.Select(a => a.Id).ToList()
            });
        }

        public async Task ReviewAsync(int id, int staffId, bool isAdmin, RiskAlertReviewDto dto)
        {
            var alert = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy cảnh báo");
            if (alert.Status is "Confirmed" or "Dismissed")
                throw new BusinessRuleException("Cảnh báo đã được kết luận");
            if (dto.Status != "InReview" && string.IsNullOrWhiteSpace(dto.Note))
                throw new BusinessRuleException("Cần ghi rõ căn cứ khi kết luận cảnh báo");
            // Kiểm tra toàn bộ điều kiện trước khi đổi dữ liệu.
            User? lockedUser = null;
            if (dto.LockAccount)
            {
                if (!isAdmin)
                    throw new BusinessRuleException("Chỉ quản trị viên được khóa tài khoản");
                if (dto.Status != "Confirmed")
                    throw new BusinessRuleException("Chỉ khóa tài khoản khi xác nhận có bất thường");
                lockedUser = await _repository.UserForUpdateAsync(alert.UserId) ?? throw new BusinessRuleException("Không tìm thấy tài khoản");
                if (lockedUser.Role is "Admin" or "Employee")
                    throw new BusinessRuleException("Không khóa tài khoản nội bộ từ màn hình cảnh báo");
            }
            alert.Status = dto.Status;
            alert.ReviewerUserId = staffId;
            alert.ReviewNote = dto.Note.Trim();
            if (dto.Status != "InReview")
                alert.ReviewedAt = DateTime.UtcNow;
            var action = "RiskAlert" + dto.Status;
            if (lockedUser != null)
            {
                // Tăng TokenVersion để thu hồi ngay các phiên đăng nhập đang mở.
                lockedUser.IsActive = false;
                lockedUser.TokenVersion++;
                action += "+AccountLocked";
            }
            _repository.RecordAudit(new PlatformAudit
            {
                ActorUserId = staffId, EntityType = "RiskAlert", EntityId = alert.Id, Action = action,
                Details = $"{alert.Rule}; user #{alert.UserId}; {alert.ReviewNote}"
            });
            await _repository.SaveAsync();
        }

        private async Task ScanDocumentAsync(int userId, string source, string url)
        {
            if (string.IsNullOrWhiteSpace(url) || await _repository.FingerprintAsync(url) != null)
                return;
            var fingerprint = new DocumentFingerprint { UserId = userId, Source = source, FileUrl = url };
            var path = PrivatePath(url);
            if (path != null && File.Exists(path))
                (fingerprint.Sha256, fingerprint.PerceptualHash) = await ImageFingerprint.ComputeAsync(path);
            // File thiếu vẫn lưu bản ghi rỗng để không quét lại mãi.
            _repository.AddFingerprint(fingerprint);
            await _repository.SaveAsync();
            if (fingerprint.Sha256 == "")
                return;
            var matches = (await _repository.OtherUsersFingerprintsAsync(userId))
                .Select(other => new
                {
                    other,
                    exact = other.Sha256 == fingerprint.Sha256,
                    distance = fingerprint.PerceptualHash == "" ? int.MaxValue : ImageFingerprint.HammingDistance(fingerprint.PerceptualHash, other.PerceptualHash)
                })
                .Where(m => m.exact || m.distance <= _options.NearDuplicateMaxDistance).ToList();
            if (matches.Count == 0)
                return;
            var exact = matches.Any(m => m.exact);
            var related = matches.Select(m => m.other.UserId).Distinct().ToList();
            var finding = new RiskFinding("DuplicateDocument", exact ? "High" : "Medium", null, [],
                $"Ảnh giấy tờ {(exact ? "trùng khớp" : "gần giống")} với {related.Count} tài khoản khác",
                exact
                    ? "Cùng một file ảnh giấy tờ được tải lên bởi nhiều tài khoản."
                    : "Ảnh giấy tờ rất giống ảnh của tài khoản khác (có thể đã nén/cắt lại). Cần đối chiếu bằng mắt.");
            await UpsertAsync(userId, finding, $"DuplicateDocument:f{fingerprint.Id}", related, new
            {
                document = new
                {
                    userId, source, url
                },
                matches = matches.Select(m => new
                {
                    m.other.UserId, m.other.Source, url = m.other.FileUrl, m.exact,
                    distance = m.distance == int.MaxValue ? (int?)null : m.distance
                })
            }, mergeOpen: false);
        }

        private async Task ScanLicenseNumberAsync(string normalized, int? preferUserId)
        {
            if (normalized.Length < 6)
                return;
            var users = (await _repository.UsersWithLicenseNumberAsync(normalized)).OrderBy(x => x).ToList();
            if (users.Count < 2)
                return;
            var subject = preferUserId.HasValue && users.Contains(preferUserId.Value) ? preferUserId.Value : users.Max();
            var finding = new RiskFinding("DuplicateLicenseNumber", "High", null, [],
                $"Số GPLX được khai báo bởi {users.Count} tài khoản",
                "Một số giấy phép lái xe chỉ thuộc về một người. Kiểm tra tài khoản nào là chính chủ.");
            await UpsertAsync(subject, finding, $"DuplicateLicenseNumber:{Hash(normalized + ":" + string.Join(',', users))}",
                users.Where(u => u != subject).ToList(), new
                {
                    users
                }, mergeOpen: false);
        }

        private async Task ScanSharedBankAccountsAsync(int? preferUserId)
        {
            foreach (var (account, userSet) in await _repository.SharedBankAccountsAsync())
            {
                var users = userSet.OrderBy(x => x).ToList();
                var subject = preferUserId.HasValue && users.Contains(preferUserId.Value) ? preferUserId.Value : users.Max();
                var tail = account.Length > 4 ? account[^4..] : account;
                var finding = new RiskFinding("SharedBankAccount", "Medium", null, [],
                    $"Tài khoản ngân hàng ****{tail} dùng chung cho {users.Count} tài khoản",
                    "Cùng một số tài khoản nhận tiền/hoàn tiền xuất hiện ở nhiều người dùng; có thể là nhiều tài khoản của một người.");
                await UpsertAsync(subject, finding, $"SharedBankAccount:{Hash(account + ":" + string.Join(',', users))}",
                    users.Where(u => u != subject).ToList(), new
                    {
                        accountTail = tail, users
                    }, mergeOpen: false);
            }
        }

        private async Task UpsertAsync(int userId, RiskFinding finding, string key, IReadOnlyCollection<int> relatedUsers, object evidence, bool mergeOpen)
        {
            if (await _repository.AlertKeyExistsAsync(key))
                return;
            var alert = mergeOpen ? await _repository.OpenAlertAsync(finding.Rule, userId, finding.BookingId) : null;
            if (alert == null)
            {
                alert = new RiskAlert { Rule = finding.Rule, UserId = userId, BookingId = finding.BookingId, Severity = finding.Severity };
                _repository.AddAlert(alert);
            }
            else
                alert.Severity = FraudRules.SeverityMax(alert.Severity, finding.Severity);
            alert.DedupeKey = key;
            alert.Title = finding.Title;
            alert.Details = finding.Details;
            alert.RelatedUserIds = string.Join(',', relatedUsers);
            alert.RelatedBookingIds = string.Join(',', finding.BookingIds);
            alert.EvidenceJson = JsonSerializer.Serialize(evidence, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            alert.LastDetectedAt = DateTime.UtcNow;
            _changes++;
        }

        private async Task SafeAsync(Func<Task> scan)
        {
            if (!_options.Enabled)
                return;
            try
            {
                await scan();
            }
            catch (Exception exception)
            {
                _repository.DiscardPending();
                _logger.LogWarning(exception, "Không thể quét rủi ro; worker sẽ quét bù ở lần sau");
            }
        }

        // Chỉ đọc file trong thư mục riêng tư App_Data/licenses/{userId}/ đúng định dạng đường dẫn hệ thống tạo ra.
        private string? PrivatePath(string url)
        {
            var parts = url.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length != 5 || parts[0] != "api" || parts[1] != "uploads" || parts[2] != "license" || !int.TryParse(parts[3], out var owner) ||
                Path.GetFileName(parts[4]) != parts[4])
                return null;
            return Path.Combine(_environment.ContentRootPath, "App_Data", "licenses", owner.ToString(), parts[4]);
        }

        private static string Normalize(string value) => new string((value ?? "").Where(c => !char.IsWhiteSpace(c)).ToArray()).ToUpperInvariant();
        private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)))[..24];
        private static List<int> ParseIds(string csv) => csv.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToList();
    }
}
