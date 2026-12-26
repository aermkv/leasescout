// Live dealer listings for the car finder. Source: Auto.dev (AUTODEV_API_KEY; the free plan needs the "Powered by Auto.dev" badge wherever
// listings show). Each VIN is decoded with NHTSA's free vPIC service, which confirms drivetrain, rows and some safety equipment.
import { wishes, scan, settle } from "./_options.js";
const API = "https://api.auto.dev", VIN = /^[A-HJ-NPR-Z0-9]{17}$/;
export const hasSource = () => !!String(process.env.AUTODEV_API_KEY || "").trim();
export async function call(path) {
  const r = await fetch(API + path, { headers: { authorization: "Bearer " + String(process.env.AUTODEV_API_KEY || "").trim(), accept: "application/json" }, signal: AbortSignal.timeout(12000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`Listings ${r.status}: ${JSON.stringify(j.error || j.message || j).slice(0, 200)}`); e.code = r.status; throw e; }
  return j;
}
const COLOR = { White: /white|pearl|ivory|glacier|snow|alpine|mineral white/i, Black: /black|obsidian|onyx|ebony|carbon/i, Grey: /gr[ea]y|graphite|gunmetal|charcoal/i, Silver: /silver|platinum/i, Blue: /blue|navy/i, Red: /red|ruby|crimson|burgundy|maroon/i, Green: /green/i, "Brown / bronze": /brown|bronze|copper|tan|beige|gold/i };
const words = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const known = (s) => { s = String(s || "").trim(); return /^(unspecified|unknown|other|n\/?a|not (specified|available)|-+)$/i.test(s) ? "" : s; };
const tidy = (s) => { s = String(s || "").trim(); return s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s; };
// One number to rank by: price, plus what the miles and the trip are roughly worth. Lower is better.
export const cost = (m) => (m.otd || m.price || 1e6) + (m.miles || 0) * 0.25 + (m.distance || 0) * 2;
const n = (v) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x > 0 ? x : null; };
// Links and pictures: web addresses only, and never one that carries our key.
export const web = (u, img) => { const s = String(u || ""); return s.length < 900 && (img ? /^https:\/\/[^\s"'<>]+$/ : /^https?:\/\/[^\s"'<>]+$/).test(s) && !/api_?key|token=/i.test(s) ? s : ""; };

export function queries(row, loose = false) {
  const base = { "vehicle.make": row.make, "vehicle.model": row.model, limit: "20" }, p = { ...base }, now = new Date().getFullYear() + 2;
  if (row.year_min || row.year_max) p["vehicle.year"] = row.year_min && row.year_min === row.year_max ? String(row.year_min) : `${row.year_min || 1990}-${row.year_max || now}`;
  // Under $1,000 is a placeholder, and those would sort first.
  if (loose) Object.assign(p, { "vehicle.model": row.model + "*" }); else p["retailListing.price"] = `1000-${row.max_price || 900000}`;
  if (!loose && row.max_miles && row.condition !== "new") p["retailListing.miles"] = `0-${row.max_miles}`;
  if (!loose && (row.condition === "new" || row.condition === "used")) p["retailListing.used"] = String(row.condition === "used");
  if (!loose && row.condition !== "new" && row.prefs && row.prefs.cpo_only) p["retailListing.cpo"] = "true";
  const near = (d) => ({ ...p, zip: row.zip, distance: String(d) }), R = parseInt(row.radius, 10), a = R ? near(R) : p;
  if (loose) return [a];
  // Cheapest, lowest-mileage and newest listings, so the list isn't all of one kind.
  const other = row.condition === "new" ? { ...a, sort: "price.asc", page: "2" } : { ...a, sort: "miles.asc" };
  return [{ ...a, sort: "price.asc" }, other, { ...a, sort: "createdAt.desc" }, ...(R ? [] : [{ ...near(250), sort: "price.asc" }])];
}
export const miles = (a, b) => { const R = Math.PI / 180, x = Math.sin((b[1] - a[1]) * R / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return Math.round(7918 * Math.asin(Math.sqrt(x))); };
export async function home(zip) { try { const r = await fetch("https://api.zippopotam.us/us/" + zip, { signal: AbortSignal.timeout(4000) }), p = (await r.json()).places[0]; return [+p.longitude, +p.latitude]; } catch { return null; } }

async function decode(vins) {
  if (!vins.length) return {};
  try {
    const r = await fetch("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVINValuesBatch/", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "format=json&data=" + encodeURIComponent(vins.join(";")), signal: AbortSignal.timeout(12000) });
    return Object.fromEntries(((await r.json()).Results || []).map((x) => [x.VIN, x]));
  } catch { return {}; }
}
export function specs(x = {}, v = {}) {
  const engine = x.EngineCylinders ? [x.DisplacementL && (+x.DisplacementL).toFixed(1) + "L", x.EngineCylinders + "-cylinder", x.Turbo === "Yes" && "turbo"].filter(Boolean).join(" ") : v.engine || "";
  return Object.fromEntries(Object.entries({
    Trim: [x.Series, x.Trim].filter((t, i, a) => t && a.indexOf(t) === i).join(" ") || v.trim, Engine: engine, Horsepower: x.EngineHP ? Math.round(x.EngineHP) + " hp" : "", Fuel: x.ElectrificationLevel || x.FuelTypePrimary || v.fuel,
    Drivetrain: x.DriveType || v.drivetrain, Transmission: v.transmission || x.TransmissionStyle, Body: x.BodyClass || v.bodyStyle, Seats: x.Seats || v.seats, "Interior color": known(v.interiorColor), "Built in": [x.PlantCity, x.PlantState || x.PlantCountry].filter(Boolean).join(", ").toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase())
  }).filter(([, a]) => a).map(([k, a]) => [k, String(a).slice(0, 90)]));
}
// What the VIN itself can prove. Everything else stays "not confirmed" until someone looks.
export function proof(f, x = {}, v = {}) {
  const std = (k) => x[k] === "Standard" ? "standard on this car, from the VIN" : "";
  if (f === "AWD") return /awd|4wd|4x4|all[- ]wheel/i.test(x.DriveType || v.drivetrain || "") ? "from the VIN" : "";
  if (f === "Adaptive cruise") return std("AdaptiveCruiseControl");
  if (f === "Blind-spot monitor") return std("BlindSpotMon");
  if (f === "Third row") return +x.SeatRows >= 3 ? "from the VIN" : "";
  return "";
}
export function shape(l, row, x, from) {
  const v = l.vehicle || {}, r = l.retailListing || {}, vin = String(l.vin || v.vin || "").toUpperCase(); if (!VIN.test(vin) || !v.make) return null;
  const color = known(v.exteriorColor).slice(0, 60);
  if ((row.colors_out || []).some((c) => COLOR[c] && COLOR[c].test(color))) return null;
  if ((row.year_min && v.year < row.year_min) || (row.year_max && v.year > row.year_max)) return null;
  const used = r.used !== false; if ((row.condition === "new" && used) || (row.condition === "used" && !used) || (row.prefs && row.prefs.cpo_only && used && r.cpo !== true)) return null;
  const price = n(r.price) >= 1000 ? n(r.price) : null, odo = r.miles ?? r.mileage; if (row.max_price && price > row.max_price) return null;
  if (row.max_miles && row.condition !== "new" && n(odo) > row.max_miles) return null;
  if (row.must && row.must.includes("AWD") && /4x2|rwd|fwd|rear|front/i.test((x && x.DriveType) || "") && !/awd|4wd|all/i.test(x.DriveType)) return null;
  const s = specs(x, v), trim = v.trim || s.Trim || "", all = words([v.trim, v.series, s.Trim, s.Engine, v.engine].join(" ")), want = words(row.trim).split(" ").filter(Boolean);
  const checked = [], unsure = [];
  for (const f of row.must || []) { const p = proof(f, x, v); p ? checked.push(`${f}, ${p}`) : unsure.push(f); }
  if (want.length) want.every((w) => all.includes(w)) ? checked.push(`${row.trim}, from the listing`) : unsure.push(row.trim);
  unsure.push(...wishes(row.details));
  if (!color && (row.colors_out || []).length) unsure.push("Color");
  if (used) for (const h of (row.prefs && row.prefs.history) || []) unsure.push(`${h} (see the Carfax)`.replace(r.carfaxUrl ? "" : " (see the Carfax)", ""));
  const d = from && Array.isArray(l.location) && l.location.length === 2 ? miles(from, l.location) : null;
  // The listing's own interior color sometimes names the material: "Cognac Vernasca Leather".
  const inside = scan("", { ...row, year: v.year, details: "" }, known(v.interiorColor));
  if (inside["Real leather"] && inside["Real leather"][0]) { unsure.splice(unsure.indexOf("Real leather"), 1); checked.push(`Real leather: ${known(v.interiorColor)}, from the listing`); }
  return settle({ vin, car: [v.year, v.make, v.model, trim].filter(Boolean).join(" ").slice(0, 120), price, miles: n(odo), color, dealer: String(r.dealer || "").slice(0, 120), city: [tidy(r.city), r.state].filter(Boolean).join(", ").slice(0, 80), distance: d,
    url: web(r.vdp), carfax: web(r.carfaxUrl), photo: web(r.primaryImage, true), photoCount: n(r.photoCount) || 0, used, cpo: r.cpo === true, specs: s, checked, unsure, src: "auto" }, row);
}
export async function findCars(row, max = 30) {
  const from = await home(row.zip), run = async (loose) => Promise.allSettled(queries(row, loose).map((p) => call("/listings?" + new URLSearchParams(p))));
  const none = (g) => g.status === "rejected" ? g.reason.code === 400 : !(g.value.data || []).length;
  let got = await run(false); if (got.every(none)) { const wide = await run(true); if (wide[0].status === "fulfilled") got = wide; }
  const ok = got.filter((g) => g.status === "fulfilled").map((g) => g.value); if (!ok.length) throw got[0].reason;
  const seen = new Map(); for (const j of ok) for (const l of Array.isArray(j.data) ? j.data : []) { const v = String(l.vin || (l.vehicle || {}).vin || "").toUpperCase(); if (VIN.test(v) && !seen.has(v)) seen.set(v, l); }
  const T = await decode([...seen.keys()].slice(0, 50)), list = [...seen].map(([v, l]) => shape(l, row, T[v], from)).filter(Boolean);
  // Best first: most must-haves proven, then price, miles and distance together.
  return { list: list.sort((a, b) => b.checked.length - a.checked.length || cost(a) - cost(b)).slice(0, max), read: seen.size };
}
export async function photos(vin) {
  if (!VIN.test(vin)) return [];
  const j = await call("/photos/" + vin), a = (j.data && j.data.retail) || []; return a.map((u) => web(u, true)).filter(Boolean).slice(0, 40);
}
// The factory's own record for one VIN: options and interior. Paid (Auto.dev Growth, about $0.10 a car), so it's off unless AUTODEV_BUILD is "on".
export const hasBuild = () => hasSource() && String(process.env.AUTODEV_BUILD || "").trim().toLowerCase() === "on";
export async function buildText(vin) {
  if (!VIN.test(vin)) return ""; const j = await call("/build/" + vin), b = j.build || (j.data && j.data.build) || j.data || {}, names = (o) => typeof o === "string" ? o : Object.keys(o || {}).join(" / ");
  const opts = Array.isArray(b.options) ? b.options.map((o) => [o.code, o.name || o.description]) : Object.entries(b.options || {}); if (!opts.length && !b.interiorColor) return "";
  return `Upholstery ${names(b.interiorColor)} ${b.interiorColorCode ? `(${b.interiorColorCode})` : ""} | ${opts.map(([c, n]) => `${c} ${n}`).join(" | ")}`.slice(0, 20000);
}
export async function stillListed(vin) { try { await call("/listings/" + vin); return true; } catch (e) { return e.code === 404 ? false : null; } }
