// Các form thanh toán, gia hạn và giao nhận đọc context hiện tại khi người dùng gửi.
function registerTripForms(getContext, reloadTrip) {
    document.addEventListener("submit", (event) => {
        const { bookingId, booking } = getContext();
        if (!["transactionForm", "extensionForm", "inspectionForm"].includes(event.target.id)) return;
        event.preventDefault();
        const form = event.target;
        const data = Object.fromEntries(new FormData(form));
        Market.run(async () => {
            if (form.id === "transactionForm")
                await Market.post(`/rental-bookings/${bookingId}/transactions`, {
                    kind: data.kind,
                    amount: Number(data.amount),
                });
            if (form.id === "extensionForm") {
                const quote = await Market.api(
                    `/booking-changes/${bookingId}/quote?newEnd=${encodeURIComponent(data.newEndDate)}`,
                );
                if (
                    !(await UI.confirm(
                        `Giá gia hạn: ${Market.money(quote.additionalPrice)}. Tổng mới: ${Market.money(quote.newTotal)}. Bạn đồng ý gửi yêu cầu?`,
                        { title: "Gửi yêu cầu gia hạn", okText: "Gửi yêu cầu" },
                    ))
                )
                    return;
                await Market.post(`/booking-changes/${bookingId}`, {
                    newEndDate: data.newEndDate,
                    reason: data.reason,
                    expectedAdditionalPrice: quote.additionalPrice,
                    acceptAdditionalPrice: true,
                });
            }
            if (form.id === "inspectionForm" && form.dataset.checklist) {
                const { files, missingShots, ...payload } = TripChecklist.collect(form);
                if (!(await TripChecklist.validate(form, { files, missingShots, ...payload }))) return;
                const submit = form.querySelector("button.primary, button:not([type])");
                const label = submit?.textContent;
                if (submit) submit.disabled = true;
                try {
                    payload.photoUrls = [];
                    for (const [index, file] of files.entries()) {
                        if (submit) submit.textContent = `Đang tải ảnh ${index + 1}/${files.length}…`;
                        payload.photoUrls.push(await Market.upload(file));
                    }
                    if (submit) submit.textContent = "Đang gửi biên bản…";
                    for (const key of ["collectedRemainder", "securityCollected", "extraCollected", "securityReturned"])
                        payload[key] = !!form.elements[key]?.checked;
                    payload.securityNote = String(form.elements.securityNote?.value || "");
                    await Market.post(
                        `/rental-inspections/${bookingId}/${["Confirmed", "AwaitingHandoverConfirmation"].includes(booking.status) ? "handover" : "return"}`,
                        payload,
                    );
                } finally {
                    if (submit) {
                        submit.disabled = false;
                        submit.textContent = label;
                    }
                }
            } else if (form.id === "inspectionForm") {
                if (form.photos.files.length < 1 || form.photos.files.length > 12)
                    throw new Error("Cần từ 1 đến 12 ảnh");
                data.photoUrls = [];
                for (const file of form.photos.files) data.photoUrls.push(await Market.upload(file));
                delete data.photos;
                for (const key of ["odometer", "fuelPercent", "lateFee", "damageFee"])
                    data[key] = Number(data[key]);
                // Ô tick gửi true/false đúng kiểu server cần (FormData chỉ có "on" khi được tick).
                for (const key of ["collectedRemainder", "securityCollected", "extraCollected", "securityReturned"])
                    data[key] = !!form.elements[key]?.checked;
                await Market.post(
                    `/rental-inspections/${bookingId}/${["Confirmed", "AwaitingHandoverConfirmation"].includes(booking.status) ? "handover" : "return"}`,
                    data,
                );
            }
            Market.message("Đã gửi yêu cầu");
            await reloadTrip();
        });
    });
}
