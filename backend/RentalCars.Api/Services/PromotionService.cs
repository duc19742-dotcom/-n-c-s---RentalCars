using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class PromotionService : IPromotionService
    {
        private readonly IPromotionRepository _repository;
        private readonly IHostRepository _hosts;
        public PromotionService(IPromotionRepository repository, IHostRepository hosts)
        {
            _repository = repository;
            _hosts = hosts;
        }
        // Kiểm tra mã đúng chủ tài trợ, hạn/lượt; giảm tiền thuê trước khi tính hoa hồng.
        public async Task ApplyAsync(QuoteDto quote, int ownerId, string? code, bool reserve = false)
        {
            if (string.IsNullOrWhiteSpace(code))
                return;
            code = code.Trim().ToUpperInvariant();
            var promo = await _repository.GetAsync(code, reserve);
            if (promo == null || promo.OwnerUserId != ownerId || !promo.IsActive || promo.ExpiresAt <= DateTime.UtcNow || await _repository.UsedAsync(code) >= promo.MaxUses)
                throw new BusinessRuleException("Mã ưu đãi không hợp lệ, hết lượt hoặc không áp dụng cho chủ xe này");
            var discount = Math.Min(promo.MaximumDiscount, decimal.Floor(quote.RentalSubtotal * promo.Percent / 100));
            var ratio = quote.DepositPercent / 100;
            quote.DiscountAmount = discount;
            quote.PromotionCode = code;
            quote.TotalPrice -= discount;
            quote.DepositRequired = decimal.Ceiling(quote.TotalPrice * ratio);
            quote.CommissionAmount = decimal.Round((quote.RentalSubtotal - discount) * quote.CommissionPercent / 100, 0);
        }
        public async Task<object> ListAsync(int ownerId) => await _repository.ListAsync(ownerId);
        // Chủ đã duyệt tạo mã ưu đãi chỉ áp dụng cho xe của mình.
        public async Task CreateAsync(int ownerId, PromotionDto dto)
        {
            if ((await _hosts.GetAsync(ownerId))?.Status != "Approved" || dto.ExpiresAt <= DateTime.UtcNow)
                throw new BusinessRuleException("Chủ xe chưa được duyệt hoặc mã đã hết hạn");
            await _repository.AddAsync(new Promotion { OwnerUserId = ownerId, Code = dto.Code, Percent = dto.Percent, MaximumDiscount = dto.MaximumDiscount, MaxUses = dto.MaxUses, ExpiresAt = dto.ExpiresAt });
        }
    }
}
