// GET /api/search — dealer inventory search for the car finder (/find/).
// Live data comes from MarketCheck when MARKETCHECK_KEY is set; otherwise clearly
// labelled sample results so the page can be designed and tested.
//
// Every search runs twice: once inside the buyer's radius ("near"), and once as wide
// as the data plan allows ("far": SEARCH_MAX_RADIUS, 100 mi on MarketCheck's free plan,
// 500 on Standard; set 3000+ on Enterprise for truly nationwide).
import { handle, send } from "./_lib.js";

const MC = "https://api.marketcheck.com/v2";
const FEATURE_WORDS = {
  "360° camera": ["360", "surround view", "bird", "panoramic view monitor", "around view"],
  "Real leather": ["leather"],
  "AWD": ["awd", "all-wheel", "all wheel", "4matic", "xdrive", "quattro", "4wd", "4x4"],
  "Heated seats": ["heated front seat", "heated seat", "heated seats"],
  "Ventilated seats": ["ventilated", "cooled seat", "cooled front", "climate seat"],
  "Panoramic roof": ["panoramic", "panorama"],
  "Wireless CarPlay / Android Auto": ["wireless apple carplay", "wireless carplay", "wireless android auto", "wireless smartphone"],
  "Adaptive cruise": ["adaptive cruise", "radar cruise", "dynamic radar", "distronic", "active cruise", "intelligent cruise"],
  "Blind-spot monitor": ["blind spot", "blind-spot", "blis", "side assist"],
  "Tow hitch": ["tow hitch", "trailer hitch", "towing package", "trailer tow", "hitch"],
  "Third row": ["third row", "3rd row", "7 passenger", "7-passenger", "8 passenger"]
};
const COLOR_WORDS = {
  "White": ["white", "pearl", "ivory", "glacier", "snow"], "Black": ["black", "obsidian", "onyx", "ebony"],
  "Grey": ["grey", "gray", "graphite", "gunmetal", "charcoal", "carbon"], "Silver": ["silver", "platinum", "aluminum"],
  "Blue": ["blue", "navy"], "Red": ["red", "ruby", "crimson", "burgundy"], "Green": ["green"], "Brown / bronze": ["brown", "bronze", "copper", "tan", "beige", "gold"]
};

const clean = (v, n = 60) => String(v || "").trim().slice(0, n);
const num = (v) => { const n = parseInt(String(v || "").replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : 0; };

export default handle(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET" });
  const q = Object.fromEntries(new URL(req.url, "http://x").searchParams);
  const f = {
    condition: ["new", "used", "either"].includes(q.condition) ? q.condition : "new",
    make: clean(q.make, 40), model: clean(q.model, 60), trim: clean(q.trim, 60),
    yearMin: num(q.yearMin), maxPrice: num(q.maxPrice), maxMiles: num(q.maxMiles),
    zip: /^\d{5}$/.test(q.zip || "") ? q.zip : "", radius: Math.min(Math.max(num(q.radius) || 50, 5), 500),
    feats: clean(q.feats, 400).split("|").filter((x) => FEATURE_WORDS[x]),
    out: clean(q.out, 200).split("|").filter((x) => COLOR_WORDS[x])
  };
  if (!f.make || !f.model) return send(res, 400, { error: "Pick a make and model." });
  if (!f.zip) return send(res, 400, { error: "Enter a five-digit ZIP code." });

  const key = process.env.MARKETCHECK_KEY;
  const maxR = Math.max(num(process.env.SEARCH_MAX_RADIUS) || (key ? 100 : 3000), f.radius);
  let near, far, sample = false;
  if (key) {
    [near, far] = await Promise.all([mc(key, f, f.radius, "dist"), maxR > f.radius ? mc(key, f, maxR, "price") : Promise.resolve({ listings: [], total: 0 })]);
  } else {
    sample = true;
    ({ near, far } = sampleData(f, maxR));
  }
  const seen = new Set();
  const shape = (list) => list.map(norm).filter((c) => c.vin && !seen.has(c.vin) && seen.add(c.vin)).map((c) => score(c, f)).filter((c) => !c.colorOut);
  const nearL = shape(near.listings || []);
  const farL = shape(far.listings || []).filter((c) => !(c.dist <= f.radius));
  const byFit = (a, b) => b.fit - a.fit || (a.price || 9e9) - (b.price || 9e9);
  nearL.sort(byFit); farL.sort(byFit);

  res.setHeader("Cache-Control", "public, s-maxage=900, stale-while-revalidate=3600");
  send(res, 200, {
    sample, searchedRadius: f.radius, widestRadius: maxR, nationwide: maxR >= 3000,
    near: { total: near.total || nearL.length, listings: nearL },
    far: { total: Math.max((far.total || 0) - (near.total || 0), farL.length), listings: farL }
  });
});

