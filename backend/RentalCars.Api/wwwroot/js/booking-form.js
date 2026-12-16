// Luồng: chọn lịch → hỏi báo giá server → khách đồng ý → POST booking kèm giá và phiên bản chính sách.
// Nếu giá thay đổi giữa hai bước, server từ chối và yêu cầu khách xem lại.
function setupDetailBooking(car) {
    const form = document.getElementById("detailBookingForm");
    if (!form) return;
    const start = document.getElementById("detailStartDate"),
        end = document.getElementById("detailEndDate");
    const message = document.getElementById("detailBookingMessage");
    const address = document.getElementById("deliveryAddress"),
        group = document.getElementById("deliveryAddressGroup");
    const params = new URLSearchParams(location.search);
    start.type = end.type = "datetime-local";
    start.min = end.min = Market.localNow();
    start.value = params.get("startDate") || "";
    end.value = params.get("endDate") || "";
    let quote = null,
        sequence = 0;
    const terms = document.createElement("label");
    terms.className = "inline-check";
    terms.innerHTML =
        '<input id="acceptRentalTerms" type="checkbox" required> Tôi đã đọc điều kiện thuê, khoản trả trước, tiền bảo đảm và chính sách dữ liệu. <a href="./policies.html" target="_blank" rel="noopener">Xem chính sách</a>';
    form.append(terms);
    const promotionLabel = document.createElement("label");
    promotionLabel.textContent = "Mã ưu đãi của chủ xe";
    const promotion = document.createElement("input");
    promotion.maxLength = 24;
    promotionLabel.append(promotion);
    form.append(promotionLabel);
    // Kế hoạch thanh toán: trả trước phần giữ chỗ (còn lại trả sau / trả chủ xe khi nhận) hoặc trả hết qua sàn.
    const plan = document.createElement("fieldset");
    plan.className = "pay-plan";
    plan.innerHTML = `<legend>Cách thanh toán</legend>
        <label class="pay-plan-option"><input type="radio" name="paymentPlan" value="Deposit" checked><span><strong>Trả trước để giữ xe</strong><small id="planDepositText">Phần còn lại trả sau hoặc trả chủ xe khi nhận xe</small></span></label>
        <label class="pay-plan-option"><input type="radio" name="paymentPlan" value="Full"><span><strong>Trả hết một lần</strong><small id="planFullText">Không cần mang tiền khi nhận xe</small></span></label>`;
    form.append(plan);
    const quoteDetail = document.createElement("div");
    quoteDetail.className = "quote-detail";
    form.append(quoteDetail);
    function payload() {
        return {
            carId: car.id,
            startDate: start.value,
            endDate: end.value,
            pickupMethod: document.querySelector('input[name="pickupMethod"]:checked')?.value || "AtLocation",
            deliveryAddress: address.value.trim(),
            promotionCode: promotion.value.trim().toUpperCase(),
            paymentPlan: form.querySelector('input[name="paymentPlan"]:checked')?.value || "Deposit",
        };
    }
    async function refreshQuote() {
        const version = ++sequence;
        quote = null;
        const data = payload();
        group.hidden = data.pickupMethod !== "Delivery";
        address.required = !group.hidden;
        document.getElementById("acceptRentalTerms").checked = false;
        if (!data.startDate || !data.endDate) return;
        try {
            const result = await Market.post("/car-search/quote", data);
            if (version !== sequence) return;
            quote = result;
            message.textContent = "";
            document.getElementById("rentalDays").textContent =
                `${result.rentalDays} ngày (làm tròn từng 24 giờ)`;
            document.getElementById("deliveryFee").textContent = Market.money(result.deliveryFee);
            document.getElementById("rentalTotal").textContent = Market.money(result.totalPrice);
            const deposits = {
                None: "Không cần đặt cọc",
                CashAtPickup: `Cọc ${Market.money(result.securityDepositRequired)} tiền mặt khi nhận xe, trả lại khi trả xe`,
                Motorbike: "Cọc xe máy kèm giấy tờ khi nhận xe, trả lại khi trả xe",
                Platform: `Tiền bảo đảm ${Market.money(result.securityDepositRequired)} chuyển qua sàn`,
            };
            document.getElementById("planDepositText").textContent = `Trả ${Market.money(result.depositRequired)} ngay, ${Market.money(result.totalPrice - result.depositRequired)} trả sau hoặc trả chủ xe khi nhận xe`;
            document.getElementById("planFullText").textContent = `Trả ${Market.money(result.totalPrice)} một lần, không cần mang tiền khi nhận xe`;
            quoteDetail.innerHTML = `<dl class="quote-lines"><div><dt>Tiền thuê</dt><dd>${Market.money(result.rentalSubtotal)}</dd></div>${result.discountAmount ? `<div><dt>Ưu đãi</dt><dd>− ${Market.money(result.discountAmount)}</dd></div>` : ""}<div><dt>Đặt cọc</dt><dd>${escapeText(deposits[result.depositMethod] || deposits.CashAtPickup)}</dd></div></dl>
                <p class="quote-note">${result.instantBook ? "<strong>Đặt nhanh:</strong> đơn được xác nhận ngay, thanh toán để giữ xe." : "Chủ xe xác nhận đơn trước, sau đó bạn mới thanh toán."}</p>
                <p class="quote-meta">${escapeText(result.taxNote || "Thông tin thuế và hóa đơn chưa được đơn vị vận hành công bố")} · Chính sách ${escapeText(result.policyVersion)} · Báo giá có hiệu lực đến ${Market.date(result.validUntil)}</p>`;
        } catch (error) {
            if (version === sequence) {
                message.textContent = error.message;
                quoteDetail.textContent = "Chưa có báo giá hợp lệ";
            }
        }
    }
    promotion.addEventListener("change", refreshQuote);
    start.addEventListener("change", refreshQuote);
    end.addEventListener("change", refreshQuote);
    document
        .querySelectorAll('input[name="pickupMethod"]')
        .forEach((input) => input.addEventListener("change", refreshQuote));
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = form.querySelector('button[type="submit"]') || form.querySelector("button");
        if (!localStorage.getItem("token")) {
            message.textContent = "Vui lòng đăng nhập trước khi gửi yêu cầu.";
            return;
        }
        if (!quote || new Date(quote.validUntil) <= new Date()) {
            await refreshQuote();
            message.textContent = "Vui lòng kiểm tra báo giá mới và đồng ý chính sách.";
            return;
        }
        if (!document.getElementById("acceptRentalTerms").checked) return;
        button.disabled = true;
        try {
            const result = await Market.post("/bookings", {
                ...payload(),
                expectedTotal: quote.totalPrice,
                quoteFingerprint: quote.fingerprint,
                policyVersion: quote.policyVersion,
                acceptedTerms: true,
            });
            location.href = `./trip.html?id=${result.id}`;
        } catch (error) {
            message.textContent = error.message;
        } finally {
            button.disabled = false;
        }
    });
    refreshQuote();
}
