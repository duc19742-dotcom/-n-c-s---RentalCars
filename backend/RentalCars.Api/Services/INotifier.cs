namespace RentalCars.Api.Services
{
    // Ghi thông báo trong web và email vào cùng DbContext; người gọi SaveChanges cùng với nghiệp vụ.
    // Email chỉ được xếp hàng khi tài khoản có địa chỉ email thật (tài khoản demo dùng tên đăng nhập thì bỏ qua).
    public interface INotifier
    {
        void ToUser(int userId, string message, int? bookingId = null, string link = "", bool email = true);
        // Mọi nhân viên và quản trị đang hoạt động; adminOnly cho việc chỉ quản trị xử lý được (duyệt xe, chi tiền).
        void ToStaff(string message, int? bookingId = null, string link = "", bool adminOnly = false);
        Task SaveAsync();
    }
}
