// Kiểm thử giao diện bằng trình duyệt với API giả lập: mở từng trang ở cỡ điện thoại rồi đặt thử một chuyến.
// Không thay thế kiểm thử trên SQL Server thật.
// Chạy: npm run test:browser. Có sẵn Edge/Chrome thì đặt BROWSER_EXECUTABLE để khỏi tải Chromium.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const root = path.resolve(__dirname, "../backend/RentalCars.Api/wwwroot");
const day = new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10);
const now = new Date().toISOString();
const start = `${day}T09:00`;
const end = `${day}T18:00`;
const tiers = [{ hoursBefore: 168, feePercent: 10 }, { hoursBefore: 48, feePercent: 50 }, { hoursBefore: 0, feePercent: 100 }];

const car = {
    id: 1, hostId: 3, ownerUserId: 3, brand: "Toyota", model: "Vios", year: 2024, city: "Hồ Chí Minh", area: "Quận 1, Hồ Chí Minh", licensePlate: "TEST-01", rentalLocation: "Quận 1",
    seats: 5, transmission: "Automatic", fuelType: "Petrol", status: "Available", listingStatus: "Approved", pricePerDay: 700000, weekendPrice: 800000, holidayPrice: 900000,
    instantBook: true, depositMethod: "None", securityDeposit: 0, dailyKmLimit: 300, extraKmPrice: 3000, lateFeePerHour: 70000, deliveryEnabled: false, hasLocation: false,
    imageUrl: "/images/car-placeholder.svg", images: [], description: "Xe thử nghiệm", characteristics: "", amenities: "Bluetooth", policies: "Không hút thuốc", rating: 4.8, reviewCount: 1, tripCount: 3,
    inspectionExpiresOn: "2030-01-01", insuranceExpiresOn: "2030-01-01",
};
const quote = {
    carId: 1, carName: "Toyota Vios", startDate: `${start}:00`, endDate: `${end}:00`, rentalDays: 1, dailyPrices: [700000], dayKinds: ["Weekday"], extraHours: 0, extraHoursFee: 0, lateFeePerHour: 70000,
    rentalSubtotal: 700000, deliveryFee: 0, depositPercent: 30, discountAmount: 0, promotionCode: "", totalPrice: 700000, depositRequired: 210000, securityDepositRequired: 0, cancelTiers: tiers,
    freeCancelMinutes: 60, instantBook: true, depositMethod: "None", fingerprint: "fixture", policyVersion: "test", validUntil: new Date(Date.now() + 300000).toISOString(),
};
const trip = {
    id: 1, userId: 2, hostUserId: 3, carId: 1, startDate: `${start}:00`, endDate: `${end}:00`, status: "Confirmed", createdAt: now, paymentPlan: "Deposit", totalPrice: 700000, rentalSubtotal: 700000, deliveryFee: 0,
    depositRequired: 210000, securityDepositRequired: 0, extraFees: 0, rentalPaid: 210000, rentalDue: 490000, securityPaid: 0, extraPaid: 0, car, customer: { fullName: "Khách thử nghiệm", phoneNumber: "0900000000" },
    transactions: [], cancellations: [], timeline: [], changeRequests: [], quoteSnapshot: "{}",
};
const settings = {
    business: { name: "Rental Cars", legalName: "", address: "", phone: "", supportHours: "", personalDataRetentionDays: 365 },
    policy: {
        version: "test", acceptBookings: true, policiesApproved: false, depositPercent: 30, holdMinutes: 60, hostResponseHours: 12, handoverOpenHours: 6, deliveryFeePerKm: 15000, deliveryMinFee: 50000, deliveryMaxKm: 20,
        maxRentalDays: 90, lateFeePerHour: 70000, lateGraceMinutes: 30, lateFullDayAfterHours: 5, freeCancelMinutes: 60, noShowFeePercent: 100, cancelTiers: tiers,
    },
    bank: { name: "Ngân hàng thử nghiệm", account: "123456", holder: "TEST", bin: "" },
    payments: { autoConfirm: false, simulation: false },
};
const host = { userId: 3, displayName: "Chủ xe thử", status: "Approved", createdAt: now, identityDocumentUrl: "" };
const responses = {
    "/api/public-settings": settings,
    "/api/car-search": { items: [car], total: 1, page: 1, pageSize: 12 },
    "/api/car-search/quote": quote,
    "/api/cars/1": car,
    "/api/user/me": { id: 2, fullName: "Khách thử nghiệm", email: "khach.thu", phoneNumber: "0900000000" },
    "/api/driver-license/me": { status: "Approved", licenseClass: "B2" },
    "/api/rental-bookings": [trip],
    "/api/rental-bookings/1": { booking: trip, refundAccount: null },
    "/api/revenue-report": { paidToHosts: 0, pendingAmount: 0, recognizedCommission: 0, completedTrips: 0, pendingPayouts: 0, cars: [] },
    "/api/hosts/3/public": host,
    "/api/hosts/me": host,
    "/api/hosts": [host],
    "/api/hosts/pending": [{ ...host, status: "Pending" }],
    "/api/hosts/cars": [car],
    "/api/hosts/cars/pending": [car],
    "/api/hosts/cars/1/documents": { registrationDocumentUrl: "/api/uploads/license/3/a.png", inspectionDocumentUrl: "/api/uploads/license/3/b.png", insuranceDocumentUrl: "/api/uploads/license/3/c.png" },
};
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) {
        const body = url.pathname === "/api/bookings" && req.method === "POST" ? { id: 1 } : responses[url.pathname] ?? [];
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(body));
        return;
    }
    const file = path.resolve(root, `.${decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)}`);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (error, data) => {
        if (error) return res.writeHead(404).end();
        res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
        res.end(data);
    });
});

