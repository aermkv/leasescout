// What people actually paid: sale prices from Washington State's title records, looked up live. Covers electric and plug-in
// hybrid cars, new and used. Source: "Electric Vehicle Title and Registration Activity", Washington State Department of
// Licensing (data.wa.gov/d/rpr4-cgyd), Open Database License. Trims come from decoding the VIN prefix with NHTSA's vPIC.
import { identify } from "./_comps.js";

const CACHE = new Map(), TTL = 12 * 3600e3;
const get = async (url, opt, ms = 7000) => { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
const cached = async (k, f) => { const h = CACHE.get(k); if (h && Date.now() - h.t < TTL) return h.v; const v = await f(); if (CACHE.size > 200) CACHE.clear(); CACHE.set(k, { t: Date.now(), v }); return v; };

// How the state writes our model names. Anything else matches on the name itself.
function pattern({ make, family }) {
  if (make === "BMW") { const m = family.match(/^(\d) series/); return m ? [`${m[1]}__E`] : [family]; }
  if (make === "Mercedes-Benz") return /suv$/.test(family) ? [family.replace(" suv", "-class suv")] : /^eq[es]$/.test(family) ? [family + "-class sedan"] : [family.split(" ")[0].replace(/-class$/, "") + "-class"];
  if (make === "Toyota" && /^(rav4|prius)$/.test(family)) return [family + " prime (phev)", family];
  if (make === "Nissan" && family === "ariya") return ["ariya mpv", "ariya hatchback"];
  if (make === "Mini") return [family, "hardtop"];
  return [family];
}
const sq = (s) => "'" + String(s).toUpperCase().replace(/'/g, "''") + "'";
async function rows(id, kind) {
  const since = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);
  const models = pattern(id).map((p) => p.includes("_") ? `upper(model) like ${sq(p)}` : `upper(model)=${sq(p)}`).join(" or ");
  const where = `upper(make)=${sq(id.make)} and (${models}) and new_or_used_vehicle='${kind}' and sale_price>5000 and date_of_vehicle_sale>='${since}' and transaction_type like '%Title%' and vehicle_primary_use in ('Passenger','Truck')`;
  const q = new URLSearchParams({ $select: "vin_1_10,model_year,sale_price,odometer_reading,date_of_vehicle_sale", $where: where, $order: "date_of_vehicle_sale DESC", $limit: "6000" });
  return cached(`${kind}|${id.make}|${id.family}`, () => get("https://data.wa.gov/resource/rpr4-cgyd.json?" + q));
}
const prefix = (v) => v.slice(0, 8) + "*" + v.slice(9, 10);
async function trims(list) {
  const need = [...new Set(list.map((r) => prefix(r.vin_1_10)))].sort().slice(0, 50);
  return cached("vin|" + need.join(), async () => {
    const j = await get("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVINValuesBatch/", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "format=json&data=" + encodeURIComponent(need.join(";")) });
    return Object.fromEntries((j.Results || []).map((x) => [x.VIN, { trim: String(x.Trim || "").replace(/ \d( P\w\w)?$/, "").trim(), drive: /4x2|FWD|RWD|front|rear/i.test(x.DriveType) ? "2WD" : /AWD|4WD|4x4|all/i.test(x.DriveType) ? "AWD" : "" }]));
  });
}
const words = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9+]+/g, " ").trim().split(" ").filter(Boolean);
const at = (a, p) => a[Math.floor((a.length - 1) * p)];

export async function findSales(car, { used } = {}) {
  const id = identify(car); if (!id || !["ev", "phev"].includes(id.power)) return null;
  const kind = used || (id.year && id.year < new Date().getFullYear() - 1) || /\b(used|certified|cpo|pre-?owned)\b/i.test(car) ? "Used" : "New";
  let list = await rows(id, kind), trim = "", exact = false;
  if (id.year && list.some((r) => +r.model_year === id.year)) { list = list.filter((r) => +r.model_year === id.year); exact = true; }
  else if (kind === "Used" && id.year) return null;
  if (list.length < 5) return null;
  try {
    const T = await trims(list), mine = new Set(words(car)), fam = new Set(words(id.family)), groups = {};
    for (const r of list) { const t = T[prefix(r.vin_1_10)]; if (t && t.trim) (groups[t.trim] = groups[t.trim] || []).push(r); }
    // A trim counts as a match only when every word of it is in the car's name; the longest such trim wins.
    const drive = /\b(awd|4wd|4x4|xdrive|quattro|4matic)\b/i.test(car) ? "AWD" : /\b(rwd|fwd|2wd)\b/i.test(car) ? "2WD" : "";
    const hit = Object.keys(groups).flatMap((t) => t.split(",").map((x) => [x.trim(), t])).map(([x, t]) => [words(x).filter((w) => !fam.has(w)), t]).filter(([w, t]) => w.length && w.every((y) => mine.has(y)) && groups[t].length >= 5).sort((a, b) => b[0].length - a[0].length)[0];
    if (hit) {
      list = groups[hit[1]]; trim = hit[1];
      if (drive) { const d = list.filter((r) => T[prefix(r.vin_1_10)].drive === drive); if (d.length >= 5) { list = d; if (!new RegExp(drive, "i").test(trim)) trim += " " + drive; } }
    }
  } catch { /* model-level numbers are still useful */ }
  const p = list.map((r) => Math.round(+r.sale_price)).sort((a, b) => a - b), dates = list.map((r) => r.date_of_vehicle_sale.slice(0, 10)).sort(), miles = list.map((r) => +r.odometer_reading).filter((x) => x > 0).sort((a, b) => a - b);
  const name = `${exact ? id.year + " " : ""}${id.make} ${id.family.split(" ").map((w) => w.length < 4 || /\d/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)).join(" ").replace(/^BZ/, "bZ").replace("Mach-e", "Mach-E")}${id.power === "phev" ? " plug-in" : ""}${trim ? " " + trim : ""}`;
  return { name, kind: kind.toLowerCase(), trim: !!trim, n: p.length, low: at(p, 0.25), mid: at(p, 0.5), high: at(p, 0.75), from: dates[0], to: dates[dates.length - 1], miles: kind === "Used" && miles.length ? at(miles, 0.5) : null,
    recent: list.slice(0, 4).map((r) => ({ price: Math.round(+r.sale_price), date: r.date_of_vehicle_sale.slice(0, 10), ...(kind === "Used" && +r.odometer_reading ? { miles: +r.odometer_reading } : {}) })) };
}
