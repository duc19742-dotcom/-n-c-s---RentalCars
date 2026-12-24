const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const root = path.join(__dirname, "../backend/RentalCars.Api/wwwroot/js");
function contextFor(file, data) {
    const elements = new Map();
    const document = { getElementById(id) { if (!elements.has(id)) elements.set(id, { innerHTML: "", style: {}, querySelectorAll: () => [], addEventListener() {} }); return elements.get(id); } };
    const sandbox = vm.createContext({ document, API_BASE_URL: "/api", URL, console,
        localStorage: { getItem: () => "token" },
        window: { location: { origin: "http://localhost:5046", pathname: "/" } },
        fetch: async () => ({ ok: true, json: async () => data, text: async () => JSON.stringify(data) }) });
    vm.runInContext(fs.readFileSync(path.join(root, "common.js"), "utf8"), sandbox);
    if (file) vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
    return { sandbox, elements };
}
const payload = '<img src=x onerror="alert(1)">';
test("Shared helpers escape text and reject executable image URLs", () => {
    const { sandbox } = contextFor();
    assert.equal(vm.runInContext('safeImageUrl("javascript:alert(1)")', sandbox), "");
    sandbox.payload = payload;
    assert.ok(!vm.runInContext('escapeText(payload)', sandbox).includes("<img"));
});
test("Contract list renders customer input as text and links to the trip", async () => {
    const { sandbox, elements } = contextFor();
    sandbox.Market = { api: async () => [{ id: 1, bookingId: 7, contractNumber: "HD-1", customerName: payload, carName: payload, createdAt: "2026-12-01T00:00:00Z", status: "Active" }], run: (job) => job() };
    vm.runInContext(fs.readFileSync(path.join(root, "admin-contracts.js"), "utf8"), sandbox);
    await new Promise(setImmediate);
    const html = elements.get("contractList").innerHTML;
    assert.ok(html.includes("&lt;img"));
    assert.ok(!html.includes(payload));
    assert.ok(html.includes("./trip.html?id=7"));
});
test("GPLX admin escapes fields and loads images through authenticated requests", async () => {
    const { elements } = contextFor("admin-driver-license.js", [{ id: 1, fullName: payload, userEmail: payload,
        licenseNumber: payload, frontImageUrl: '/api/uploads/license/1/a.png', backImageUrl: '/api/uploads/license/1/b.png' }]);
    await new Promise(setImmediate);
    const html = elements.get("verificationList").innerHTML;
    assert.ok(!html.includes(payload));
    assert.ok(html.includes('data-private-image='));
    assert.ok(!html.includes('src="/api/uploads/license/'));
});
test("User admin escapes profile strings and blocks executable avatar URLs", async () => {
    const { elements } = contextFor("admin-users.js", [{ id: 1, fullName: payload, email: payload,
        avatarUrl: 'javascript:alert(1)', address: payload }]);
    await new Promise(setImmediate);
    const html = elements.get("adminUserList").innerHTML;
    assert.ok(!html.includes(payload));
    assert.ok(!html.includes('javascript:'));
});

