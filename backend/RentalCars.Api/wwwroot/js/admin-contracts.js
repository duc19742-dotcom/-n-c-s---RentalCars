// Danh sách hợp đồng: chỉ xem và in (ô tìm, phân trang do enhance.js gắn vào bảng). Hợp đồng do hệ thống lập khi chuyến được xác nhận.
const CONTRACT_STATUS = { Active: "Hiệu lực", Draft: "Nháp", Signed: "Đã ký", Completed: "Hoàn tất", Cancelled: "Đã hủy" };
let contracts = [];

function contractRow(contract) {
    const status = CONTRACT_STATUS[contract.status] || contract.status;
    const tone = { Completed: "done", Cancelled: "danger", Draft: "wait" }[contract.status] || "ok";
    return `<tr>
        <td class="cell-title">${escapeText(contract.contractNumber)}<small>${formatDateTime(contract.createdAt)}</small></td>
        <td><a href="./trip.html?id=${Number(contract.bookingId)}">#${Number(contract.bookingId)}</a></td>
        <td>${escapeText(contract.customerName)}</td>
        <td>${escapeText(contract.carName)}</td>
        <td><span class="trip-chip trip-chip--${tone}">${escapeText(status)}</span></td>
        <td class="table-actions"><button type="button" class="table-action" data-print="${Number(contract.id)}">In / PDF</button></td>
    </tr>`;
}
function renderContracts() {
    document.getElementById("contractList").innerHTML = contracts.length
        ? `<div class="table-wrap"><table><thead><tr><th>Hợp đồng</th><th>Chuyến</th><th>Khách thuê</th><th>Xe</th><th>Trạng thái</th><th></th></tr></thead><tbody>${contracts.map(contractRow).join("")}</tbody></table></div>`
        : '<p class="trip-empty">Chưa có hợp đồng nào.</p>';
}
function printContract(contract) {
    printDocument({
        title: "Hợp đồng thuê xe tự lái",
        kind: `Chuyến #${contract.bookingId}`,
        number: contract.contractNumber,
        rows: [
            ["Số hợp đồng", contract.contractNumber],
            ["Mã chuyến", `#${contract.bookingId}`],
            ["Bên thuê", contract.customerName],
            ["Xe thuê", contract.carName],
            ["Ngày lập", formatDateTime(contract.createdAt)],
            ["Trạng thái", CONTRACT_STATUS[contract.status] || contract.status],
        ],
        sections: [["Điều khoản", contract.terms]],
    });
}
document.getElementById("contractList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-print]");
    const contract = button && contracts.find((item) => String(item.id) === button.dataset.print);
    if (contract) printContract(contract);
});
Market.run(async () => {
    contracts = (await Market.api("/contracts")).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    renderContracts();
});