async function mc(key, f, radius, sort) {
  const p = new URLSearchParams({ api_key: key, zip: f.zip, radius: String(radius), make: f.make, model: f.model, rows: "50", start: "0" });
  if (f.condition !== "either") p.set("car_type", f.condition === "new" ? "new" : "used");
  if (f.trim) p.set("trim", f.trim);
  const y = new Date().getFullYear() + 1;
  if (f.yearMin) p.set("year_range", `${f.yearMin}-${y}`);
  if (f.maxPrice) p.set("price_range", `1-${f.maxPrice}`);
  if (f.maxMiles && f.condition !== "new") p.set("miles_range", `0-${f.maxMiles}`);
  if (sort === "price") { p.set("sort_by", "price"); p.set("sort_order", "asc"); } else p.set("sort_by", "dist");
  const r = await fetch(`${MC}/search/car/active?${p}`, { headers: { accept: "application/json" } });
  if (!r.ok) {
    const t = await r.text().catch(() => "");
    const e = new Error(`Inventory search failed (${r.status})`); e.status = 502; e.detail = t.slice(0, 300); throw e;
  }
  const j = await r.json();
  return { listings: j.listings || [], total: j.num_found || 0 };
}

// MarketCheck listing → the shape the page uses. Defensive: fields vary by source.
function norm(l) {
  if (l._sample) return l;
  const b = l.build || {}, d = l.dealer || {}, x = l.extra || {}, m = l.media || {};
  const words = [].concat(x.features || [], x.high_value_features || [], x.options || [], x.options_packages || [], x.seller_comments ? [x.seller_comments] : [])
    .map((w) => (typeof w === "string" ? w : w && (w.name || w.description) || "")).filter(Boolean);
  const sticker = [].concat(l.window_sticker_url || [], x.window_sticker_url || [], (l.links || []).filter((u) => /sticker|monroney/i.test(u.href || u)).map((u) => u.href || u))[0] || "";
  return {
    vin: l.vin || "", year: b.year || "", make: b.make || "", model: b.model || "", trim: b.trim || "",
    price: l.price || 0, msrp: l.msrp || 0, miles: l.miles || 0, condition: l.inventory_type || "",
    color: l.exterior_color || "", baseColor: l.base_ext_color || "", drivetrain: b.drivetrain || "",
    dealer: d.name || "", city: d.city || "", state: d.state || "", dist: typeof l.dist === "number" ? Math.round(l.dist) : null,
    url: l.vdp_url || "", photo: (m.photo_links && m.photo_links[0]) || "", dom: l.dom || null,
    words: words.slice(0, 200), sticker: /^https?:\/\//.test(sticker) ? sticker : ""
  };
}

