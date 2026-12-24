// Finds recent offers on the same model as an offer being graded. Sources: api/_comps-data.js (automakers' advertised
// leases, written dealer quotes) plus offers logged on Spec Scout. Nothing here names a dealer or a person.
import DATA from "./_comps-data.js";
import { db } from "./_lib.js";
import { effectivePct, num } from "../assets/js/grade.js";

const MAKES = ["Acura", "Alfa Romeo", "Audi", "BMW", "Buick", "Cadillac", "Chevrolet", "Chrysler", "Dodge", "Fiat", "Ford", "Genesis", "GMC", "Honda", "Hyundai", "Infiniti", "Jaguar", "Jeep", "Kia", "Land Rover", "Lexus", "Lincoln", "Lucid", "Mazda", "Mercedes-Benz", "Mini", "Mitsubishi", "Nissan", "Polestar", "Porsche", "Ram", "Rivian", "Subaru", "Tesla", "Toyota", "Volkswagen", "Volvo"];
const ALIAS = { mercedes: "Mercedes-Benz", benz: "Mercedes-Benz", chevy: "Chevrolet", vw: "Volkswagen", "range rover": "Land Rover" };
// Longest names first, so "Corolla Cross" isn't read as "Corolla".
const MODELS = {
  Kia: ["EV3", "EV4", "EV5", "EV6", "EV9", "Niro", "Sportage", "Sorento", "Telluride", "Seltos", "Carnival", "K4", "K5"],
  Hyundai: ["Santa Fe", "Santa Cruz", "Ioniq 5 N", "Ioniq 5", "Ioniq 6", "Ioniq 9", "Tucson", "Palisade", "Elantra N", "Elantra", "Sonata", "Kona", "Venue"],
  Genesis: ["GV60", "GV70", "GV80 Coupe", "GV80", "G70", "G80", "G90"],
  Mazda: ["CX-30", "CX-50", "CX-5", "CX-70", "CX-90", "Mazda3", "MX-5"],
  Subaru: ["Outback", "Forester", "Crosstrek", "Ascent", "Impreza", "WRX", "BRZ", "Trailseeker", "Uncharted", "Solterra"],
  Honda: ["CR-V", "HR-V", "Accord", "Civic Type R", "Civic", "Odyssey", "Passport", "Pilot", "Ridgeline", "Prologue", "Prelude"],
  Toyota: ["Corolla Cross", "GR Corolla", "Corolla", "Grand Highlander", "Highlander", "Land Cruiser", "Crown Signia", "Crown", "4Runner", "Camry", "RAV4", "Prius", "bZ Woodland", "bZ4X", "Tacoma", "Tundra", "Sequoia", "Sienna", "C-HR", "bZ"],
  Lexus: ["UX", "NX", "RX", "TX", "GX", "LX", "RZ", "TZ", "IS", "ES", "LS", "LC"],
  Tesla: ["Model 3", "Model Y", "Model S", "Model X", "Cybertruck"], Rivian: ["R1S", "R1T", "R2"], Lucid: ["Air", "Gravity"], Polestar: ["Polestar 2", "Polestar 3", "Polestar 4"],
  Volvo: ["EX30 CC", "EX30", "EX40", "EX90", "XC40", "XC60", "XC90", "C40", "S60", "V60"], Cadillac: ["Lyriq", "Optiq", "Vistiq", "Escalade", "XT4", "XT5", "XT6", "CT4", "CT5"],
  Chevrolet: ["Bolt EUV", "Bolt EV", "Bolt", "Equinox", "Blazer", "Silverado", "Tahoe", "Suburban", "Traverse", "Trax", "Trailblazer", "Colorado", "Corvette", "Malibu"],
  Ford: ["Mustang Mach-E", "Mustang", "F-150", "Bronco Sport", "Bronco", "Explorer", "Escape", "Maverick", "Expedition", "Ranger"], GMC: ["Sierra", "Hummer", "Yukon", "Acadia", "Terrain", "Canyon"],
  Nissan: ["Leaf", "Ariya", "Rogue", "Altima", "Sentra", "Pathfinder", "Kicks", "Murano", "Frontier"], Volkswagen: ["ID.4", "ID. Buzz", "Atlas", "Tiguan", "Taos", "Jetta", "Golf"],
  Porsche: ["Taycan", "Macan", "Cayenne", "Panamera", "911", "718"], Jeep: ["Grand Cherokee", "Cherokee", "Wrangler", "Wagoneer S", "Grand Wagoneer", "Wagoneer", "Compass", "Gladiator", "Recon"],
  "Land Rover": ["Range Rover Sport", "Range Rover Velar", "Range Rover Evoque", "Range Rover", "Defender", "Discovery"], Lincoln: ["Corsair", "Aviator", "Nautilus", "Navigator"], Mitsubishi: ["Outlander"], Chrysler: ["Pacifica"], Mini: ["Countryman", "Cooper"],
  Audi: ["Q3", "Q4", "Q5", "Q6", "Q7", "Q8", "Q9", "A3", "A5", "A6", "A8", "S3", "S5", "SQ5", "SQ7", "SQ8", "RS"],
};
const clean = (s) => " " + String(s || "").toLowerCase().replace(/[^a-z0-9+]+/g, " ").replace(/\s+/g, " ").trim() + " ";
const has = (t, name) => t.includes(clean(name));

