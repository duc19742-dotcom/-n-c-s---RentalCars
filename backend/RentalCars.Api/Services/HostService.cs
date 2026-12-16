using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class HostService : IHostService
    {
        private readonly IHostRepository _repository;
        private readonly PrivateDocumentValidator _documents;
        private readonly ISupportRepository _support;
        private readonly IFraudDetectionService _fraud;
        public HostService(IHostRepository repository, PrivateDocumentValidator documents, ISupportRepository support, IFraudDetectionService fraud)
        {
            _repository = repository;
            _documents = documents;
            _support = support;
            _fraud = fraud;
        }
        public async Task<object> AuditAsync() => await _repository.AuditAsync();
        // Đổi tài khoản nhận tiền sau khi đối chiếu ticket; khoản chi cũ giữ snapshot.
        public async Task UpdateBankAsync(int userId, int staffId, HostBankUpdateDto dto)
        {
            var host = await _repository.GetAsync(userId) ?? throw new BusinessRuleException("Không tìm thấy chủ xe");
            var ticket = await _support.GetAsync(dto.SupportTicketId);
            if (ticket == null || ticket.UserId != userId || ticket.Status == "Resolved")
                throw new BusinessRuleException("Cần yêu cầu hỗ trợ đang mở của chính chủ xe để đối chiếu việc đổi tài khoản");
            host.BankName = dto.BankName.Trim();
            host.BankAccount = dto.Account.Trim();
            host.BankAccountHolder = dto.Holder.Trim();
            host.ReviewNote = $"Đổi tài khoản theo yêu cầu #{dto.SupportTicketId}: {dto.Reason}";
            await _repository.SaveProfileAsync(host, staffId, "BankAccountChanged");
            // Khoản quyết toán đã tạo giữ nguyên snapshot tài khoản; nhân viên phải kiểm tra trước khi chuyển.
        }
        public async Task<object> AllProfilesAsync() => await _repository.AllProfilesAsync();
        public async Task SuspendAsync(int userId, int staffId, bool suspended, string note)
        {
            var h = await _repository.GetAsync(userId) ?? throw new BusinessRuleException("Không tìm thấy chủ xe");
            if (h.Status is not ("Approved" or "Suspended") || string.IsNullOrWhiteSpace(note))
                throw new BusinessRuleException("Cần hồ sơ đã duyệt và lý do thay đổi trạng thái");
            h.Status = suspended ? "Suspended" : "Approved";
            h.ReviewNote = note;
            await _repository.SaveProfileAsync(h, staffId, "HostStatusChanged");
        }
        public async Task AssignLegacyCarAsync(int carId, int ownerId, int staffId)
        {
            var car = await _repository.CarAsync(carId) ?? throw new BusinessRuleException("Không tìm thấy xe");
            if (car.OwnerUserId != null || (await _repository.GetAsync(ownerId))?.Status != "Approved")
                throw new BusinessRuleException("Chỉ gán xe cũ chưa có chủ cho hồ sơ chủ xe đã duyệt");
            car.OwnerUserId = ownerId;
            car.ListingStatus = "Pending";
            await _repository.SaveCarAsync(car, staffId);
        }
        // Hồ sơ công khai chỉ có tên và thời gian tham gia; tuyệt đối không trả ngân hàng/giấy tờ.
        public async Task<object?> PublicProfileAsync(int userId)
        {
            var host = await _repository.GetAsync(userId);
            return host?.Status == "Approved" ? new
            {
                host.UserId,
                host.DisplayName,
                host.CreatedAt
            } : null;
        }
        public async Task<object?> ProfileAsync(int userId) => await _repository.GetAsync(userId);
        // Khách gửi hồ sơ chủ xe; chỉ hồ sơ mới hoặc bị từ chối được gửi lại.
        public async Task RegisterAsync(int userId, RegisterHostDto dto)
        {
            if (!dto.AcceptTerms || !_documents.BelongsTo(dto.IdentityDocumentUrl, userId))
                throw new BusinessRuleException("Cần đồng ý điều khoản chủ xe và tải giấy tờ hợp lệ");
            var profile = await _repository.GetAsync(userId) ?? new HostProfile { UserId = userId };
            if (profile.Id != 0 && profile.Status is "Pending" or "Approved" or "Suspended")
                throw new BusinessRuleException("Hồ sơ đang chờ duyệt, đã được duyệt hoặc bị khóa; vui lòng liên hệ hỗ trợ để đổi thông tin");
            profile.DisplayName = dto.DisplayName.Trim();
            profile.PhoneNumber = dto.PhoneNumber.Trim();
            profile.BankName = dto.BankName.Trim();
            profile.BankAccount = dto.BankAccount.Trim();
            profile.BankAccountHolder = dto.BankAccountHolder.Trim();
            profile.IdentityDocumentUrl = dto.IdentityDocumentUrl;
            profile.Status = "Pending";
            profile.ReviewNote = "";
            await _repository.SaveProfileAsync(profile, userId, "HostRegistration");
            await _fraud.OnHostRegisteredAsync(userId, profile.IdentityDocumentUrl, profile.BankAccount);
        }
        public async Task<object> PendingAsync() => await _repository.PendingAsync();
        // Admin duyệt hồ sơ chủ xe; role của tài khoản không được tự nâng lên Admin.
        public async Task ReviewAsync(int userId, int staffId, ReviewHostDto dto)
        {
            if (!dto.Approve && string.IsNullOrWhiteSpace(dto.Note))
                throw new BusinessRuleException("Cần ghi lý do từ chối để người gửi biết cách xử lý");
            var profile = await _repository.GetAsync(userId) ?? throw new BusinessRuleException("Không tìm thấy chủ xe");
            if (profile.Status != "Pending")
                throw new BusinessRuleException("Hồ sơ không còn chờ duyệt");
            profile.Status = dto.Approve ? "Approved" : "Rejected";
            profile.ReviewNote = dto.Note;
            await _repository.SaveProfileAsync(profile, staffId, "HostReviewed");
        }
        public async Task<object> CarsAsync(int userId) => await _repository.CarsAsync(userId);
        // Chỉ chủ sở hữu hoặc Admin đọc đường dẫn giấy tờ xe.
        public async Task<object> DocumentsAsync(int carId, int userId, bool isAdmin)
        {
            var car = await _repository.CarAsync(carId);
            if (car == null || !isAdmin && car.OwnerUserId != userId)
                throw new BusinessRuleException("Không có quyền xem giấy tờ xe");
            return new
            {
                car.RegistrationDocumentUrl,
                car.InspectionDocumentUrl,
                car.InsuranceDocumentUrl,
                rowVersion = Convert.ToBase64String(car.RowVersion)
            };
        }
        public async Task<object> PendingCarsAsync() => await _repository.CarsAsync(null, true);
        // Chủ xe chỉ sửa xe của mình. Mọi thay đổi thông tin đều phải được sàn kiểm duyệt lại.
        // Chủ xe tạo/sửa xe của mình; kiểm tra giấy tờ và đưa về hàng chờ kiểm duyệt.
        public async Task<int> SaveCarAsync(int userId, int? carId, HostCarDto dto)
        {
            if ((await _repository.GetAsync(userId))?.Status != "Approved")
                throw new BusinessRuleException("Bạn chưa được duyệt làm chủ xe");
            var car = carId.HasValue ? await _repository.CarAsync(carId.Value) : new Car { OwnerUserId = userId };
            if (car == null || car.OwnerUserId != userId)
                throw new BusinessRuleException("Bạn không có quyền sửa xe này");
            if (car.Id != 0 && dto.RowVersion != Convert.ToBase64String(car.RowVersion))
                throw new BusinessRuleException("Thông tin xe đã thay đổi ở phiên khác. Tải lại trước khi sửa.");
            if (dto.Seats > 9)
                throw new BusinessRuleException("Phiên bản sàn hiện hỗ trợ xe tự lái tối đa 9 chỗ");
            if (dto.Seats == null || dto.Year == null || string.IsNullOrWhiteSpace(dto.City) ||
                dto.Transmission is not ("Automatic" or "Manual") || dto.FuelType is not ("Petrol" or "Diesel" or "Electric" or "Hybrid"))
                throw new BusinessRuleException("Cần khai báo đầy đủ thông số xe");
            if (dto.InspectionExpiresOn.Date < RentalClock.VietnamNow.Date || dto.InsuranceExpiresOn.Date < RentalClock.VietnamNow.Date)
                throw new BusinessRuleException("Đăng kiểm hoặc bảo hiểm đã hết hạn");
            if (new[] { dto.RegistrationDocumentUrl, dto.InspectionDocumentUrl, dto.InsuranceDocumentUrl }.Any(url => !_documents.BelongsTo(url, userId)))
                throw new BusinessRuleException("Giấy tờ xe phải được tải bằng tài khoản chủ xe");
            if (dto.PricePerDay <= 0 || dto.WeekendPrice <= 0 || dto.SecurityDeposit < 0 || dto.ExtraKmPrice < 0 || dto.DailyKmLimit <= 0 || dto.ImageUrls.Count > 12)
                throw new BusinessRuleException("Giá, giới hạn km hoặc số ảnh không hợp lệ");
            if (car.Id != 0 && await _repository.HasActiveBookingAsync(car.Id) &&
                (car.LicensePlate != dto.LicensePlate.Trim().ToUpperInvariant() || car.Brand != dto.Brand || car.Model != dto.Model))
                throw new BusinessRuleException("Xe đang có đơn chưa kết thúc; không được thay đổi danh tính xe đã cam kết");
            car.Brand = dto.Brand;
            car.Model = dto.Model;
            car.LicensePlate = dto.LicensePlate.Trim().ToUpperInvariant();
            car.PricePerDay = dto.PricePerDay;
            car.WeekendPrice = dto.WeekendPrice;
            car.Status = dto.Status;
            car.City = dto.City;
            car.Seats = dto.Seats;
            car.Year = dto.Year;
            car.Transmission = dto.Transmission;
            car.FuelType = dto.FuelType;
            car.DailyKmLimit = dto.DailyKmLimit;
            car.ExtraKmPrice = dto.ExtraKmPrice;
            car.SecurityDeposit = dto.SecurityDeposit;
            car.InstantBook = dto.InstantBook;
            car.DepositMethod = dto.DepositMethod;
            car.RentalLocation = dto.RentalLocation;
            car.Description = dto.Description;
            car.Characteristics = dto.Characteristics;
            car.Amenities = dto.Amenities;
            car.Policies = dto.Policies;
            car.ImageUrl = dto.ImageUrls.FirstOrDefault() ?? dto.ImageUrl;
            // Ảnh cũ được giữ trong lịch sử file; thay collection để tránh nhân bản ảnh trong DB.
            car.Images.Clear();
            foreach (var url in dto.ImageUrls)
                car.Images.Add(new CarImage { ImageUrl = url });
            car.RegistrationDocumentUrl = dto.RegistrationDocumentUrl;
            car.InspectionDocumentUrl = dto.InspectionDocumentUrl;
            car.InsuranceDocumentUrl = dto.InsuranceDocumentUrl;
            car.InspectionExpiresOn = dto.InspectionExpiresOn.Date;
            car.InsuranceExpiresOn = dto.InsuranceExpiresOn.Date;
            car.ListingStatus = "Pending";
            car.ListingReviewNote = "";
            await _repository.SaveCarAsync(car, userId);
            await _fraud.OnCarDocumentsSavedAsync(userId, car.RegistrationDocumentUrl, car.InspectionDocumentUrl, car.InsuranceDocumentUrl);
            return car.Id;
        }
        // Admin đối chiếu đúng phiên bản xe đã xem rồi mới công khai.
        public async Task ReviewCarAsync(int carId, int staffId, ReviewHostDto dto)
        {
            if (!dto.Approve && string.IsNullOrWhiteSpace(dto.Note))
                throw new BusinessRuleException("Cần ghi lý do từ chối để người gửi biết cách xử lý");
            var car = await _repository.CarAsync(carId) ?? throw new BusinessRuleException("Không tìm thấy xe");
            if (dto.RowVersion != Convert.ToBase64String(car.RowVersion))
                throw new BusinessRuleException("Xe đã được cập nhật. Tải lại hồ sơ trước khi kiểm duyệt.");
            if (car.ListingStatus != "Pending" || car.OwnerUserId == null || (await _repository.GetAsync(car.OwnerUserId.Value))?.Status != "Approved")
                throw new BusinessRuleException("Xe hoặc chủ xe chưa đủ điều kiện duyệt");
            if (dto.Approve && (car.InspectionExpiresOn < RentalClock.VietnamNow.Date || car.InsuranceExpiresOn < RentalClock.VietnamNow.Date))
                throw new BusinessRuleException("Giấy tờ xe đã hết hạn");
            car.ListingStatus = dto.Approve ? "Approved" : "Rejected";
            car.ListingReviewNote = dto.Note;
            await _repository.SaveCarAsync(car, staffId);
        }
        public async Task<object> PayoutsAsync(int? hostId) => await _repository.PayoutsAsync(hostId);
    }
}
