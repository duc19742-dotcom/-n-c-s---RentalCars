using System.Net;
using System.Text.Json;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class BookingDocumentService : IBookingDocumentService
    {
        private readonly IRentalRepository _repository;
        private readonly IWebHostEnvironment _environment;
        public BookingDocumentService(IRentalRepository repository, IWebHostEnvironment environment)
        {
            _repository = repository;
            _environment = environment;
        }
        // Dựng bản hợp đồng in được từ dữ liệu snapshot và phụ lục, luôn escape nội dung.
        public async Task<string> ContractAsync(int id, int userId, bool isStaff)
        {
            var b = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Read(b, userId, isStaff);
            if (b.Contract == null)
                throw new BusinessRuleException("Chưa có hợp đồng");
            string E(object? value) => WebUtility.HtmlEncode(value?.ToString()) ?? "";
            // Đọc snapshot ban đầu thay vì tên/giá xe hiện tại; phụ lục gia hạn được trình bày riêng.
            var quote = string.IsNullOrEmpty(b.QuoteSnapshot) ? null : JsonSerializer.Deserialize<RentalCars.Api.Dtos.QuoteDto>(b.QuoteSnapshot);
            var name = b.User.FullName;
            if (!string.IsNullOrEmpty(b.Contract.DocumentSnapshot))
            {
                using var document = JsonDocument.Parse(b.Contract.DocumentSnapshot);
                if (document.RootElement.TryGetProperty("customer", out var customer))
                    name = customer.GetString() ?? name;
                if (document.RootElement.TryGetProperty("QuoteSnapshot", out var original))
                    quote = JsonSerializer.Deserialize<RentalCars.Api.Dtos.QuoteDto>(original.GetString() ?? "{}");
            }
            var rows = new[] { ("Khách thuê",name), ("Chủ xe (mã tài khoản)",b.HostUserId?.ToString() ?? "Đơn vị quản lý"),
                ("Xe",quote?.CarName ?? b.Car.Brand+" "+b.Car.Model), ("Biển số",isStaff || userId == b.HostUserId || RentalAccess.ContactVisible(b.Status) ? quote?.LicensePlate ?? b.Car.LicensePlate : "Hiển thị sau khi đơn được xác nhận"),
                ("Nhận xe",(quote?.StartDate ?? b.StartDate).ToString("dd/MM/yyyy HH:mm")), ("Trả xe ban đầu",(quote?.EndDate ?? b.EndDate).ToString("dd/MM/yyyy HH:mm")),
                ("Tổng tiền thuê đã chốt",(quote?.TotalPrice ?? b.TotalPrice).ToString("N0")+" VND"), ("Tiền giữ chỗ",b.DepositRequired.ToString("N0")+" VND"),
                ("Cọc / tài sản thế chấp", b.DepositMethod switch
                {
                    "None" => "Không cần cọc",
                    "Motorbike" => "Thế chấp xe máy và giấy tờ (giá trị khoảng " + b.SecurityDepositRequired.ToString("N0") + " VND), giao trực tiếp chủ xe khi nhận xe",
                    "Platform" => b.SecurityDepositRequired.ToString("N0") + " VND chuyển qua sàn",
                    _ => b.SecurityDepositRequired.ToString("N0") + " VND tiền mặt, giao trực tiếp chủ xe khi nhận xe, hoàn lại khi trả xe"
                }), ("Phiên bản chính sách",quote?.PolicyVersion ?? "Đơn cũ") };
            var table = string.Join("", rows.Select(row => $"<tr><th>{E(row.Item1)}</th><td>{E(row.Item2)}</td></tr>"));
            var annex = string.Join("", b.ChangeRequests.Where(c => c.Status == "Approved").Select(c => $"<li>Gia hạn đến {c.NewEndDate:dd/MM/yyyy HH:mm}; bổ sung {c.AdditionalPrice:N0} VND.</li>"));
            annex += string.Join("", b.EarlyReturnRefunds.Where(r => r.Status == "Approved").Select(r => $"<li>Hai bên đồng ý giảm/hoàn trả sớm {r.Amount:N0} VND: {E(r.Reason)}</li>"));
            return $"<!doctype html><html lang='vi'><meta charset='utf-8'><title>{E(b.Contract.ContractNumber)}</title><style>body{{font-family:Arial;max-width:800px;margin:30px auto;line-height:1.6}}table{{width:100%;border-collapse:collapse}}td,th{{text-align:left;padding:10px;border:1px solid #ddd}}pre{{white-space:pre-wrap}}</style><body><h1>Hợp đồng thuê xe tự lái</h1><p>Số: {E(b.Contract.ContractNumber)}</p><table>{table}</table><h2>Điều kiện riêng đã chốt</h2><p>{E(quote?.CarPolicies)}</p><h2>Điều khoản</h2><pre>{E(b.Contract.Terms)}</pre><h2>Phụ lục</h2><ul>{annex}</ul><p>Giờ giao nhận theo giờ Việt Nam. Xác nhận giao nhận và giao dịch tiền được lưu riêng trong lịch sử chuyến. Tài liệu này không thay thế chữ ký số hoặc việc rà soát hợp đồng của đơn vị vận hành.</p></body></html>";
        }

        // Chỉ cấp ảnh nằm trong bằng chứng của booking mà người dùng được phép xem.
        public async Task<string> ImagePathAsync(int id, int userId, bool isStaff, string source)
        {
            var b = await _repository.GetAsync(id) ?? throw new BusinessRuleException("Không tìm thấy booking");
            RentalAccess.Read(b, userId, isStaff);
            var urls = new List<string>();
            if (b.HandoverReport != null)
            {
                urls.AddRange(JsonSerializer.Deserialize<List<string>>(b.HandoverReport.PhotoUrlsJson) ?? []);
                urls.AddRange(JsonSerializer.Deserialize<List<string>>(b.HandoverReport.CustomerPhotoUrlsJson ?? "[]") ?? []);
            }
            if (b.ReturnReport != null)
            {
                urls.AddRange(JsonSerializer.Deserialize<List<string>>(b.ReturnReport.PhotoUrlsJson) ?? []);
                urls.AddRange(JsonSerializer.Deserialize<List<string>>(b.ReturnReport.CustomerPhotoUrlsJson ?? "[]") ?? []);
            }
            foreach (var revision in b.Events.Where(e => e.Action is "HandoverRevision" or "ReturnRevision"))
            {
                using var doc = JsonDocument.Parse(revision.Description);
                if (doc.RootElement.TryGetProperty("PhotoUrlsJson", out var photos))
                    urls.AddRange(JsonSerializer.Deserialize<List<string>>(photos.GetString() ?? "[]") ?? []);
            }
            if (!urls.Contains(source))
                throw new BusinessRuleException("Ảnh không thuộc biên bản của chuyến này");
            var parts = source.Split('/');
            if (parts.Length != 6 || parts[1] != "api" || parts[2] != "uploads" || parts[3] != "license" || !int.TryParse(parts[4], out _) || Path.GetFileName(parts[5]) != parts[5])
                throw new BusinessRuleException("Đường dẫn ảnh không hợp lệ");
            return Path.Combine(_environment.ContentRootPath, "App_Data", "licenses", parts[4], parts[5]);
        }
    }
}