function score(c, f) {
  const hay = (c.words.join(" | ") + " | " + c.trim + " | " + c.drivetrain).toLowerCase();
  const have = [], unknown = [];
  for (const ft of f.feats) (FEATURE_WORDS[ft].some((w) => hay.includes(w)) ? have : unknown).push(ft);
  const col = (c.baseColor || c.color).toLowerCase();
  const colorOut = !!col && f.out.some((o) => COLOR_WORDS[o].some((w) => col.includes(w)));
  const { words, ...rest } = c;
  return { ...rest, have, unknown, fit: f.feats.length ? have.length / f.feats.length : 1, colorOut };
}

// ---------- sample mode (no data key yet) ----------
const CITIES = [["Fort Lauderdale", "FL", 22], ["Boca Raton", "FL", 41], ["West Palm Beach", "FL", 66], ["Coral Gables", "FL", 12], ["Pembroke Pines", "FL", 19],
  ["Naples", "FL", 108], ["Orlando", "FL", 214], ["Tampa", "FL", 245], ["Jacksonville", "FL", 330], ["Atlanta", "GA", 605], ["Charlotte", "NC", 650],
  ["Houston", "TX", 965], ["Dallas", "TX", 1110], ["Nashville", "TN", 820], ["Philadelphia", "PA", 1015], ["Chicago", "IL", 1190], ["Phoenix", "AZ", 1980], ["Denver", "CO", 1720]];
const COLORS = [["Eminent White Pearl", "White"], ["Obsidian Black", "Black"], ["Graphite Grey", "Grey"], ["Iridium Silver", "Silver"], ["Nightfall Blue", "Blue"], ["Radiant Red", "Red"], ["Nori Green", "Green"], ["Copper Crest", "Brown / bronze"]];
const TRIMS = ["Base", "Premium", "Sport", "Luxury", "Touring"];

function sampleData(f, maxR) {
  let seed = [...(f.make + f.model + f.zip)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const base = 32000 + Math.floor(rnd() * 30000);
  const y = new Date().getFullYear() + 1;
  const all = [];
  for (let i = 0; i < 26; i++) {
    const city = CITIES[Math.floor(rnd() * CITIES.length)];
    const used = f.condition === "used" || (f.condition === "either" && rnd() < 0.5);
    const year = used ? y - 1 - Math.floor(rnd() * 5) : y - (rnd() < 0.3 ? 1 : 0);
    if (f.yearMin && year < f.yearMin) continue;
    const miles = used ? 6000 + Math.floor(rnd() * 60000) : Math.floor(rnd() * 20);
    if (used && f.maxMiles && miles > f.maxMiles) continue;
    const price = Math.round((base * (used ? 0.62 + rnd() * 0.25 - (y - year) * 0.04 : 0.95 + rnd() * 0.18)) / 100) * 100;
    if (f.maxPrice && price > f.maxPrice) continue;
    const [color, baseColor] = COLORS[Math.floor(rnd() * COLORS.length)];
    const feats = Object.keys(FEATURE_WORDS).filter(() => rnd() < 0.55);
    const vin = "SAMPLE" + String(1e10 + Math.floor(rnd() * 9e10)).slice(0, 11);
    all.push({
      _sample: true, vin, year, make: f.make, model: f.model, trim: f.trim || TRIMS[Math.floor(rnd() * TRIMS.length)], price, msrp: used ? 0 : Math.round(price * 1.04 / 100) * 100,
      miles, condition: used ? "used" : "new", color, baseColor, drivetrain: rnd() < 0.6 ? "AWD" : "FWD", dealer: "Sample dealer", city: city[0], state: city[1],
      dist: Math.max(3, Math.round(city[2] * (0.85 + rnd() * 0.3))), url: "", photo: "", dom: Math.floor(rnd() * 90),
      words: feats.map((x) => FEATURE_WORDS[x][0]), sticker: ""
    });
  }
  const near = all.filter((c) => c.dist <= f.radius);
  const far = all.filter((c) => c.dist > f.radius && c.dist <= maxR);
  return { near: { listings: near, total: near.length }, far: { listings: far, total: far.length } };
}
