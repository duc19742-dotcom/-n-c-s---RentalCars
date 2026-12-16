namespace RentalCars.Api.Options
{
    // Không hardcode danh tính doanh nghiệp, số hotline hoặc quyền lợi bảo hiểm chưa được xác nhận.
    public class BusinessOptions
    {
        public string Name { get; set; } = "Rental Cars";
        public string TaxNote { get; set; } = "";
        public string PublicBaseUrl { get; set; } = "";
        public string LegalName { get; set; } = "";
        public string TaxCode { get; set; } = "";
        public string Address { get; set; } = "";
        public string Phone { get; set; } = "";
        public string Email { get; set; } = "";
        public string SupportHours { get; set; } = "";
        public string ZaloUrl { get; set; } = "";
        public int PersonalDataRetentionDays { get; set; } = 365;
    }
}
