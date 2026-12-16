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
test("Booking admin renders customer input as text", async () => {
    const { elements } = contextFor("admin-bookings.js", [{ id: 1, status: "Pending", totalPrice: 1,
        user: { fullName: payload }, pickupMethod: "Delivery", deliveryAddress: payload }]);
    await new Promise(setImmediate);
    const html = elements.get("adminBookingList").innerHTML;
    assert.ok(html.includes("&lt;img"));
    assert.ok(!html.includes(payload));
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
