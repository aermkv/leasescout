// What else this car could cost: the price a new one starts at, and what similar used ones are listed for right now.
import { readFileSync } from "node:fs";
import { call, hasSource } from "./_listings.js";
let TRIMS = {}; try { TRIMS = JSON.parse(readFileSync(new URL("../assets/data/trims.json", import.meta.url), "utf8")); } catch (e) { console.error("trims", e.message); }
const flat = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), has = (t, s) => (` ${t} `).includes(` ${flat(s)} `);
export const lineup = (make, model) => TRIMS[`${make}|${model}`] || null;
export function parseCar(car) {
  const t = flat(car), hit = Object.keys(TRIMS).filter((k) => { const [mk, md] = k.split("|"); return (has(t, mk) || (mk === "Mercedes-Benz" && /\bmercedes\b/.test(t)) || (mk === "Volkswagen" && /\bvw\b/.test(t)) || (mk === "Chevrolet" && /\bchevy\b/.test(t))) && has(t, md); }).sort((a, b) => b.length - a.length)[0]; if (!hit) return null;
  const [make, model] = hit.split("|"), e = TRIMS[hit], year = +(t.match(/\b(20[0-4]\d)\b/) || [0])[0] || null, words = t.split(" "), trim = (e.trims || []).map((x) => ({ x, w: flat(x.name).split(" ") })).filter(({ w }) => w.every((y) => words.includes(y) || t.replace(/ /g, "").includes(y))).sort((a, b) => b.w.length - a.w.length)[0];
  return { make, model, year, trim: trim ? trim.x.name : "", base: trim && trim.x.msrp && e.year && (!year || Math.abs(year - e.year) <= 1) ? { name: `${e.year} ${make} ${model} ${trim.x.name}`, msrp: trim.x.msrp, year: e.year } : null };
}
const mid = (a) => { const b = [...a].sort((x, y) => x - y), i = b.length >> 1; return b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2; }, cache = new Map();
export async function findMarket(car, { used, odometer, selling, vin } = {}) {
  const c = parseCar(car); if (!c) return null; const out = { base: c.base }; if (!used || !hasSource() || !c.year) return out.base ? out : null;
  const m = Number(odometer) || 0, band = m ? [Math.max(0, Math.round((m - Math.max(8000, m * 0.5)) / 1000) * 1000), Math.round((m + Math.max(8000, m * 0.5)) / 1000) * 1000] : null, key = `${c.make}|${c.model}|${c.year}|${band}`, me = /^[A-HJ-NPR-Z0-9]{17}$/i.test(vin || "") ? vin.toUpperCase() : "";
  const exact = me ? call("/listings/" + me).then((j) => { const l = j.data || j, r = l.retailListing || {}; return Number(r.price) || null; }).catch(() => null) : null; let l = cache.get(key);
  if (!l || Date.now() - l.at > 6 * 36e5) {
    // Newest listings in the same mileage range: sorting by price would only show the extremes.
    const q = { "vehicle.make": c.make, "vehicle.model": c.model, "vehicle.year": String(c.year), "retailListing.used": "true", "retailListing.price": "1000-900000", ...(band ? { "retailListing.miles": band.join("-") } : {}), limit: "20", sort: "createdAt.desc" };
    const got = await Promise.allSettled(["1", "2"].map((page) => call("/listings?" + new URLSearchParams({ ...q, page })))), seen = new Map();
    for (const g of got) if (g.status === "fulfilled") for (const x of g.value.data || []) { const r = x.retailListing || {}, v = x.vehicle || {}, id = String(x.vin || v.vin || "").toUpperCase(), p = Number(r.price), mi = Number(r.miles); if (id && p > 1000 && r.miles != null && mi >= 0) seen.set(id, { vin: id, price: p, miles: mi, trim: flat([v.trim, v.series].filter(Boolean).join(" ")) }); }
    l = { at: Date.now(), list: [...seen.values()] }; if (l.list.length) cache.set(key, l); if (cache.size > 200) cache.delete(cache.keys().next().value);
  }
  const own = await exact; if (own > 1000 && selling && Math.abs(own - selling) > 50 && Math.abs(own / selling - 1) < 0.4) out.listed = own;
  const want = flat(c.trim).split(" ").filter(Boolean), miles = m || null;
  // The same trim with similar miles. Too few of those, and we say nothing rather than guess.
  const near = l.list.filter((x) => x.vin !== me && (!want.length || want.every((w) => x.trim.split(" ").includes(w) || x.trim.replace(/ /g, "").includes(w))) && (miles == null || Math.abs(x.miles - miles) <= Math.max(8000, miles * 0.5)));
  if (want.length && near.length >= 4) { const p = near.map((x) => x.price).sort((a, b) => a - b); out.used = { n: near.length, mid: Math.round(mid(p)), low: p[0], high: p[p.length - 1], miles: Math.round(mid(near.map((x) => x.miles)) / 100) * 100, name: `${c.year} ${c.make} ${c.model} ${c.trim}` }; }
  return out.base || out.used || out.listed ? out : null;
}
