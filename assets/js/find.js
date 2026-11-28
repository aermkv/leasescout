import { MAKES, PHOTOS, FEATURES, COLORS } from "./models.js";

const KEY = "leasescout-find-v1";
const NOW = new Date().getFullYear() + 1;
const YEARS = ["", ...Array.from({ length: 12 }, (_, i) => NOW - i)];
const ODO = [["", "Any mileage"], ["15000", "Under 15,000"], ["30000", "Under 30,000"], ["50000", "Under 50,000"], ["75000", "Under 75,000"]];
const RADII = ["25", "50", "100", "250"];
const blank = () => ({ condition: "new", make: "", model: "", trim: "", yearMin: "", maxPrice: "", maxMiles: "", zip: "", radius: "50", feats: [], out: [] });

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => (n ? "$" + Number(n).toLocaleString("en-US") : "");
const miles = (n) => Number(n || 0).toLocaleString("en-US");

let F = load();
let R = null;          // last results
let busy = false, err = "", collapsed = false, farSort = "fit";

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d) return Object.assign(blank(), d); } catch (e) {}
  const f = blank();
  try { // borrow the ZIP and first car from the quote form, if any
    const i = JSON.parse(localStorage.getItem("leasescout-intake-v2") || "null");
    if (i) { f.zip = i.zip || ""; const c = (i.cars || [])[0]; if (c && c.model !== "Other") { f.make = c.make; f.model = c.model; f.feats = c.feats || []; f.out = c.out || []; } if (i.type === "buy" && i.condition) f.condition = i.condition; }
  } catch (e) {}
  return f;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) {} }