const guestPages = ["/", "/cars.html", "/car-details.html?carId=1", "/booking.html?carId=1", "/public-host.html?id=3", "/policies.html", "/credits.html", "/login.html", "/register.html", "/forgot-password.html"];
const customerPages = ["/trips.html", "/trip.html?id=1", "/favorites.html", "/account.html", "/notifications.html", "/support.html", "/change-password.html", "/host.html"];
const hostPages = ["/host-cars.html", "/host-car.html?id=1", "/host-calendar.html?carId=1", "/host-payouts.html", "/host-payouts.html?tab=summary", "/host-promotions.html"];
const staffPages = ["/staff-today.html", "/admin-dashboard.html", "/admin-cars.html", "/admin-contracts.html", "/admin-reconcile.html", "/admin-marketplace.html", "/admin-users.html", "/admin-employees.html", "/admin-driver-license.html", "/risk-alerts.html", "/fleet-map.html"];

(async () => {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Ho_Chi_Minh" });
    // Chặn mọi địa chỉ ngoài (bản đồ, mã QR) để kết quả không phụ thuộc mạng.
    await context.route((url) => url.origin !== origin && url.protocol.startsWith("http"), (route) => route.abort());
    const page = await context.newPage();
    const errors = [];
    // Trình duyệt tự bỏ hiệu ứng chuyển trang khi trang mới mở quá nhanh; đó không phải lỗi của web.
    page.on("pageerror", (error) => /^Transition was (aborted|skipped)/.test(error.message) || errors.push(error.message));
    const clean = (where) => assert.equal(errors.length, 0, `${where}: ${errors.join("; ")}`);
    const signIn = async (user) => {
        await page.goto(`${origin}/robots.txt`);
        await page.evaluate((value) => {
            localStorage.clear();
            if (value) {
                localStorage.setItem("token", "fixture");
                localStorage.setItem("user", JSON.stringify(value));
            }
        }, user);
    };
    const visit = async (pages) => {
        for (const route of pages) {
            await page.goto(origin + route, { waitUntil: "load" });
            await page.waitForTimeout(180);
            clean(route);
            assert.equal(new URL(page.url()).pathname, new URL(origin + route).pathname, `${route} bị chuyển trang`);
            assert.ok(await page.locator("h1").count(), `${route} thiếu tiêu đề`);
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            assert.ok(overflow <= 1, `${route} tràn ngang ${overflow}px`);
        }
    };
    try {
        await signIn(null);
        await visit(guestPages);
        await signIn({ id: 3, role: "User", fullName: "Chủ xe thử" });
        await visit(hostPages);
        await signIn({ id: 1, role: "Admin", fullName: "Quản trị" });
        await visit(staffPages);
        await signIn({ id: 2, role: "User", fullName: "Khách thử nghiệm" });
        await visit(customerPages);

        // Đặt xe 3 bước: lịch → giấy tờ → thanh toán.
        await page.goto(`${origin}/booking.html?${new URLSearchParams({ carId: 1, startDate: start, endDate: end })}`);
        await page.locator("#tripSummary .pay-now").waitFor();
        assert.match(await page.locator("#tripSummary").innerText(), /700[.,]000/);
        await page.locator("#scheduleForm button[type=submit]").click();
        await page.locator("#papersForm button[type=submit]").click();
        await page.locator("#paymentForm").waitFor();
        await page.locator("#paymentForm button[type=submit]").click();
        assert.match(await page.locator("#stepError").innerText(), /đồng ý/);
        await page.locator("#paymentForm input[name=terms]").check();
        const sent = page.waitForRequest((request) => request.url().endsWith("/api/bookings") && request.method() === "POST");
        await page.locator("#paymentForm button[type=submit]").click();
        const payload = (await sent).postDataJSON();
        assert.equal(payload.startDate, start);
        assert.equal(payload.acceptedTerms, true);
        assert.equal(payload.quoteFingerprint, "fixture");
        assert.equal(payload.expectedTotal, 700000);
        await page.waitForURL("**/trip.html?id=1**");
        await page.waitForTimeout(180);
        clean("Đặt xe");
        const count = guestPages.length + customerPages.length + hostPages.length + staffPages.length;
        console.log(`Browser smoke passed: ${count} trang cỡ điện thoại, không tràn ngang, đặt xe 3 bước`);
    } finally {
        await browser.close();
        server.close();
    }
})().catch((error) => {
    console.error(error);
    server.close();
    process.exitCode = 1;
});