test("Trip action modules register each action once", () => {
    const {sandbox}=contextFor();
    const names=["trip-actions","trip-payments","trip-cancellations","trip-changes","trip-inspections","trip-payouts","trip-documents","trip-host-decision","trip-reviews"];
    for(const name of names) vm.runInContext(fs.readFileSync(path.join(root,name+".js"),"utf8"),sandbox);
    assert.equal(vm.runInContext("TripFeatureActions.handlers.size",sandbox),24);
});
test("Cancelling host decision dialog does not send an API request", async () => {
    const {sandbox}=contextFor();let calls=0;
    sandbox.prompt=()=>null;sandbox.Market={post:async()=>{calls++;}};
    for(const name of ["trip-actions","trip-host-decision"]) vm.runInContext(fs.readFileSync(path.join(root,name+".js"),"utf8"),sandbox);
    const refresh=await vm.runInContext('TripFeatureActions.run("accept",0,{id:1})',sandbox);
    assert.equal(refresh,false);assert.equal(calls,0);
});
test("Transfer report uses the selected trip and transaction", async () => {
    const {sandbox}=contextFor();let endpoint;
    sandbox.Market={post:async path=>{endpoint=path;}};
    for(const name of ["trip-actions","trip-payments"]) vm.runInContext(fs.readFileSync(path.join(root,name+".js"),"utf8"),sandbox);
    await vm.runInContext('TripFeatureActions.run("transferred",7,{id:3})',sandbox);
    assert.equal(endpoint,"/rental-bookings/3/transactions/7/transferred");
});
test("Inspection checklist escapes old report text and round-trips its condition lines", () => {
    const { sandbox } = contextFor();
    sandbox.document.addEventListener = () => {};
    vm.runInContext(fs.readFileSync(path.join(root, "trip-checklist.js"), "utf8"), sandbox);
    sandbox.payload = payload;
    const html = vm.runInContext(`TripChecklist.form({ handover: { carCondition: "• Lốp & mâm: Có vấn đề – " + payload + "\\nGhi chú thêm: " + payload, accessories: "Lốp dự phòng, " + payload, odometer: 100, fuelPercent: 80, note: payload } }, { isHandover: true, moneyChecks: "" })`, sandbox);
    assert.ok(!html.includes(payload));
    assert.ok(html.includes('name="ck_tyres" value="issue" checked'));
    assert.ok(html.includes('value="Lốp dự phòng" checked'));
    // Form giả: checklist ghép ra đúng mẫu văn bản mà parse đọc ngược lại được.
    const values = { odometer: "120", fuelPercent: "75", ck_tyres: "issue", ckd_tyres: "Xước mâm", conditionExtra: "Mùi thuốc lá", accessoriesOther: "Áo mưa", note: "" };
    sandbox.fakeForm = {
        elements: new Proxy({}, { get: (_, key) => (key in values ? { value: values[key] } : key.startsWith("ck_") ? { value: "ok" } : key.startsWith("shot_") ? { files: [] } : undefined) }),
        querySelectorAll: () => [{ value: "Bảo hiểm xe" }],
    };
    const data = vm.runInContext("TripChecklist.collect(fakeForm)", sandbox);
    assert.equal(data.odometer, 120);
    assert.equal(data.accessories, "Bảo hiểm xe, Áo mưa");
    assert.ok(data.condition.includes("• Lốp & mâm: Có vấn đề – Xước mâm"));
    assert.equal(data.missingShots.length, 6);
    sandbox.condition = data.condition;
    const parsed = vm.runInContext("TripChecklist.parse(condition)", sandbox);
    assert.equal(parsed.checks.tyres.issue, true);
    assert.equal(parsed.checks.tyres.detail, "Xước mâm");
    assert.equal(parsed.checks.body.issue, false);
    assert.deepEqual([...parsed.extra], ["Mùi thuốc lá"]);
});
test("Side menu keeps 5-7 sections per role and every link opens a real page", () => {
    const { sandbox } = contextFor();
    sandbox.URLSearchParams = URLSearchParams;
    vm.runInContext(fs.readFileSync(path.join(root, "site.js"), "utf8"), sandbox);
    const run = (code) => vm.runInContext(code, sandbox);
    // Mảng tạo trong vm khác realm: đổi qua JSON để so sánh deepEqual.
    const json = (code) => JSON.parse(run(`JSON.stringify(${code})`));
    assert.deepEqual(json("[SiteSections.Admin.length, SiteSections.Employee.length, SiteSections.Host.length]"), [7, 6, 5]);
    const pages = new Set(fs.readdirSync(path.join(root, "..")).filter((name) => name.endsWith(".html")));
    for (const role of ["Admin", "Employee", "Host"])
        for (const [href] of json(`siteSectionLinks(SiteSections.${role})`)) assert.ok(pages.has(href.slice(2).split("?")[0]), `${role}: ${href}`);
    const where = (role, page, mode = null) => json(`(() => { const f = siteCurrentSection({ role: "${role}" }, "${page}", ${JSON.stringify(mode)}); return f && [f.item.label, f.tab ? f.tab.label : null, f.own]; })()`);
    assert.deepEqual(where("Admin", "admin-driver-license.html"), ["Duyệt", "GPLX", true]);
    assert.deepEqual(where("Admin", "admin-contracts.html"), ["Đơn thuê", "Hợp đồng", true]);
    assert.deepEqual(where("Admin", "trip.html"), ["Đơn thuê", null, false]);
    assert.deepEqual(where("Customer", "trips.html", "host"), ["Đơn thuê", null, true]);
    assert.equal(where("Customer", "trips.html"), null);
    assert.deepEqual(where("Customer", "host-car.html"), ["Xe của tôi", "Danh sách xe", false]);
    const nav = run('siteSideNav({ role: "Employee" }, "risk-alerts.html")');
    assert.match(nav, /class="is-active"[^>]*>Duyệt/);
    assert.ok(!nav.includes("Lưu trữ đơn cũ"));
});
test("Trips past their pickup or return time are flagged as late", () => {
    const { sandbox } = contextFor("marketplace-api.js");
    sandbox.now = Date.parse("2026-12-23T22:30:00+07:00");
    const late = (b) => JSON.parse(JSON.stringify(vm.runInContext(`Market.late(${JSON.stringify(b)}, now)`, sandbox)));
    assert.deepStrictEqual(late({ status: "Confirmed", startDate: "2026-12-17T01:00:00" }), { kind: "pickup", span: "6 ngày" });
    assert.deepStrictEqual(late({ status: "InProgress", startDate: "2026-12-11T23:00:00", endDate: "2026-12-13T01:00:00" }), { kind: "return", span: "10 ngày" });
    assert.deepStrictEqual(late({ status: "Confirmed", startDate: "2026-12-23T20:00:00" }), { kind: "pickup", span: "2 giờ" });
    assert.deepStrictEqual(late({ status: "Confirmed", startDate: "2026-12-23T22:00:00" }), { kind: "pickup", span: "30 phút" });
    assert.equal(late({ status: "Confirmed", startDate: "2026-12-30T14:03:00" }), null);
    assert.equal(late({ status: "InProgress", endDate: "2026-12-24T10:00:00" }), null);
    assert.equal(late({ status: "Completed", endDate: "2026-12-07T00:00:00" }), null);
    assert.equal(late({ status: "AwaitingReturnConfirmation", endDate: "2026-12-07T00:00:00" }), null);
    assert.equal(late({ status: "Confirmed", startDate: "2026-12-17T01:00:00", cancellations: [{ status: "Pending" }] }), null);
    assert.deepStrictEqual(late({ status: "Confirmed", startDate: "2026-12-17T01:00:00", cancellations: [{ status: "Rejected" }] }), { kind: "pickup", span: "6 ngày" });
});
// Bối cảnh cho các trang khách thuê: site.js có SiteFormat, car-ui.js có thẻ xe và báo giá.
function guestContext(...files) {
    const { sandbox } = contextFor();
    sandbox.URLSearchParams = URLSearchParams;
    sandbox.document.addEventListener = () => {};
    for (const name of ["site", "car-ui", ...files]) vm.runInContext(fs.readFileSync(path.join(root, `${name}.js`), "utf8"), sandbox);
    return { sandbox, run: (code) => vm.runInContext(code, sandbox), json: (code) => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, sandbox)) };
}
const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
test("Quote breakdown groups days by price and never mentions commission", () => {
    const { sandbox, run } = guestContext();
    sandbox.quote = { dailyPrices: [500000, 600000, 600000, 900000], dayKinds: ["Weekday", "Weekend", "Weekend", "Tết <b>"], extraHours: 3, lateFeePerHour: 70000, extraHoursFee: 210000, deliveryFee: 77000, deliveryKm: 5.1, discountAmount: 100000, promotionCode: payload, totalPrice: 2787000, commissionAmount: 278700 };
    const html = run("CarUI.quoteLines(quote)");
    const text = plain(html);
    assert.match(text, /Ngày thường 500\.000 ₫ × 1 ngày 500\.000 ₫/);
    assert.match(text, /Cuối tuần 600\.000 ₫ × 2 ngày 1\.200\.000 ₫/);
    assert.match(text, /Thêm 3 giờ 70\.000 ₫\/giờ 210\.000 ₫/);
    assert.match(text, /khoảng 5,1 km 77\.000 ₫/);
    assert.match(text, /Tổng tiền thuê 2\.787\.000 ₫/);
    assert.ok(!html.includes(payload) && !html.includes("<b>"));
    assert.ok(!html.includes("278.700"));
});
test("Cancellation table lists every tier from the live policy", () => {
    const { run } = guestContext();
    const text = plain(run('CarUI.cancelTable({ freeCancelMinutes: 60, depositPercent: 30, cancelTiers: [{ hoursBefore: 0, feePercent: 100 }, { hoursBefore: 168, feePercent: 10 }, { hoursBefore: 48, feePercent: 50 }] })'));
    assert.match(text, /Trong 60 phút sau khi thanh toán Hoàn đủ 100%/);
    assert.match(text, /từ 7 ngày Hoàn 90% tiền giữ chỗ/);
    assert.match(text, /2 ngày đến 7 ngày Hoàn 50% tiền giữ chỗ/);
    assert.match(text, /Dưới 2 ngày Không hoàn tiền giữ chỗ/);
    assert.match(text, /Chủ xe hủy Hoàn đủ 100%/);
});
test("Car photos use server thumbnails and other addresses stay untouched", () => {
    const { run } = guestContext();
    assert.equal(run('CarUI.thumb("/media/cars/i10-1.jpg", 480)'), "/thumb/480/media/cars/i10-1.jpg");
    assert.equal(run('CarUI.thumb("/uploads/../appsettings.json", 480)').includes("/thumb/"), false);
    assert.equal(run('CarUI.thumb("javascript:alert(1)")'), "/images/car-placeholder.svg");
});
test("Calendar marks full, partial and free days", () => {
    const { run } = guestContext("car-calendar");
    const state = (day) => run(`CarCalendar.dayState("${day}", [{ start: "2026-12-24T14:00:00", end: "2026-12-26T09:00:00" }])`);
    assert.deepEqual(["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"].map(state), ["free", "part", "busy", "part", "free"]);
});
test("Session reads the expiry from the token and ignores broken tokens", () => {
    const { sandbox } = contextFor();
    sandbox.atob = atob;
    const token = `x.${Buffer.from(JSON.stringify({ exp: 2000 })).toString("base64url")}.y`;
    sandbox.localStorage.getItem = () => token;
    assert.equal(vm.runInContext("Session.remaining(1500000)", sandbox), 500000);
    sandbox.localStorage.getItem = () => "broken";
    assert.equal(vm.runInContext("Session.remaining()", sandbox), null);
    assert.equal(vm.runInContext('safeNextPage("booking.html?carId=5&step=2")', sandbox), "./booking.html?carId=5&step=2");
    assert.equal(vm.runInContext('safeNextPage("//evil.example/login.html")', sandbox), "");
});
test("Booking draft survives login but is dropped for another car", () => {
    const { sandbox } = contextFor();
    const store = new Map();
    sandbox.sessionStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) };
    sandbox.URLSearchParams = URLSearchParams;
    // Chỉ cần phần BookingDraft ở đầu tệp, không chạy cả trang đặt xe.
    const source = fs.readFileSync(path.join(root, "booking.js"), "utf8");
    vm.runInContext(source.slice(0, source.indexOf("const Booking = (")), sandbox);
    const run = (code) => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, sandbox));
    vm.runInContext('BookingDraft.save({ carId: 5, startDate: "2027-01-05T09:00", endDate: "2027-01-07T09:00", pickupMethod: "Delivery", deliveryAddress: "36 Hoàng Cầu", paymentPlan: "Full", secret: "x" })', sandbox);
    const same = run('BookingDraft.load(new URLSearchParams("carId=5&step=2"))');
    assert.equal(same.deliveryAddress, "36 Hoàng Cầu");
    assert.equal(same.paymentPlan, "Full");
    assert.equal(same.secret, undefined);
    assert.equal(run('BookingDraft.load(new URLSearchParams("carId=5&startDate=2027-02-01T09:00"))').startDate, "2027-02-01T09:00");
    const other = run('BookingDraft.load(new URLSearchParams("carId=8"))');
    assert.equal(other.deliveryAddress, undefined);
    assert.equal(other.paymentPlan, "Deposit");
});
test("Chat bubbles escape text and mark the sender", () => {
    const { sandbox } = contextFor("marketplace-api.js");
    vm.runInContext(fs.readFileSync(path.join(root, "trip-chat.js"), "utf8"), sandbox);
    sandbox.payload = payload;
    const mine = vm.runInContext('TripChat.bubble({ id: 1, body: payload, mine: true, createdAt: "2026-12-24T00:24:00Z" })', sandbox);
    assert.ok(!mine.includes(payload) && mine.includes("is-mine") && mine.includes("Bạn"));
    assert.ok(vm.runInContext('TripChat.bubble({ id: 2, body: "Ok", from: "host", createdAt: "2026-12-24T00:24:00Z" })', sandbox).includes("Chủ xe"));
});
test("Every page loads only files that exist and uses one asset version", () => {
    const web = path.join(root, "..");
    const versions = new Set();
    for (const page of fs.readdirSync(web).filter((name) => name.endsWith(".html"))) {
        const html = fs.readFileSync(path.join(web, page), "utf8");
        for (const [, file, version] of html.matchAll(/(?:src|href)="\.\/((?:js|css)\/[^"?]+)(?:\?v=(\d+))?"/g)) {
            assert.ok(fs.existsSync(path.join(web, file)), `${page}: ${file}`);
            versions.add(version);
        }
        for (const [, link] of html.matchAll(/href="\.\/([a-z0-9-]+\.html)/g)) assert.ok(fs.existsSync(path.join(web, link)), `${page}: ${link}`);
    }
    assert.equal(versions.size, 1, [...versions].join(", "));
});

// Đường dẫn API trong giao diện phải có thật ở server, đúng cả phương thức; sai một chữ là nút bấm báo lỗi 404.
test("Every API call in the pages matches a server route", () => {
    const folder = path.resolve(__dirname, "../backend/RentalCars.Api/Controllers");
    const routes = fs.readdirSync(folder).flatMap((name) => {
        const code = fs.readFileSync(path.join(folder, name), "utf8");
        const controller = /class (\w+)Controller/.exec(code)[1];
        const base = (/Route\("([^"]+)"/.exec(code.slice(0, code.indexOf(`class ${controller}`)))?.[1] || "").replace("[controller]", controller);
        return [...code.matchAll(/\[Http(Get|Post|Put|Delete)(?:\("([^"]*)")?/g)].map(([, method, route = ""]) => ({
            method: method.toUpperCase(),
            parts: (route.startsWith("/") ? route.slice(1) : [base, route].filter(Boolean).join("/")).toLowerCase().split("/"),
        }));
    });
    // Ô {id} ở server nhận mọi giá trị; ${biến} ở giao diện chỉ khớp với ô như vậy.
    const fits = (parts, route) => parts.length === route.length && parts.every((part, i) => route[i].startsWith("{") || part === route[i]);
    const scripts = path.resolve(__dirname, "../backend/RentalCars.Api/wwwroot/js");
    const missing = [];
    let checked = 0;
    for (const name of fs.readdirSync(scripts).filter((file) => file.endsWith(".js"))) {
        const code = fs.readFileSync(path.join(scripts, name), "utf8");
        for (const [, call, , url, options] of code.matchAll(/Market\.(api|post|put)\((["`])(\/[^"`]*)\2([^;\n]{0,80})/g)) {
            const method = call === "api" ? /method: "(\w+)"/.exec(options)?.[1] || (/method:/.test(options) ? null : "GET") : call.toUpperCase();
            const parts = `api${url.split("?")[0]}`.replace(/\$\{[^}]*\}/g, "*").toLowerCase().split("/");
            // Biên bản giao/trả chọn loại bằng biến nên chỉ so số phần của đường dẫn.
            const known = routes.some((route) => (!method || route.method === method) && (fits(parts, route.parts) || (parts[1] === "rental-inspections" && route.parts[1] === parts[1] && route.parts.length === parts.length)));
            checked++;
            if (!known) missing.push(`${name}: ${method} ${url}`);
        }
    }
    assert.deepEqual(missing, []);
    assert.ok(checked > 80, `Chỉ đọc được ${checked} lời gọi API`);
});
