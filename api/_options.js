// Which options a car really has. Free VIN decoders stop at engine and trim, so we read the dealer's own page for that car, once,
// and look for the names carmakers use ("Surround View", "Vernasca") and for packages known to include them.
// Not mentioned never means "doesn't have it". Only a named synthetic counts against real leather.
const UA = "SpecScout/1.0 (+https://specscout.io; reads a listing once for a shopper)", SKIP = /(^|\.)(carfax|carvana|autotrader|cargurus|cars|edmunds)\.com$/i;

// Factory packages, by model and year. Sources: BMW NA X5 pricing guide MY2022; cars.com and dealer option sheets for 2021-22.
const PACKS = [
  { make: "BMW", model: "X5", from: 2021, to: 2022, in: { "360° camera": ["Parking Assistance Package"], "Real leather": ["M Sport Package"], "Ventilated seats": ["Luxury Seating Package"], "Panoramic roof": ["Executive Package"], "Adaptive cruise": ["Driving Assistance Professional Package", "Driving Assistance Pro Package"] } }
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
// Folds what the page said into a match. Safe to run again after every new search.
export function settle(m, row) {
  const found = (m.page && m.page.found) || {}, checked = m.checked.slice(), missing = [], unsure = [], soft = new Set((row.prefs && row.prefs.history) || []);
  for (const u of m.unsure) { const r = found[u]; if (!r) unsure.push(u); else if (r[0]) checked.push(`${u}${r[1] && flat(r[1]) !== flat(u) ? ": " + r[1] : ""}, on the dealer's page`); else missing.push(`${u}: the dealer's page says ${r[1]}`); }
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
      return end("read", { found: scan(text, { ...row, year: +(m.car.match(/^\d{4}/) || [0])[0] }, (m.specs || {})["Interior color"]), size: text.length, ...(s ? { sticker: s.href.slice(0, 800) } : {}) });
    }
    return end("none");
  } catch { return end("blocked"); }
}
export const unread = (row, list) => (row.must || []).length || row.details ? list.filter((m) => m.vin && m.src === "auto" && !m.page && !m.edited && !m.gone && m.unsure.length) : [];
