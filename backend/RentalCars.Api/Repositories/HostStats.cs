namespace RentalCars.Api.Repositories
{
    // Số liệu tổng hợp của chủ xe hiển thị cho khách. Tỷ lệ và thời gian để trống khi chưa có đơn nào để tính.
    public sealed record HostStats(int Cars, int Trips, double? Rating, int ReviewCount, int? ResponseRate, int? ResponseMinutes, int? ApprovalRate);
}