export function identify(car) {
  const t = clean(car), year = num((t.match(/ (20[12]\d) /) || [])[1]);
  let make = MAKES.find((m) => has(t, m)); if (!make) for (const [a, m] of Object.entries(ALIAS)) if (has(t, a)) { make = m; break; }
  if (!make) return null;
  let family = null, m;
  if (make === "BMW") {
    if ((m = t.match(/ (ix3|ix|i[4578]|x[1-7]|xm|z4) /))) family = m[1];
    else if ((m = t.match(/ m?([2-8])\d\d[a-z]* /) || t.match(/ m?([2-8]) (?:series|competition|cs|coupe|sedan|convertible|xdrive) /))) family = m[1] + " series";
    if (family && / convertible /.test(t)) family += " convertible";
  } else if (make === "Mercedes-Benz") {
    const s = t.replace(/ amg /g, " ").replace(/ (gl[abces]|cla|cle|eq[bes]|sl|[ces])(\d{2,3})/g, " $1 $2");
    if ((m = s.match(/ (gl[abces]|cla|cle|eq[bes]|sl) /))) family = m[1];
    else if ((m = s.match(/ ([ces]) (class|\d{2,3}e?) /))) family = m[1] + "-class";
    if (/^eq[es]$/.test(family || "") && / suv /.test(t)) family += " suv";
    if (/^gl[ce]$/.test(family || "") && / coupe /.test(t)) family += " coupe";
    if (family === "cle" && / (cabriolet|convertible) /.test(t)) family += " cabriolet";
    if (family === "e-class" && / wagon /.test(t)) family += " wagon";
  } else {
    // "NX350h", "EV 6", "Mazda 3" and "CRV" are all common ways to write these
    const s = t.replace(/ mach e /g, (x) => t.includes(" mustang ") ? x : " mustang mach e ").replace(/ (ux|nx|rx|tx|gx|lx|rz|tz|is|es|ls|lc)(\d{3})/g, " $1 $2").replace(/ (crv|hrv) /g, (x, a) => ` ${a.slice(0, 2)} v `).replace(/ cx(\d+) /g, " cx $1 ").replace(/ ev (\d) /g, " ev$1 ").replace(/ mazda 3 /g, " mazda3 ").replace(/ rav 4 /g, " rav4 ");
    const list = [...(MODELS[make] || [])].sort((a, b) => b.length - a.length);
    family = (list.find((x) => has(s, x)) || "").toLowerCase() || null;
    if (!family) family = clean(car).replace(clean(make), " ").replace(/ 20\d\d /, " ").trim().split(" ").slice(0, 2).join(" ").replace(/^(\w{2,}) .*$/, "$1") || null;
  }
  if (!family) return null;
  let power = "gas";
  if (/ (plug in|phev|prime|4xe|t8) /.test(t) || (make === "Audi" && / tfsi e /.test(t)) || / \w*\d\de /.test(t) && ["BMW", "Mercedes-Benz"].includes(make) && !/^(i|eq)/.test(family) || / 450h\+ | 550h\+ /.test(t.replace(/(nx|rx|tx)(\d)/g, "$1 $2")) || (make === "Mercedes-Benz" && / 53 /.test(t) && / hybrid /.test(t))) power = "phev";
  else if ((make === "Mercedes-Benz" && family === "cla" && / 250\+ | 350 /.test(t)) || / (ev|electric|electrified|eq|e tron) /.test(t) || (make === "BMW" && /^i/.test(family)) || (make === "Mercedes-Benz" && /^eq/.test(family)) || (make === "Lexus" && (/^[rt]z/.test(family) || (family === "es" && / \w*(350|500)e /.test(t)))) || /^(ev\d|ioniq|gv60|solterra|trailseeker|uncharted|prologue|bz|mustang mach|bolt|lyriq|optiq|vistiq|leaf|ariya|id\.|taycan|ex[349]0|c40|wagoneer s|recon)/.test(family) || /^(Tesla|Rivian|Lucid|Polestar)$/.test(make) || (make === "Audi" && /^q[46]$|^sq6$/.test(family))) power = "ev";
  else if (/ hybrid /.test(t) || (make === "Toyota" && /^(camry|rav4|sienna|crown|crown signia|sequoia|land cruiser|prius)$/.test(family)) || (make === "Honda" && family === "cr-v" && / sport /.test(t)) || (make === "Lexus" && / \w*\d{3}h /.test(t))) power = "hybrid";
  return { make, family, power, year, t };
}

