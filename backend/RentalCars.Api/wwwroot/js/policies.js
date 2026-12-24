// Trang chính sách: mọi con số lấy từ cấu hình đang áp dụng, đổi cấu hình là trang tự đúng theo.
(async () => {
    const content = document.getElementById("policyContent");
    const table = (rows) => `<table class="terms-table"><tbody>${rows.map(([name, value, note]) => `<tr><th scope="row">${name}</th><td>${value}${note ? `<small>${note}</small>` : ""}</td></tr>`).join("")}</tbody></table>`;
    const list = (items) => `<ul class="policy-list">${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
    try {
        const { policy: p } = await Market.api("/public-settings", { soft: true });
        const money = Market.money;
        const sections = [
            ["dat-xe", "Đặt xe và thanh toán", `${table([
                ["Trả trước để giữ xe", `${p.depositPercent}% tiền thuê`, "Được trừ vào tổng tiền. Bạn cũng có thể trả hết một lần."],
                ["Chủ xe trả lời yêu cầu", `Trong ${p.hostResponseHours} giờ`, "Xe có nhãn “Đặt nhanh” thì không cần chờ."],
                ["Thời gian thanh toán", `${p.holdMinutes} phút`, "Quá hạn, đơn tự hủy và lịch xe mở lại."],
                ["Thuê dài nhất", `${p.maxRentalDays} ngày mỗi đơn`],
            ])}<p>Tổng tiền trên trang đặt xe đã gồm giá từng ngày, ngày cuối tuần, ngày lễ và phí giao xe nếu có. Không cộng thêm khoản nào khi nhận xe ngoài tiền cọc.</p>`],
            ["giay-to", "Giấy tờ và tiền cọc", list([
                "Bằng lái còn hạn, đúng hạng với xe, và căn cước công dân. Gửi ảnh bằng lái một lần, dùng cho mọi chuyến sau.",
                "Bằng lái chờ duyệt vẫn đặt được xe, nhưng phải được duyệt trước khi nhận xe.",
                "Tiền cọc do chủ xe quy định và ghi rõ trên từng xe: không cọc, cọc tiền mặt hoặc cọc xe máy kèm giấy tờ. Chủ xe trả lại cọc khi bạn trả xe.",
            ])],
            ["huy-chuyen", "Hủy chuyến và hoàn tiền", `${CarUI.cancelTable(p)}<p>Bạn xem được số tiền hoàn trước khi bấm hủy. Hệ thống xử lý ngay, tiền hoàn chuyển về tài khoản ngân hàng bạn khai trong trang chuyến.</p><p>Không đến nhận xe thì tính phí ${p.noShowFeePercent}% tiền giữ chỗ. Sàn liên hệ với bạn để xác minh trước khi tính.</p>`],
            ["tra-xe", "Trả xe trễ và gia hạn", `${table([
                ["Trễ dưới " + p.lateGraceMinutes + " phút", "Không tính phí"],
                ["Trễ hơn", `${money(p.lateFeePerHour)} mỗi giờ`, "Chủ xe có thể đặt mức riêng, ghi trên trang xe."],
                [`Trễ từ ${p.lateFullDayAfterHours} giờ`, "Tính tròn một ngày thuê"],
                ["Vượt giới hạn km", "Theo giá mỗi km ghi trên trang xe"],
            ])}<p>Biết trước sẽ trễ, bạn gửi yêu cầu gia hạn trong trang chuyến trước giờ trả. Giá hiện ngay, chủ xe đồng ý thì bạn mới trả thêm.</p>`],
            ["giao-xe", "Giao xe tận nơi", `${table([
                ["Phí giao", `${money(p.deliveryFeePerKm)} mỗi km`, `Ít nhất ${money(p.deliveryMinFee)}`],
                ["Giao xa nhất", `${p.deliveryMaxKm} km`, "Từ chỗ đậu xe đến chỗ bạn"],
            ])}<p>Áp dụng cho xe có ghi “Giao tận nơi”. Một số chủ xe đặt mức riêng. Chọn điểm giao trên bản đồ là thấy phí.</p>`],
            ["giao-nhan", "Khi nhận và trả xe", list([
                "Hai bên cùng xem xe, chụp ảnh, ghi số km và mức xăng vào biên bản. Bạn xác nhận biên bản thì chuyến mới bắt đầu hoặc kết thúc.",
                `Sau ${p.returnAutoConfirmHours} giờ không phản hồi, biên bản trả xe tự được xác nhận.`,
                "Nhận xăng mức nào thì trả lại mức đó. Phí cầu đường, gửi xe và phạt giao thông trong thời gian thuê do người thuê trả.",
                "Xe hỏng hoặc gặp tai nạn: dừng ở nơi an toàn, gọi chủ xe, rồi gửi yêu cầu ở mục Hỗ trợ kèm ảnh.",
            ])],
            ["du-lieu", "Dữ liệu cá nhân", list([
                "Bạn và chủ xe chỉ thấy số điện thoại và địa chỉ chính xác của nhau sau khi chuyến được xác nhận.",
                "Ảnh bằng lái và giấy tờ xe chỉ nhân viên kiểm duyệt xem được.",
                "Vị trí xe chỉ được chia sẻ trong lúc thuê và khi bạn bật chia sẻ. Bạn tắt lúc nào cũng được.",
                'Muốn xem, sửa hoặc xóa dữ liệu của mình, gửi yêu cầu ở mục <a href="./support.html">Hỗ trợ</a>.',
            ])],
        ];
        document.getElementById("policyNav").innerHTML = sections.map(([id, title]) => `<a href="#${id}">${title}</a>`).join("");
        content.innerHTML = sections.map(([id, title, html]) => `<section class="policy-section" id="${id}"><h2>${title}</h2>${html}</section>`).join("");
        if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
    } catch (error) {
        content.innerHTML = `<p class="note note--warn">${escapeText(error.message)}</p>`;
    }
})();
