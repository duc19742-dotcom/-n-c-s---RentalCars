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
        public static void Event(Booking b, int? actor, string action, string description)
            => b.Events.Add(new BookingEvent { ActorUserId = actor, Action = action, Description = description });
    }
}
