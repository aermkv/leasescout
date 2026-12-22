// Every offer in the comparison data must be recognized, and common ways of writing a car must land on the right model. Run: node tests/comps.mjs
import assert from "node:assert";
process.env.SUPABASE_URL ||= "http://127.0.0.1:1"; process.env.SUPABASE_SERVICE_ROLE_KEY ||= "x";
const { identify, findComps } = await import("../api/_comps.js"), DATA = (await import("../api/_comps-data.js")).default;
for (const c of DATA) { assert(identify(`${c.year} ${c.make} ${c.trim}`), c.trim); assert(c.msrp > 15000 && c.monthly > 90 && c.term >= 24, c.trim); }
const is = (s, w) => { const i = identify(s); assert.equal(i && `${i.family}/${i.power}`, w, s); };
is("2026 Lexus NX350h", "nx/hybrid"); is("mercedes glc300", "glc/gas"); is("Honda CRV Sport Touring", "cr-v/hybrid"); is("Kia EV 9 Wind", "ev9/ev"); is("2026 Mazda 3 Sedan", "mazda3/gas");
is("BMW M4 Competition", "4 series/gas"); is("Ford F-150 XLT", "f 150/gas"); is("BMW X5 xDrive50e", "x5/phev"); is("Genesis Electrified GV70", "gv70/ev"); is("2027 Mercedes-Benz CLA 250+", "cla/ev");
assert.equal(await findComps("something else"), null);
const c = await findComps("2027 BMW X5 xDrive40i", { msrp: 78000, term: 36 }); assert(c.list.length >= 2);
console.log("ok", DATA.length, "offers");
