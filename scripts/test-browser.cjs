// Kiểm thử giao diện bằng trình duyệt với API fixture; không thay thế SQL Server/đối soát thật.
// Ô ngày được flatpickr thay bằng ô hiển thị và ẩn ô gốc: chọn ngày qua API của lịch như khi người dùng bấm.
async function pickDates(page,start,end){
  await page.waitForFunction(()=>document.getElementById("detailStartDate")?._flatpickr&&document.getElementById("detailEndDate")?._flatpickr);
  await page.evaluate(([s,e])=>{document.getElementById("detailStartDate")._flatpickr.setDate(s,true);document.getElementById("detailEndDate")._flatpickr.setDate(e,true);},[start,end]);
}
const fs=require("node:fs"), path=require("node:path"), http=require("node:http"), assert=require("node:assert/strict");
const { chromium }=require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root=path.resolve(__dirname,"../backend/RentalCars.Api/wwwroot");
const day=new Date(Date.now()+86400000*3).toISOString().slice(0,10);
const car={ id:1,ownerUserId:3,brand:"Toyota",model:"Vios",licensePlate:"TEST-01",pricePerDay:700000,weekendPrice:800000,status:"Available",listingStatus:"Approved",city:"Hồ Chí Minh",seats:5,year:2024,transmission:"Automatic",fuelType:"Petrol",imageUrl:"/images/car-placeholder.svg",rentalLocation:"Quận 1",images:[],description:"Xe thử nghiệm",policies:"Không hút thuốc",inspectionExpiresOn:"2030-01-01",insuranceExpiresOn:"2030-01-01",securityDeposit:5000000 };
const trip={id:1,userId:2,hostUserId:3,carId:1,startDate:day+"T09:00:00",endDate:day+"T18:00:00",status:"Confirmed",totalPrice:700000,rentalSubtotal:700000,deliveryFee:0,depositRequired:210000,securityDepositRequired:5000000,extraFees:0,rentalPaid:210000,rentalDue:490000,securityPaid:0,extraPaid:0,commissionAmount:70000,commissionPercent:10,car,customer:{fullName:"Khách thử nghiệm",phoneNumber:"0900000000"},transactions:[],cancellations:[],timeline:[],changeRequests:[],quoteSnapshot:"{}"};
const settings={business:{name:"Rental Cars",legalName:"",address:"",phone:"",supportHours:"",personalDataRetentionDays:365},policy:{version:"draft-v1",policiesApproved:false,depositPercent:30,commissionPercent:10,deliveryFee:100000,cancellationFeePercent:0,holdMinutes:30},bank:{name:"Ngân hàng thử nghiệm",account:"123456",holder:"TEST"}};
function api(url,method){
 const p=url.pathname;
 if(p==="/api/public-settings") return settings;
 if(p==="/api/car-search") return {items:[car],total:1,page:1,pageSize:12};
 if(p==="/api/car-search/quote") return {carId:1,totalPrice:700000,rentalSubtotal:700000,deliveryFee:0,rentalDays:1,depositRequired:210000,securityDepositRequired:5000000,policyVersion:"draft-v1",fingerprint:"fixture",validUntil:new Date(Date.now()+300000).toISOString()};
 if(p==="/api/cars/1") return car;
 if(p==="/api/rental-bookings") return [trip];
 if(p==="/api/rental-bookings/1") return {booking:trip,refundAccount:null};
 if(p==="/api/revenue-report") return {paidToHosts:0,recognizedCommission:0,completedTrips:0,pendingPayouts:0,cars:[]};
 if(p==="/api/hosts/3/public") return {userId:3,displayName:"Chủ xe thử",createdAt:new Date().toISOString()};
 if(p==="/api/hosts/me") return {userId:3,displayName:"Chủ xe thử",status:"Approved"};
 if(p==="/api/hosts/cars") return [car];
 if(p==="/api/hosts/cars/1/documents") return {registrationDocumentUrl:"/api/uploads/license/3/a.png",inspectionDocumentUrl:"/api/uploads/license/3/b.png",insuranceDocumentUrl:"/api/uploads/license/3/c.png"};
 if(p==="/api/hosts/cars/pending") return [car];
 if(p==="/api/hosts/pending") return [{userId:3,displayName:"Chủ xe",status:"Pending",identityDocumentUrl:""}];
 if(p==="/api/hosts") return [{userId:3,displayName:"Chủ xe",status:"Approved"}];
 if(p==="/api/bookings" && method==="POST") return {id:1};
 return [];
}
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(url.pathname.startsWith("/api/")){ res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify(api(url,req.method)));return; }
 const relative=decodeURIComponent(url.pathname==="/" ? "/index.html" : url.pathname);
 const file=path.resolve(root,"."+relative); if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 fs.readFile(file,(error,data)=>{if(error){res.writeHead(404);res.end();return;}res.writeHead(200,{"Content-Type":({".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css",".svg":"image/svg+xml"})[path.extname(file)]||"application/octet-stream"});res.end(data);});
});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve)); const origin=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:"Asia/Ho_Chi_Minh"});
 await context.addInitScript(()=>{localStorage.setItem("token","fixture");localStorage.setItem("user",JSON.stringify({id:3,role:"Admin",fullName:"Test"}));});
 const page=await context.newPage(); const errors=[]; page.on("pageerror",error=>errors.push(error.message));
 try{
  const pages=["/","/cars.html","/car-details.html?carId=1","/host.html","/public-host.html?id=3","/host-car.html?id=1","/host-calendar.html?carId=1","/host-payouts.html","/host-reports.html","/host-promotions.html","/trips.html","/trip.html?id=1","/support.html","/notifications.html","/policies.html","/admin-marketplace.html","/login.html"];
  for(const route of pages){ await page.goto(origin+route,{waitUntil:"domcontentloaded"});await page.waitForTimeout(180);assert.equal(errors.length,0,`${route}: ${errors.join("; ")}`);assert.ok(await page.locator("h1").count(),route); }
  await page.goto(origin+"/car-details.html?carId=1");await pickDates(page,day+"T09:00",day+"T18:00");await page.waitForTimeout(250);
  assert.ok((await page.locator("#rentalTotal").innerText()).includes("700"));
  assert.equal(await page.locator("#acceptRentalTerms").count(),1);assert.equal(errors.length,0,errors.join("; "));
  await page.evaluate(()=>localStorage.setItem("user",JSON.stringify({id:2,role:"User",fullName:"Guest"})));
  await page.goto(origin+"/car-details.html?carId=1");await pickDates(page,day+"T09:00",day+"T18:00");await page.waitForTimeout(250);
  await page.locator("#acceptRentalTerms").check();
  const sent=page.waitForRequest(request=>request.url().endsWith("/api/bookings") && request.method()==="POST");
  await page.locator(".detail-book-submit").click(); const payload=(await sent).postDataJSON();
  assert.equal(payload.acceptedTerms,true);assert.equal(payload.quoteFingerprint,"fixture");assert.equal(payload.expectedTotal,700000);
  await page.waitForURL("**/trip.html?id=1");assert.equal(errors.length,0,errors.join("; "));
  console.log(`Browser smoke passed: ${pages.length} pages + live quotation at mobile width`);
 } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
