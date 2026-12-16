using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    // Khách bấm "Thanh toán": tạo (hoặc dùng lại) một khoản chờ chuyển kèm mã VietQR.
    public class PayDto
    {
        [RegularExpression("^(Rental|ExtraFee)$")] public string Kind { get; set; } = "Rental";
        // Rental: "Deposit" (đủ tiền giữ chỗ) hoặc "Full" (trả hết phần còn lại).
        [RegularExpression("^(Deposit|Full)?$")] public string Plan { get; set; } = "";
    }
    // Khách xác nhận biên bản, có thể kèm ảnh tự chụp.
    public class ConfirmInspectionDto
    {
        [MaxLength(12)] public List<string> PhotoUrls { get; set; } = [];
    }
    // Admin ghi nhận đã chi nhiều khoản quyết toán bằng một lệnh chuyển gộp.
    public class PayoutBatchDto
    {
        [MinLength(1), MaxLength(200)] public List<int> BookingIds { get; set; } = [];
        [Required, StringLength(80)] public string BankReference { get; set; } = "";
    }
    // Dữ liệu webhook theo định dạng SePay (https://developer.sepay.vn); các cổng khác ánh xạ về đây.
    public class BankTransferDto
    {
        public long Id
        {
            get; set;
        }
        public string Gateway { get; set; } = "";
        public string TransactionDate { get; set; } = "";
        public string AccountNumber { get; set; } = "";
        public string? Code
        {
            get; set;
        }
        public string Content { get; set; } = "";
        public string TransferType { get; set; } = "in";
        public decimal TransferAmount
        {
            get; set;
        }
        public string ReferenceCode { get; set; } = "";
        public string Description { get; set; } = "";
    }
}
