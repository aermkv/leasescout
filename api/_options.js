// Which options a car really has. Free VIN decoders stop at engine and trim, so we read the dealer's own page for that car, once,
// and look for the names carmakers use ("Surround View", "Vernasca") and for packages known to include them.
// Not mentioned never means "doesn't have it", and a dealer page saying SensaTec doesn't either: these pages often list the model's standard
// equipment. 5UXCR4C00N9K70773 said SensaTec while BMW's record has code MCSW, Black Vernasca leather. So a page can confirm, never rule out.
import { fromGuide, codesFor } from "./_guide.js";
const UA = "SpecScout/1.0 (+https://specscout.io; reads a listing once for a shopper)", SKIP = /(^|\.)(carfax|carvana|autotrader|cargurus|cars|edmunds)\.com$/i;

// Factory packages, by model and year. Sources: BMW NA X5 pricing guide MY2022; cars.com and dealer option sheets for 2021-22.
const PACKS = [
  { make: "BMW", model: "X5", from: 2021, to: 2022, in: { "360° camera": ["Parking Assistance Package"], "Real leather": ["M Sport Package"], "Ventilated seats": ["Luxury Seating Package"], "Panoramic roof": ["Executive Package"], "Adaptive cruise": ["Driving Assistance Professional Package", "Driving Assistance Pro Package"] },
    codes: { "360° camera": ["ZPK", "Parking Assistance Package"], "Real leather": ["ZMP", "M Sport Package"] } }   // factory records list packages by code alone
];
// Names that settle a feature on their own.
const NAMES = {
  "360° camera": /surround[- ]?view(?: (?:w\/|with) ?3d view)?|(?:3d )?surround vision|around[- ]view|panoramic view monitor|bird'?s?[- ]?eye[- ]view(?: camera| monitor)?|top[- ]view camera|360(?:°|º|-| )*(?:degree)?[- ]*(?:view )?(?:camera|surround|parking camera)s?/gi,
  "Heated seats": /heated (?:(?:front|rear|driver|passenger|and|&|\/|row|1st|first) ?){0,5}seats?|heated and ventilated (?:front )?seats/gi,
  "Ventilated seats": /(?:ventilated|cooled) (?:(?:front|rear|driver|passenger|and|&) ?){0,4}seats?|heated and ventilated (?:front )?seats/gi,
  "Panoramic roof": /panoram(?:ic|a)(?: \w+){0,2} (?:roof|sunroof|moonroof)|(?:roof|sunroof|moonroof)[ :-]+panoramic/gi,
  "Wireless CarPlay / Android Auto": /wireless (?:apple )?carplay|wireless android auto|apple carplay[^.]{0,12}wireless/gi,
  "Adaptive cruise": /adaptive cruise(?: control)?|active cruise control|distronic(?: plus)?|dynamic radar cruise|driving assistance professional/gi,
  "Blind-spot monitor": /blind[- ]?spot (?:monitor\w*|detection|warning|information|assist|sensor|alert)|side blind zone alert/gi,
  "Tow hitch": /(?:tow|towing|trailer) hitch|hitch receiver/gi, "Third row": /(?:third|3rd)[- ]row (?:seat\w*|bench)/gi, "AWD": /all[- ]wheel drive|\bawd\b/gi
};
const HIDE = /(?:nappa|merino|vernasca|dakota|valcona)/i;
const HIDES = /(?:(?:extended|full|fine) )?(?:vernasca|merino|dakota|valcona|semi-aniline|nappa|napa)(?: leather)?(?: upholstery| seats?)?(?!(?: \w+){0,2} (?:steering|shift|dash))/gi;
const FAKE = /(?:sensatec|sensafin|mb-?tex|artico|nuluxe|softex|startex|h-?tex|syntex|nordico|leatherette|synthetic leather|faux leather|vegan leather)(?: perforated)?(?: (?:upholstery|seat(?:s|ing)?(?: trim| surfaces| upholstery)?|interior)\b)/gi;
const PLAIN = /(?:perforated |genuine )?leather(?:-trimmed|-appointed)?(?: |-)(?:upholstery|seat(?:s|ing)?(?: trim| surfaces| upholstery)?)/gi;
const LOOSE = new Set(["BMW", "Mini", "Mercedes-Benz", "Lexus", "Toyota", "Volvo", "Volkswagen", "Tesla", "Subaru", "Hyundai", "Kia"]); // "leather seats" on these pages often means the synthetic

const hits = (re, t) => [...t.matchAll(re)].filter((m) => !/\b(available|optional|without|not|no|add|upgrade to)\W+(?:\w+\W+)?$/i.test(t.slice(Math.max(0, m.index - 28), m.index))).map((m) => m[0].replace(/\s+/g, " ").trim());
const flat = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const wishes = (d) => String(d || "").split(/[,;\n]+|\s+and\s+/).map((x) => x.trim().slice(0, 90)).filter(Boolean).slice(0, 8);