// ---------- filters ----------
function seg(k, opts) {
  return `<div class="chips" role="radiogroup">${opts.map(([v, l]) => `<button type="button" class="chip" role="radio" data-set="${k}" data-v="${v}" aria-pressed="${F[k] === v}" aria-checked="${F[k] === v}">${l}</button>`).join("")}</div>`;
}
function vFilters() {
  const models = F.make ? MAKES[F.make].map((m) => m[0]) : [];
  const used = F.condition !== "new";
  const chosen = [F.make, F.model].filter(Boolean).join(" ");
  return `
  <div class="f-head">
    <h1 class="display">Find the<br>exact car.</h1>
    <p class="dim">Dealer inventory, new and used, checked against the options you need. Near you first, then everywhere else.</p>
  </div>
  <button type="button" class="f-toggle" data-act="toggle" aria-expanded="${!collapsed}">
    <span class="mono">Search</span><span>${esc(chosen || "Pick a car")}${F.zip ? " · " + esc(F.zip) + " · " + esc(F.radius) + " mi" : ""}</span><span class="mono" aria-hidden="true">${collapsed ? "Edit" : "−"}</span>
  </button>
  <div class="f-body">
    <fieldset class="group"><legend>Condition</legend>${seg("condition", [["new", "New"], ["used", "Used or certified"], ["either", "Either"]])}</fieldset>
    <div class="row2 group">
      <div class="field"><label for="make">Make</label><select id="make" data-k="make"><option value="">Choose a make</option>${Object.keys(MAKES).map((m) => `<option ${m === F.make ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></div>
      <div class="field"><label for="model">Model</label><select id="model" data-k="model" ${F.make ? "" : "disabled"}><option value="">${F.make ? "Choose a model" : "Pick a make first"}</option>${models.map((m) => `<option ${m === F.model ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></div>
    </div>
    <div class="row2 group">
      <div class="field"><label for="trim">Trim <small>optional</small></label><input id="trim" type="text" data-k="trim" value="${esc(F.trim)}" placeholder="e.g. Premium" autocomplete="off"></div>
      <div class="field"><label for="maxPrice">Max price <small>optional</small></label><input id="maxPrice" type="text" inputmode="numeric" data-k="maxPrice" value="${esc(F.maxPrice ? money(F.maxPrice) : "")}" placeholder="e.g. $55,000" autocomplete="off"></div>
    </div>
    ${used ? `<div class="row2 group">
      <div class="field"><label for="yearMin">Model years</label><select id="yearMin" data-k="yearMin">${YEARS.map((y) => `<option value="${y}" ${String(y) === String(F.yearMin) ? "selected" : ""}>${y === "" ? "Any year" : y + " or newer"}</option>`).join("")}</select></div>
      <div class="field"><label for="maxMiles">Odometer</label><select id="maxMiles" data-k="maxMiles">${ODO.map(([v, l]) => `<option value="${v}" ${v === String(F.maxMiles) ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    </div>` : ""}
    <fieldset class="group"><legend>Must-haves</legend><div class="chips">
      ${FEATURES.map((f) => `<button type="button" class="chip" data-tog="feats" data-v="${esc(f)}" aria-pressed="${F.feats.includes(f)}">${F.feats.includes(f) ? "✓ " : ""}${esc(f)}</button>`).join("")}
    </div></fieldset>
    <fieldset class="group"><legend>Colors · tap any you'd rule out</legend><div class="swatches">
      ${COLORS.map(([n, hex]) => `<button type="button" class="sw" data-tog="out" data-v="${n}" aria-pressed="${F.out.includes(n)}" aria-label="${F.out.includes(n) ? "Ruled out: " : "OK: "}${n}"><span class="c" style="background:${hex}"></span>${n}</button>`).join("")}
    </div></fieldset>
    <div class="row2 group">
      <div class="field"><label for="zip">ZIP code</label><input id="zip" type="text" inputmode="numeric" maxlength="5" autocomplete="postal-code" data-k="zip" value="${esc(F.zip)}" placeholder="33141"></div>
      <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl">Near me means within</legend>${seg("radius", RADII.map((r) => [r, r + " mi"]))}</fieldset>
    </div>
    <p class="err" role="alert">${esc(err)}</p>
    <button type="submit" class="btn" ${busy ? "disabled" : ""}>${busy ? "Searching…" : "Search inventory"} <span aria-hidden="true">→</span></button>
  </div>`;
}

// ---------- results ----------
function card(c) {
  const p = c.photo || (PHOTOS[c.make + "|" + c.model] || {}).src;
  const name = `${c.year} ${c.make} ${c.model}`;
  const fit = F.feats.length ? `<div class="fit">${c.have.map((x) => `<span class="ok">✓ ${esc(x)}</span>`).join("")}${c.unknown.map((x) => `<span class="q">? ${esc(x)}</span>`).join("")}</div>` : "";
  const far = c.dist != null && R && c.dist > R.searchedRadius;
  return `<article class="lcard">
    <div class="ph">${p ? `<img src="${esc(p)}" alt="${esc(name)}" loading="lazy" referrerpolicy="no-referrer">` : `<div class="mono-ph" aria-hidden="true">${esc(c.model)}</div>`}
      <span class="tag">${c.condition === "used" ? "Used" : c.condition === "certified" ? "Certified" : "New"}${R && R.sample ? " · Sample" : ""}</span>
      ${c.dist != null ? `<span class="dist ${far ? "far" : ""}">${miles(c.dist)} mi</span>` : ""}</div>
    <div class="body">
      <div class="top"><div><div class="mono faint">${esc(c.trim || "")}</div><b>${esc(name)}</b></div><div class="price">${money(c.price) || `<span class="dim">Call</span>`}</div></div>
      <div class="facts">${[c.condition !== "new" && c.miles ? miles(c.miles) + " mi" : "", c.color, c.drivetrain].filter(Boolean).map(esc).join(" · ")}</div>
      <div class="dealer">${esc([c.dealer, [c.city, c.state].filter(Boolean).join(", ")].filter(Boolean).join(" · "))}</div>
      ${fit}
      <div class="acts">
        <button type="button" class="btn" data-quote="${esc(c.vin)}">Get quotes on this car <span aria-hidden="true">→</span></button>
        <span class="links">${c.url ? `<a class="link" href="${esc(c.url)}" target="_blank" rel="noopener nofollow">Listing ↗</a>` : ""}${c.sticker ? `<a class="link" href="${esc(c.sticker)}" target="_blank" rel="noopener nofollow">Window sticker ↗</a>` : ""}</span>
      </div>
      <div class="mono faint vin">VIN ${esc(c.vin)}</div>
    </div>
  </article>`;
}

function vResults() {
  if (busy && !R) return `<div class="r-empty"><span class="mono">Searching…</span></div>`;
  if (!R) return `<div class="r-empty"><div class="mono faint">How it works</div>
    <ol class="how"><li><b>Search near you</b><span class="dim">Every matching car on dealer lots within your radius, checked against your must-haves.</span></li>
    <li><b>Then everywhere else</b><span class="dim">If the right car is farther away, it shows up below as outside your area, with the distance.</span></li>
    <li><b>Get it quoted</b><span class="dim">Pick one and we ask that dealer, and others with the same car, for a written price on that exact VIN.</span></li></ol></div>`;
  const far = R.far.listings.slice().sort(farSort === "dist" ? (a, b) => (a.dist || 0) - (b.dist || 0) : farSort === "price" ? (a, b) => (a.price || 9e9) - (b.price || 9e9) : () => 0);
  const what = `${F.condition === "used" ? "used " : F.condition === "new" ? "new " : ""}${F.make} ${F.model}${F.trim ? " " + F.trim : ""}`;
  const nearest = far.reduce((m, c) => (c.dist != null && (m == null || c.dist < m) ? c.dist : m), null);
  return `
  ${R.sample ? `<p class="note sample"><span><b>Sample results.</b> Live dealer inventory turns on once the data feed is connected. Prices, dealers and VINs below are placeholders for testing the layout.</span></p>` : ""}
  <div class="r-head"><h2 class="h2">${R.near.listings.length} near you</h2><span class="mono faint">${esc(what)} · within ${R.searchedRadius} mi of ${esc(F.zip)}</span></div>
  ${R.near.listings.length ? `<div class="grid">${R.near.listings.map(card).join("")}</div>` : `<div class="r-empty small">Nothing matching within ${R.searchedRadius} miles${far.length ? ". The closest matches are below." : "."}</div>`}
  <div class="r-head far"><div><h2 class="h2">${far.length} outside your area</h2><span class="mono faint">${R.nationwide ? "Nationwide" : `Up to ${miles(R.widestRadius)} mi`}${nearest ? ` · nearest ${miles(nearest)} mi` : ""}</span></div>
    ${far.length > 1 ? `<div class="chips sort" role="radiogroup" aria-label="Sort">${[["fit", "Best match"], ["price", "Price"], ["dist", "Distance"]].map(([v, l]) => `<button type="button" class="chip mono" data-sort="${v}" aria-pressed="${farSort === v}">${l}</button>`).join("")}</div>` : ""}</div>
  ${far.length ? `<p class="dim small-note">Farther cars can still be the better deal: many dealers deliver, or quote a price that's worth a flight and a drive home.</p><div class="grid">${far.map(card).join("")}</div>` : `<div class="r-empty small">No other matches${R.nationwide ? " nationwide" : ` within ${miles(R.widestRadius)} miles`}. Try fewer must-haves or a broader trim.</div>`}`;
}

function render() {
  $("#filters").innerHTML = vFilters();
  $("#filters").dataset.collapsed = collapsed;
  $("#results").innerHTML = vResults();
}

// ---------- actions ----------
async function search() {
  if (!F.make || !F.model) { err = "Pick a make and model."; render(); return; }
  if (!/^\d{5}$/.test(F.zip)) { err = "Enter a five-digit ZIP code."; render(); return; }
  err = ""; busy = true; render();
  const p = new URLSearchParams({ condition: F.condition, make: F.make, model: F.model, trim: F.trim, yearMin: F.condition === "new" ? "" : F.yearMin,
    maxPrice: F.maxPrice, maxMiles: F.condition === "new" ? "" : F.maxMiles, zip: F.zip, radius: F.radius, feats: F.feats.join("|"), out: F.out.join("|") });
  try {
    const r = await fetch("/api/search?" + p);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Search didn't go through.");
    R = j; collapsed = window.matchMedia("(max-width: 999px)").matches;
  } catch (e) { err = e.message + " Try again in a minute."; }
  busy = false; render();
  if (R && !err) { const el = $("#results"); el.focus({ preventScroll: true }); if (collapsed) window.scrollTo({ top: 0 }); }
}

function quote(vin) {
  const c = R && [...R.near.listings, ...R.far.listings].find((x) => x.vin === vin);
  if (!c) return;
  const handoff = { make: c.make, model: c.model, trim: c.trim, year: c.year, vin: R.sample ? "" : c.vin, img: c.photo, price: c.price, dealer: c.dealer,
    city: [c.city, c.state].filter(Boolean).join(", "), url: c.url, dist: c.dist, condition: c.condition, feats: F.feats, out: F.out };
  try {
    localStorage.setItem("leasescout-handoff", JSON.stringify(handoff));
    // carry ZIP across so the quote form doesn't ask twice
    const i = JSON.parse(localStorage.getItem("leasescout-intake-v2") || "null");
    if (i && !i.zip) { i.zip = F.zip; localStorage.setItem("leasescout-intake-v2", JSON.stringify(i)); }
    else if (!i) localStorage.setItem("leasescout-intake-v2", JSON.stringify({ cars: [], zip: F.zip, type: c.condition === "new" ? "lease" : "buy", condition: c.condition === "new" ? "new" : "used" }));
  } catch (e) {}
  location.href = "/start/";
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button,a"); if (!t) return;
  if (t.dataset.set) { F[t.dataset.set] = t.dataset.v; save(); render(); }
  else if (t.dataset.tog) { const k = t.dataset.tog, v = t.dataset.v; F[k] = F[k].includes(v) ? F[k].filter((x) => x !== v) : F[k].concat(v); save(); render(); }
  else if (t.dataset.act === "toggle") { collapsed = !collapsed; render(); }
  else if (t.dataset.sort) { farSort = t.dataset.sort; render(); }
  else if (t.dataset.quote) quote(t.dataset.quote);
});
document.addEventListener("input", (e) => {
  const t = e.target, k = t.dataset.k; if (!k) return;
  if (k === "zip") { t.value = t.value.replace(/\D/g, "").slice(0, 5); F.zip = t.value; }
  else if (k === "maxPrice") { const n = t.value.replace(/\D/g, "").slice(0, 7); F.maxPrice = n; t.value = n ? money(n) : ""; }
  else F[k] = t.value;
  if (k === "make") { F.model = ""; save(); render(); $("#model").focus(); return; }
  if (t.tagName === "SELECT") { save(); render(); const el = document.getElementById(t.id); if (el) el.focus(); return; }
  if (err) { err = ""; const er = $(".err"); if (er) er.textContent = ""; }
  save();
});
$("#filters").addEventListener("submit", (e) => { e.preventDefault(); search(); });

render();
if (F.make && F.model && /^\d{5}$/.test(F.zip) && new URLSearchParams(location.search).has("go")) search();
