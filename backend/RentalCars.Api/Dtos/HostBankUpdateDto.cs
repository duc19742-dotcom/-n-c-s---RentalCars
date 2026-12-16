using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class HostBankUpdateDto : RefundAccountDto
    {
        [Range(1, int.MaxValue)]
        public int SupportTicketId
        {
            get; set;
        }
        [Required, StringLength(1000)] public string Reason { get; set; } = "";
    }
}