const IDX = DATA.map((c) => ({ ...c, id: identify(`${c.year} ${c.make} ${c.trim}`) }));
const ageDays = (c) => (Date.now() - Date.parse(c.date + (c.date.length === 7 ? "-28" : ""))) / 864e5;
const STOP = new Set(["", "the", "awd", "fwd", "rwd", "2wd", "4wd", "sedan", "suv", "hybrid"]);

// An upload's numbers as the person left them: null when they shouldn't be used as a comparison.
// Confirmed fixes replace what the AI read. Changes nobody confirmed could be someone trying out numbers, so that upload stays out.
export function settled(r) {
  const c = r.corrections || {}, changed = Object.keys(c.final || {}).length > 0;
  if (r.is_test === true || c.car || (changed && !c.ok)) return null;
  const o = { ...(r.offer || {}), ...(c.final || {}) }; for (const k of Object.keys(o)) if (o[k] === null) delete o[k];
  return o;
}
async function logged() {
  const since = new Date(Date.now() - 180 * 864e5).toISOString(), out = [];
  const opt = (p) => db(p).catch(() => []);
  const [offers, graded] = await Promise.all([
    opt(`offers?select=id,car,offer,created_at&offer=not.is.null&stage=in.(quoted,negotiating,final,passed)&created_at=gte.${since}&order=created_at.desc&limit=500`),
    opt(`grade_requests?select=*&source=eq.ai-read&created_at=gte.${since}&order=created_at.desc&limit=500`)
  ]);
  const seen = new Set();
  for (const [rows, src] of [[offers, "dealer"], [graded, "graded"]]) for (const r of rows) {
    const o = src === "graded" ? settled(r) : r.offer || {}; if (!o) continue;
    const id = identify(r.car), msrp = num(o.msrp); if (!id || !msrp || o.type === "buy" && !num(o.selling)) continue;
    // One upload per person and model, so nobody can fill the pool with their own numbers.
    const dupe = src === "graded" ? `${r.ip_hash}|${id.make}|${id.family}|${id.power}` : r.id; if (seen.has(dupe)) continue; seen.add(dupe);
    const show = [id.year, id.make, id.family.replace(/\b[a-z]/g, (x) => x.toUpperCase())].filter(Boolean).join(" ");   // never other people's free text
    out.push({ row: r.id, show, make: id.make, year: id.year, trim: String(r.car || "").replace(/^\s*20\d\d\s+/, "").replace(new RegExp("^" + id.make + "\\s+", "i"), "").slice(0, 60), type: o.type, monthly: num(o.monthly), das: num(o.das) || 0, term: num(o.term), miles: num(o.miles), msrp, selling: num(o.selling),
      tax: o.tax_in_monthly ? num(o.tax_rate) || 7 : 0, payments: num(o.payments) || undefined, first_in_das: o.first_in_das, src, date: String(r.created_at).slice(0, 7), id });
  }
  return out;
}

