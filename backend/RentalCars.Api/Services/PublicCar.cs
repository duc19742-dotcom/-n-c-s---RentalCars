using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    // Thông tin xe cho người chưa đặt: không có biển số, địa chỉ chi tiết, giấy tờ hay ghi chú kiểm duyệt.
    // Vị trí chỉ đến quận/huyện, tọa độ đã làm lệch vài trăm mét.
    public static class PublicCar
    {
        public static object Card(CarListing item, QuoteDto? quote = null)
        {
            var c = item.Car;
            var point = GeoArea.Approximate(c.Id, c.Latitude, c.Longitude);
            return new
            {
                c.Id,
                hostId = c.OwnerUserId,
                c.Brand,
                c.Model,
                c.Year,
                c.City,
                area = GeoArea.Area(c.RentalLocation, c.City),
                c.Seats,
                c.Transmission,
                c.FuelType,
                c.PricePerDay,
                c.WeekendPrice,
                c.InstantBook,
                c.DepositMethod,
                securityDeposit = c.DepositMethod == "None" ? 0 : c.SecurityDeposit,
                c.DailyKmLimit,
                c.DeliveryEnabled,
                c.ImageUrl,
                rating = item.Rating == null ? (double?)null : Math.Round(item.Rating.Value, 1),
                item.ReviewCount,
                item.TripCount,
                lat = point?.Lat,
                lng = point?.Lng,
                // Tổng tiền thuê cho đúng khoảng ngày đang tìm (chưa gồm phí giao xe).
                quote = quote == null ? null : new { quote.TotalPrice, quote.RentalDays, quote.ExtraHours }
            };
        }

        public static object Detail(CarListing item, decimal lateFeePerHour, decimal deliveryFeePerKm, int deliveryMaxKm)
        {
            var c = item.Car;
            var point = GeoArea.Approximate(c.Id, c.Latitude, c.Longitude);
            return new
            {
                c.Id,
                hostId = c.OwnerUserId,
                c.Brand,
                c.Model,
                c.Year,
                c.City,
                area = GeoArea.Area(c.RentalLocation, c.City),
                c.Seats,
                c.Transmission,
                c.FuelType,
                c.Status,
                c.ListingStatus,
                c.PricePerDay,
                c.WeekendPrice,
                c.HolidayPrice,
                c.InstantBook,
                c.DepositMethod,
                securityDeposit = c.DepositMethod == "None" ? 0 : c.SecurityDeposit,
                c.DailyKmLimit,
                c.ExtraKmPrice,
                lateFeePerHour = c.LateFeePerHour ?? lateFeePerHour,
                c.DeliveryEnabled,
                deliveryFeePerKm = c.DeliveryFeePerKm ?? deliveryFeePerKm,
                deliveryMaxKm = c.DeliveryMaxKm ?? deliveryMaxKm,
                hasLocation = point != null,
                c.ImageUrl,
                images = c.Images.OrderBy(i => i.SortOrder).ThenBy(i => i.Id).Select(i => new { i.ImageUrl, i.SortOrder }),
                c.Description,
                c.Characteristics,
                c.Amenities,
                c.Policies,
                rating = item.Rating == null ? (double?)null : Math.Round(item.Rating.Value, 1),
                item.ReviewCount,
                item.TripCount,
                lat = point?.Lat,
                lng = point?.Lng
            };
        }
    }
}