export function scan(text, row, interior = "") {
  const t = String(text || "").replace(/&amp;/g, "&").replace(/&deg;/g, "°").replace(/&#0?39;|&rsquo;|’/g, "'").replace(/[®™]|&reg;|&trade;/g, "").replace(/\s+/g, " "), out = {}, low = flat(t), pack = PACKS.find((p) => p.make === row.make && p.model === row.model && row.year >= p.from && row.year <= p.to);
  const inPack = (f) => pack && (pack.in[f] || []).find((p) => hits(new RegExp(p.replace(/ /g, "\\s+"), "gi"), t).length);
  for (const f of row.must || []) {
    if (f === "Real leather") {
      const real = hits(HIDES, t).filter((x) => HIDE.test(x) || /aniline/i.test(x)), fake = hits(FAKE, t), named = HIDE.test(interior) ? interior : "", syn = /sensatec|sensafin|mb-?tex|artico|nuluxe|softex|leatherette/i.test(interior) ? interior : "", p = inPack(f), plain = !LOOSE.has(row.make) && hits(PLAIN, t)[0];
      const yes = real[0] || named || p || plain, no = fake[0] || syn; if (yes && !no) out[f] = [true, yes]; else if (no && !yes) out[f] = [false, no];
      continue;
    }
    const n = NAMES[f] && hits(NAMES[f], t)[0], p = inPack(f); if (n || p) out[f] = [true, n || p];
  }
  for (const w of wishes(row.details)) if (!/^(no|not|without)\b/i.test(w) && flat(w).length > 3 && ` ${low} `.includes(` ${flat(w)} `)) out[w] = [true, ""];
  return out;
}
// A factory record the shopper looked up by VIN and pasted in (bimmer.work and the like). Unlike a dealer page, this can rule a car out.
// Upholstery codes from BMW's X5 guide: MC Vernasca, VA and ZA Extended Merino, K8 SensaTec. 5DL is Surround View.
export function factory(text, row) {
  const t = String(text || "").replace(/\s+/g, " "), out = {}, year = row.year, guide = (row.guides || {})[year], pack = PACKS.find((p) => p.make === row.make && p.model === row.model && year >= p.from && year <= p.to);
  const code = (f) => { const c = pack && pack.codes[f]; const w = [...(c ? [c] : []), ...codesFor(guide, f)].find(([k]) => new RegExp(`\\b${k}\\b`).test(t)); return w ? `${w[1]} (${w[0]})` : ""; };
  for (const f of row.must || []) {
    if (f === "Real leather") {
      const real = t.match(/(?:leder |leather )?(?:vernasca|merino|dakota|nappa)(?: \w+)?(?: \([A-Z0-9]{4}\))?/i) || (row.make === "BMW" && t.match(/\b(?:MC|VA|ZA)[A-Z]{2}\b/)), fake = t.match(/upholstery\W+(?:\w+ ){0,2}(?:sensatec|sensafin|mb-?tex|artico|nuluxe|softex|startex|h-?tex|syntex|nordico|leatherette|cloth)[^()|]{0,24}(?:\([A-Z0-9]{4}\))?/i) || (row.make === "BMW" && t.match(/\bK8[A-Z]{2}\b/)), hide = !fake && t.match(/upholstery\W+(?:[\w-]+ ){0,4}leather\b(?!ette)/i);
      if (real) out[f] = [true, real[0].trim()]; else if (code(f)) out[f] = [true, code(f)]; else if (hide) out[f] = [true, hide[0].replace(/^upholstery\W+/i, "").trim()]; else if (fake) out[f] = [false, fake[0].replace(/^upholstery\W+/i, "").trim()];
    } else { const n = (NAMES[f] && hits(NAMES[f], t)[0]) || (f === "360° camera" && /\bS?0?5DLA?\b/.test(t) && "Surround View (5DL)") || code(f) || (f === "Heated seats" && (t.match(/seat heating/i) || [])[0]) || (f === "Ventilated seats" && (t.match(/(?:active seat ventilation|seat ventilation|climate seats?)/i) || [])[0]); if (n) out[f] = [true, n]; }
  }
  const low = flat(t); for (const w of wishes(row.details)) if (flat(w).length > 3 && ` ${low} `.includes(` ${flat(w)} `)) out[w] = [true, ""];
  return out;
}
export const openMusts = (m, row) => m.unsure.map((x) => x.split(". The dealer's page says ")[0]).filter((u) => (row.must || []).includes(u));
const DOUBT = ". The dealer's page says ";
// Folds what the dealer's page and the factory record said into a match. Safe to run again after every new search.
export function settle(m, row) {
  const page = (m.page && m.page.found) || {}, fact = m.fact || {}, no = Object.keys(fact).filter((k) => !fact[k][0]), known = fromGuide((row.guides || {})[+(String(m.car).match(/^\d{4}/) || [0])[0]], m), about = (t, k) => t === k || t.startsWith(k + ":") || t.startsWith(k + ","), unsure = [], soft = new Set((row.prefs && row.prefs.history) || []);
  const checked = m.checked.filter((t) => !no.some((k) => about(t, k))), missing = no.map((k) => `${k}: the factory record says ${fact[k][1]}`), say = (u, r, from) => checked.push(`${u}${r[1] && flat(r[1]) !== flat(u) ? ": " + r[1] : ""}, ${from}`);
  for (const x of m.unsure) {
    const u = x.split(DOUBT)[0], r = page[u]; if (no.includes(u)) continue;
    if (fact[u]) say(u, fact[u], "from the factory record"); else if (r && r[0]) say(u, r, "on the dealer's page"); else if (known.std[u]) checked.push(`${u}: ${known.std[u]}`); else if (known.pack[u]) say(u, [true, known.pack[u]], "on the dealer's page");
    else unsure.push(r ? `${u}${DOUBT}${r[1]}, but dealer pages often list the standard seats. Check the factory record` : u);
  }
  const open = unsure.filter((u) => !soft.has(u.replace(/ \(see the Carfax\)$/, "")));
  return { ...m, checked, unsure, missing, fit: missing.length ? "near" : open.length ? "maybe" : "yes" };
}
const safe = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !x.port && !x.username && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(x.hostname) && !/\.(internal|local|localhost|lan|home|corp)$/i.test(x.hostname) ? x : null; } catch { return null; } };
const get = (u) => fetch(u, { redirect: "manual", headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(7000) });
async function allowed(x, cache) {
  if (!cache.has(x.origin)) cache.set(x.origin, (async () => { try { const r = await get(x.origin + "/robots.txt"); return r.status === 200 ? (await r.text()).slice(0, 60000) : ""; } catch { return ""; } })());
  let mine = false, group = false, best = ["", true];
  for (const l of (await cache.get(x.origin)).split(/\r?\n/)) {
    const [, k, v] = l.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) || []; if (!k) continue; const key = k.toLowerCase();
    if (key === "user-agent") { if (!group) mine = false; group = true; if (v === "*" || /^specscout/i.test(v)) mine = true; continue; } group = false;
    if (mine && v && (key === "disallow" || key === "allow")) { const re = new RegExp("^" + v.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\\?\$$/, "$")); if (re.test(x.pathname + x.search) && v.length >= best[0].length) best = [v, key === "allow"]; }
  }
  return best[1];
}
// One public page as text, politely: our own name on the request, robots.txt respected, no private addresses. "" when we can't.
export async function pageText(url, cache = new Map()) {
  let x = safe(url); try { for (let i = 0; i < 4 && x; i++) { if (!(await allowed(x, cache))) return ""; const r = await get(x.href); if (r.status >= 300 && r.status < 400) { x = safe(new URL(r.headers.get("location") || "", x).href); continue; } return r.ok ? (await r.text()).slice(0, 2e6) : ""; } } catch { /* unreachable */ } return "";
}
export async function readPage(m, row, cache = new Map()) {
  const at = new Date().toISOString(), end = (state, x = {}) => ({ at, state, found: {}, ...x }); let x = safe(m.url); if (!x) return end("none");
  try {
    for (let i = 0; i < 4; i++) {
      if (SKIP.test(x.hostname) || !(await allowed(x, cache))) return end("skipped");
      const r = await get(x.href); if (r.status >= 300 && r.status < 400) { x = safe(new URL(r.headers.get("location") || "", x).href); if (!x) return end("none"); continue; }
      if (!r.ok) return end("blocked", { code: r.status });
      const html = (await r.text()).slice(0, 3e6); if (!html.toUpperCase().includes(m.vin)) return end("other");
      const text = html.replace(/<(script|style|noscript|svg|nav|footer)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " | ").replace(/(\s*\|\s*)+/g, " | ");
      const sticker = (html.match(/href=["']([^"']*(?:monroney|window-?_?sticker)[^"']*)["']/i) || [])[1], s = sticker && safe(new URL(sticker.replace(/&amp;/g, "&"), x).href);
      return end("read", { found: scan(text, { ...row, year: +(m.car.match(/^\d{4}/) || [0])[0] }, (m.specs || {})["Interior color"]), size: text.length, packs: [...new Set((text.replace(/&amp;/g, "&").match(/[A-Z0-9][\w&'\/.+ -]{2,50}? (?:Package|Pkg|Group)\b/g) || []).map((p) => p.replace(/\s+/g, " ").replace(/Pkg$/, "Package").trim()))].slice(0, 60), ...(s ? { sticker: s.href.slice(0, 800) } : {}) });
    }
    return end("none");
  } catch { return end("blocked"); }
}
export const unread = (row, list) => (row.must || []).length || row.details ? list.filter((m) => m.vin && m.src === "auto" && !m.edited && !m.gone && ((!m.page && m.unsure.length) || ((m.missing || []).length && !m.fact))) : [];
