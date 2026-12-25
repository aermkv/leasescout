// Made-up listings in the shape Auto.dev documents, for tests and local work. No real cars, dealers or keys.
export const log = [];
const C = ["Arctic Grey", "Alpine White", "Black Sapphire", "Phytonic Blue", "", "Mineral White", "Carbon Black", "Tanzanite Blue"];
export const cars = Array.from({ length: 16 }, (_, i) => { const vin = "5UXCR6C0" + "123456789"[i % 9] + "M9" + String(100000 + i), used = i !== 9; return { "@id": "x", vin, location: [-80.2 - i * 0.4, 25.8 + i * 0.4], online: true,
  vehicle: { vin, year: 2021 + (i % 2), make: "BMW", model: "X5", trim: i % 3 ? "xDrive40i" : "sDrive40i", drivetrain: i % 3 ? "AWD" : "RWD", engine: "3.0L", fuel: "Gasoline", transmission: "Automatic", doors: 4, seats: 5, ...(C[i % 8] ? { exteriorColor: C[i % 8], interiorColor: "Cognac" } : {}) }, wholesaleListing: null,
  retailListing: { vdp: "https://dealer.test/x5-" + i, price: i === 5 ? 0 : 39900 + i * 830, miles: 61000 - i * 2900, used, cpo: i % 5 === 1, carfaxUrl: i % 4 === 3 ? null : "https://www.carfax.com/VehicleHistory/p/Report.cfx?vin=" + vin, dealer: "Example Motors " + (i + 1), city: "Tampa", state: "FL", zip: "33601", primaryImage: i === 6 ? "" : "https://img.test/" + vin + "-1.jpg", photoCount: i === 6 ? 0 : 12 }, history: null }; });
export async function fake(u, o, J) {
  log.push([u, (o.headers || {}).authorization || ""]); const x = new URL(u);
  if (u.includes("zippopotam")) return J({ places: [{ longitude: "-80.14", latitude: "25.86" }] });
  if (u.includes("vpic")) return J({ Results: decodeURIComponent(o.body.split("data=")[1]).split(";").map((v) => ({ VIN: v, DriveType: "AWD/All-Wheel Drive", EngineCylinders: "6", DisplacementL: "3", Turbo: "Yes", EngineHP: "335", BodyClass: "Sport Utility Vehicle (SUV)", SeatRows: "2", PlantCity: "SPARTANBURG", PlantState: "SOUTH CAROLINA", BlindSpotMon: "Standard", FuelTypePrimary: "Gasoline" })) });
  if (x.pathname.startsWith("/photos/")) return J({ data: { retail: Array.from({ length: 12 }, (_, i) => `https://img.test/${x.pathname.slice(8)}-${i + 1}.jpg`) } });
  const one = x.pathname.match(/^\/listings\/(\w+)/); if (one) return cars.some((c) => c.vin === one[1]) ? J({ data: cars.find((c) => c.vin === one[1]) }) : J({ error: "Not found" }, 404);
  return J({ data: cars, links: {} });
}