const label = (c) => c.src === "ad" ? `Automaker ad, not a quote` : c.src === "graded" ? "Offer graded on Spec Scout" : `Written dealer quote${c.region ? ", " + c.region : ""}${c.note ? ", " + c.note : ""}`;
// The closest recent offers to `offer` on the same model and powertrain. Returns { list, discounts } or null.
export async function findComps(car, offer = {}, { skip } = {}) {
  const me = identify(car); if (!me) return null;
  const msrp = num(offer.msrp), term = num(offer.term) || 36, monthly = num(offer.monthly);
  const same = (c) => c.id && c.id.make === me.make && c.id.family === me.family && c.id.power === me.power && ageDays(c) < 180 && (!me.year || !c.year || Math.abs(c.year - me.year) <= 1);
  const pool = [...IDX.filter(same), ...(await logged()).filter(same)].filter((c) => c.row !== skip || !skip)
    .filter((c) => !(c.src !== "ad" && msrp && c.msrp === msrp && (c.monthly === monthly || c.selling === num(offer.selling))));   // the same offer, logged a moment ago
  const words = me.t.split(" ").filter((w) => !STOP.has(w));
  const scored = pool.map((c) => {
    const w = clean(c.trim).split(" ").filter((x) => !STOP.has(x));
    const overlap = w.length ? w.filter((x) => words.includes(x)).length / w.length : 0;
    const far = msrp ? Math.abs(c.msrp - msrp) / msrp : 0.1;
    return { c, far, d: far * 4 + (1 - overlap) + Math.min(Math.abs((c.term || 36) - term), 24) / 24 * 0.8 + (me.year && c.year && c.year !== me.year ? 0.4 : 0) - (c.src === "ad" ? 0 : 0.3) + (c.approx ? 0.2 : 0) };
  }).filter((x) => !msrp || x.far <= 0.25).sort((a, b) => a.d - b.d);
  const list = scored.map((x) => ({ ...x.c, pct: x.c.type === "buy" || !x.c.monthly ? null : effectivePct(x.c) })).filter((c) => c.pct && c.pct > 0.4 && c.pct < 2.5)
    .filter((c, i, a) => !c.q || a.findIndex((x) => x.q === c.q) === i)   // one entry per car, the closest version
    .sort((a, b) => (a.src === "ad") - (b.src === "ad")).slice(0, 6)       // real offers first, ads after
    .filter((c, i, a) => c.src !== "ad" || a.filter((x) => x.src !== "ad").length < 3)
    .map((c) => ({ from: !!c.from, car: c.show || `${c.year} ${c.trim}`, src: c.src, label: label(c), date: c.date, monthly: c.monthly, term: c.term, das: c.das, miles: c.miles || null, msrp: c.msrp, taxed: !!c.tax, approx: !!c.approx, pct: c.pct }));
  const discounts = scored.map((x) => x.c).filter((c, i, a) => !c.q || a.findIndex((x) => x.q === c.q) === i).filter((c) => c.src !== "ad" && c.selling && c.selling < c.msrp * 1.2).slice(0, 6).map((c) => Math.round((c.msrp - c.selling) / c.msrp * 1000) / 10);
  return list.length || discounts.length ? { model: [me.make, me.family].join(" "), list, discounts } : null;
}
