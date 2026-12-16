const oldCarId = new URLSearchParams(location.search).get("carId");
location.replace(oldCarId ? `./car-details.html?carId=${encodeURIComponent(oldCarId)}` : "./cars.html");
