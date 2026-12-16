namespace RentalCars.Api.Models
{
    public class PasswordResetOtp
    {
        public int Id
        {
            get; set;
        }
        public string Email { get; set; } = string.Empty;
        public string OtpCode { get; set; } = string.Empty;
        public DateTime ExpireAt
        {
            get; set;
        }
        public int FailedAttempts
        {
            get; set;
        }
        public bool IsUsed { get; set; } = false;

    }
}
