// Nhãn tiếng Việt cho luật rủi ro; dùng ở trang cảnh báo và huy hiệu tại màn duyệt hồ sơ.
const RiskLabels = {
    rules: {
        CancelPattern: "Đặt rồi hủy nhiều lần",
        RapidBooking: "Đặt dồn dập",
        OverlappingBookings: "Giữ nhiều xe trùng giờ",
        AmountOutlier: "Giá trị đơn lệch mẫu",
        OverpaymentPattern: "Chuyển thừa nhiều lần",
        DuplicateDocument: "Ảnh giấy tờ dùng lại",
        DuplicateLicenseNumber: "Số GPLX trùng",
        SharedBankAccount: "Tài khoản ngân hàng dùng chung",
    },
    severities: { High: "Cao", Medium: "Trung bình", Low: "Thấp" },
    statuses: { Open: "Chưa xử lý", InReview: "Đang kiểm tra", Confirmed: "Xác nhận bất thường", Dismissed: "Không vi phạm" },
    sources: {
        DriverLicenseFront: "GPLX mặt trước",
        DriverLicenseBack: "GPLX mặt sau",
        HostIdentity: "Giấy tờ chủ xe",
        CarRegistration: "Đăng ký xe",
        CarInspection: "Đăng kiểm",
        CarInsurance: "Bảo hiểm",
    },
    rule: (value) => RiskLabels.rules[value] || value,
    badge: (severity) =>
        `<span class="risk-badge risk-badge--${escapeText(severity)}">${escapeText(RiskLabels.severities[severity] || severity)}</span>`,
};

// Gắn huy hiệu rủi ro vào các phần tử [data-risk-user] trong container (màn duyệt GPLX/chủ xe).
async function loadRiskBadges(container) {
    const holders = [...container.querySelectorAll("[data-risk-user]")];
    const ids = [...new Set(holders.map((h) => Number(h.dataset.riskUser)).filter((id) => id > 0))];
    if (!ids.length) return;
    try {
        const response = await fetch(`${API_BASE_URL}/risk-alerts/summary?userIds=${ids.join(",")}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        if (!response.ok) return;
        const summary = await response.json();
        if (!summary || Array.isArray(summary)) return;
        for (const holder of holders) {
            const item = summary[holder.dataset.riskUser];
            if (item)
                holder.innerHTML = `<a href="./risk-alerts.html?userId=${Number(holder.dataset.riskUser)}&status=">⚠ ${RiskLabels.badge(item.severity)} ${item.open} cảnh báo rủi ro</a>`;
        }
    } catch {
        /* Không chặn màn duyệt nếu không tải được cảnh báo. */
    }
}
