namespace RentalCars.Api.Models
{
    // Mã do chủ xe tài trợ, chỉ áp dụng cho xe của chính chủ đó; không tự trừ tiền của chủ khác.
    public class Promotion
    {
        public int Id
        {
            get; set;
        }
        public int OwnerUserId
        {
            get; set;
        }
        public string Code { get; set; } = "";
        public decimal Percent
        {
            get; set;
        }
        public decimal MaximumDiscount
        {
            get; set;
        }
        public int MaxUses
        {
            get; set;
        }
        public DateTime ExpiresAt
        {
            get; set;
        }
        public bool IsActive { get; set; } = true;
    }
}
