namespace RentalCars.Api.Services
{
    // Vị trí công khai của xe: chỉ quận/huyện và tọa độ đã làm lệch, để không lộ nơi đậu xe của chủ xe.
    public static class GeoArea
    {
        // "12 Hàng Bài, Hoàn Kiếm, Hà Nội" -> "Hoàn Kiếm, Hà Nội".
        public static string Area(string? location, string? city)
        {
            var parts = (location ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            var last = string.IsNullOrWhiteSpace(city) ? parts.LastOrDefault() ?? "" : city.Trim();
            var district = parts.Length >= 3 ? parts[^2] : parts.Length == 2 && !parts[1].Equals(last, StringComparison.OrdinalIgnoreCase) ? parts[1] : "";
            return district.Length > 0 && !district.Equals(last, StringComparison.OrdinalIgnoreCase) ? $"{district}, {last}" : last;
        }

        // Lệch cố định 250–600 m theo mã xe: mỗi lần tải ra cùng một điểm nên không thể lấy trung bình để tìm vị trí thật.
        public static (double Lat, double Lng)? Approximate(int carId, double? lat, double? lng)
        {
            if (lat == null || lng == null)
                return null;
            var seed = unchecked((uint)(carId * 2654435761L));
            var angle = seed % 3600 / 3600d * 2 * Math.PI;
            var meters = 250 + seed / 3600 % 350;
            var dLat = meters * Math.Cos(angle) / 111320;
            var dLng = meters * Math.Sin(angle) / (111320 * Math.Cos(lat.Value * Math.PI / 180));
            return (Math.Round(lat.Value + dLat, 4), Math.Round(lng.Value + dLng, 4));
        }
    }
}
