// Every offer in the comparison data must be recognized, and common ways of writing a car must land on the right model. Run: node tests/comps.mjs
import assert from "node:assert";
process.env.SUPABASE_URL ||= "http://127.0.0.1:1"; process.env.SUPABASE_SERVICE_ROLE_KEY ||= "x";
const { identify, findComps } = await import("../api/_comps.js"), DATA = (await import("../api/_comps-data.js")).default;
for (const c of DATA) { assert(identify(`${c.year} ${c.make} ${c.trim}`), c.trim); assert(c.msrp > 15000 && (c.monthly == null || c.monthly > 90) && c.term >= 24, c.trim); }
const is = (s, w) => { const i = identify(s); assert.equal(i && `${i.family}/${i.power}`, w, s); };
is("2026 Lexus NX350h", "nx/hybrid"); is("mercedes glc300", "glc/gas"); is("Honda CRV Sport Touring", "cr-v/hybrid"); is("Kia EV 9 Wind", "ev9/ev"); is("2026 Mazda 3 Sedan", "mazda3/gas");
is("BMW M4 Competition", "4 series/gas"); is("Ford F-150 XLT", "f-150/gas"); is("BMW X5 xDrive50e", "x5/phev"); is("Genesis Electrified GV70", "gv70/ev"); is("2027 Mercedes-Benz CLA 250+", "cla/ev");
is("2026 Hyundai Ioniq 5 Limited AWD", "ioniq 5/ev"); is("2026 Ford Mustang Mach-E Premium", "mustang mach-e/ev"); is("2025 Jeep Wrangler 4xe", "wrangler/phev"); is("2026 Tesla Model Y", "model y/ev"); is("2026 Toyota RAV4 Prime", "rav4/phev"); is("2026 Volvo XC90 T8 Plus", "xc90/phev"); is("2027 Toyota bZ Woodland", "bz woodland/ev"); is("2026 Volkswagen ID.4 Pro S", "id.4/ev"); is("2026 Volvo XC90 B5", "xc90/gas");
assert.equal(await findComps("something else"), null);
const c = await findComps("2027 BMW X5 xDrive40i", { msrp: 78000, term: 36 }); assert(c.list.length >= 2);
// Recorded sales, with the state's and NHTSA's servers faked.
const { findSales } = await import("../api/_sales.js"), real = globalThis.fetch;
globalThis.fetch = async (u) => ({ ok: true, json: async () => String(u).includes("vpic") ? { Results: [{ VIN: "7YAKRDDC*T", Trim: "Limited", DriveType: "4WD/4-Wheel Drive/4x4" }, { VIN: "7YAKNDDC*T", Trim: "SEL", DriveType: "4WD/4-Wheel Drive/4x4" }] }
  : [...Array(20)].map((_, i) => ({ vin_1_10: i % 2 ? "7YAKRDDC9T" : "7YAKNDDC1T", model_year: "2026", sale_price: String(i % 2 ? 51000 + i : 45000 + i), odometer_reading: "20", date_of_vehicle_sale: "2026-10-01T00:00:00.000" })) });
const sl = await findSales("2026 Hyundai Ioniq 5 Limited AWD"); assert.equal(sl.n, 10); assert(sl.trim && sl.low > 50000, JSON.stringify(sl)); assert.equal((await findSales("2026 Hyundai Ioniq 5")).n, 20); assert.equal(await findSales("2027 BMW X5 xDrive40i"), null);
globalThis.fetch = real;
console.log("ok", DATA.length, "offers");
