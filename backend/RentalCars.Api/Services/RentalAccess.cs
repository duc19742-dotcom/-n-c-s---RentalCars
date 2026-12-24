using RentalCars.Api.Models;
namespace RentalCars.Api.Services
{
    public static class RentalAccess
    {
        public static void Customer(Booking booking, int userId)
        {
            if (booking.UserId != userId)
                throw new BusinessRuleException("Bạn không có quyền với booking này");
        }
        public static void Host(Booking booking, int userId, bool isAdmin)
        {
            if (!isAdmin && booking.HostUserId != userId)
                throw new BusinessRuleException("Booking không thuộc xe của bạn");
        }
        public static void Read(Booking booking, int userId, bool isStaff)
        {
            if (!isStaff && booking.UserId != userId && booking.HostUserId != userId)
                throw new BusinessRuleException("Bạn không có quyền xem booking này");
        }
        // Khách và chủ xe chỉ thấy số điện thoại, địa chỉ chính xác và biển số của nhau khi đơn đã được xác nhận.
        public static bool ContactVisible(string status) => status is "Confirmed" or "AwaitingHandoverConfirmation" or "InProgress" or "AwaitingReturnConfirmation" or "Completed";
        public static void Event(Booking b, int? actor, string action, string description)
            => b.Events.Add(new BookingEvent { ActorUserId = actor, Action = action, Description = description });
    }
}
