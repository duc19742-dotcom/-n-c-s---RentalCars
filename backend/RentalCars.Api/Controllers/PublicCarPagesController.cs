using System.Net;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Controllers
{
    // Trang xe trả HTML từ server giúp công cụ tìm kiếm đọc được thông tin khi không chạy JavaScript.
    public class PublicCarPagesController : ControllerBase
    {
        private readonly ICarRepository _cars;
        private readonly IHostRepository _hosts;
        private readonly BusinessOptions _business;
        public PublicCarPagesController(ICarRepository cars, IHostRepository hosts, IOptions<BusinessOptions> business)
        {
            _cars = cars;
            _hosts = hosts;
            _business = business.Value;
        }
        private static string E(object? value) => WebUtility.HtmlEncode(value?.ToString()) ?? "";
        [HttpGet("/xe/{id:int}")]
        public async Task<IActionResult> CarPage(int id)
        {
            var c = await _cars.GetByIdAsync(id);
            if (c == null || c.ListingStatus != "Approved" || c.OwnerUserId == null || (await _hosts.GetAsync(c.OwnerUserId.Value))?.Status != "Approved")
                return NotFound();
            var title = c.Brand + " " + c.Model + " cho thuê tại " + c.City;
            var canonical = Uri.TryCreate(_business.PublicBaseUrl, UriKind.Absolute, out var origin) && origin.Scheme == "https" ? $"<link rel='canonical' href='{E(origin.GetLeftPart(UriPartial.Authority))}/xe/{c.Id}'>" : "";
            return Content($"<!doctype html><html lang='vi'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>{E(title)}</title><meta name='description' content='{E(title)}. Xem giá, điều kiện thuê và lịch trống.'>{canonical}<link rel='stylesheet' href='/css/style.css'></head><body class='app-body'><main class='container'><a href='/'>Rental Cars</a><h1>{E(title)}</h1><p>{E(c.Seats)} chỗ · {E(c.Year)} · {E(c.Transmission)} · {E(c.FuelType)}</p><p>Giá ngày thường từ {c.PricePerDay:N0} VND. Giá thực tế được xác nhận theo lịch thuê.</p><p>{E(c.Description)}</p><h2>Điều kiện riêng</h2><p>{E(c.Policies)}</p><a href='/car-details.html?carId={c.Id}'>Xem lịch và gửi yêu cầu thuê</a><a href='/policies.html'>Điều kiện sử dụng</a></main></body></html>", "text/html; charset=utf-8");
        }
        [HttpGet("/sitemap.xml")]
        public async Task<IActionResult> Sitemap()
        {
            if (!Uri.TryCreate(_business.PublicBaseUrl, UriKind.Absolute, out var origin) || origin.Scheme != "https")
                return NotFound();
            var root = origin.GetLeftPart(UriPartial.Authority);
            var cars = await _cars.GetAllAsync();
            var urls = new StringBuilder($"<url><loc>{E(root)}/</loc></url>");
            foreach (var c in cars)
                urls.Append($"<url><loc>{E(root)}/xe/{c.Id}</loc></url>");
            return Content("<?xml version='1.0' encoding='UTF-8'?><urlset xmlns='http://www.sitemaps.org/schemas/sitemap/0.9'>" + urls + "</urlset>", "application/xml; charset=utf-8");
        }
    }
}
