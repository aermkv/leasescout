import { MAKES, PHOTOS, FEATURES, COLORS, STATUS, STATUS_NOTE } from "./models.js";

// Researched trims and packages per model ("Make|Model" → { trims, packages, checked }); filled in as research lands.
let TRIMS = {};
fetch("/assets/data/trims.json").then((r) => (r.ok ? r.json() : {})).then((d) => { TRIMS = d || {}; if (STEPS[S.step] === "specs") render(); }).catch(() => {});
const STATUS_TAG = { check: " (confirm availability)", ending: " (last model year)", coming: " (new for 2027)" };
const statusOf = (c) => STATUS[c.make + "|" + c.model] || (["not_sold", "unsure"].includes((TRIMS[c.make + "|" + c.model] || {}).status) ? "check" : "");

const KEY = "leasescout-intake-v2";
const CONDITIONS = [["new", "New"], ["used", "Used or certified"], ["either", "Either"]];
const STEPS = ["type", "cars", "specs", "area", "send"];
const MAX_CARS = 5;
const DRIVES = ["No preference", "AWD preferred", "AWD only", "FWD / RWD fine"];
const TONES = [
  { id: "vary", label: "Mix it up", note: "Each dealer gets one of three styles (brief, friendly or businesslike) and keeps it for the whole conversation. We track which style gets the best quotes." },
  { id: "brief", label: "Brief", note: "Two or three lines, straight to the numbers." },
  { id: "friendly", label: "Friendly", note: "Warmer and a little conversational, still clear about what's needed." },
  { id: "business", label: "Businesslike", note: "Organized and direct, without reading like a form letter." }
];

const blank = () => ({
  type: "lease", condition: "new", credit: "", apr: "", incent: [], noAddons: true, tradeOwed: "", cars: [], months: "36", terms: ["36"], promo: true, termOther: "", miles: "10,000", down: "$0",
  pay: "Dealer financing", term: "60", cashDown: "$5,000", trade: "No", tradeCar: "", custom: {},
  zip: "", radius: "50 mi", timing: "Within a month",
  name: "", email: "", phone: "", updates: "Email", sender: "scout", tone: "vary", agreeSend: false, agreeAi: false, agreeData: false,
  step: 0, maxStep: 0, submitted: null
});
let S = load();
let pick = { make: "", model: "", other: "" };
let error = "";
let busy = false;

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && d.cars) { const s = Object.assign(blank(), d); s.custom = s.custom || {}; if (!Array.isArray(d.terms)) { s.terms = [s.months || "36"]; s.promo = s.promo !== false; s.termOther = s.termOther || ""; } if (/^\d+$/.test(s.radius)) s.radius += " mi"; s.condition = "new"; s.maxStep = Math.max(s.maxStep || 0, s.step || 0); return s; } } catch (e) {}
  return blank();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); flash("Saved on this device"); } catch (e) {}
}
let flashT;
function flash(t) { const el = $("#saved"); if (!el) return; el.textContent = t; clearTimeout(flashT); flashT = setTimeout(() => (el.textContent = ""), 1600); }
function $(s) { return document.querySelector(s); }
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const carName = (c) => [c.make, c.model === "Other" ? c.other : c.model].filter(Boolean).join(" ");
const firstName = () => (S.name.trim().split(/\s+/)[0] || "Sam");
const photo = (c) => PHOTOS[c.make + "|" + c.model];

// ---------- step views ----------
function head(n, title, text) {
  return `<div class="step-head"><div class="crumb">${n > 1 ? `<button type="button" class="back" data-act="back"><span aria-hidden="true">←</span> Back</button>` : ""}<span class="mono faint">${String(n).padStart(2, "0")} / 05</span></div><h1 id="step-title" tabindex="-1">${title}</h1>${text ? `<p>${text}</p>` : ""}</div>`;
}

function vType() {
  const buy = S.type === "buy";
  return head(1, "Leasing or buying?", "Nothing goes to a dealer until you confirm on the last step. About two minutes.") + `
  <div class="choices group" role="group" aria-label="Leasing or buying">
    <button type="button" class="choice" data-act="type" data-v="lease" aria-pressed="${!buy}"><span class="mono">${!buy ? "Selected" : "Lease"}</span><span><span class="t">Lease</span><br><span class="d">New cars. Fixed term and monthly payment. Hand it back or buy it out at the end.</span></span></button>
    <button type="button" class="choice" data-act="type" data-v="buy" aria-pressed="${buy}"><span class="mono">${buy ? "Selected" : "Buy"}</span><span><span class="t">Buy</span><br><span class="d">New cars, cash or financed. Dealers quote the out-the-door price.</span></span></button>
  </div>
  <p class="dim" style="font-size:14px">Shopping used or certified, or need one exact spec? <a class="link" href="/find/">Try the car finder →</a></p>`;
}

function vCars() {
  const makes = Object.keys(MAKES);
  const models = pick.make ? MAKES[pick.make].map((m) => m[0]) : [];
  const full = S.cars.length >= MAX_CARS;
  const cards = S.cars.map((c) => {
    const p = photo(c);
    return `<article class="carcard">
      <div class="ph">${c.img ? `<img src="${esc(c.img)}" alt="${esc(carName(c))}" loading="lazy" referrerpolicy="no-referrer">` : p ? `<img src="${p.src}" alt="${esc(carName(c))}" loading="lazy">` : `<div class="mono-ph" aria-hidden="true">${esc(c.model === "Other" ? c.other : c.model)}</div>`}<span class="tag">${esc(c.make)}</span><button type="button" class="remove" data-act="rm" data-id="${c.id}" aria-label="Remove ${esc(carName(c))}"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.6"/></svg></button></div>
      <div class="meta"><b>${esc((c.year ? c.year + " " : "") + (c.model === "Other" ? c.other : c.model))}</b>${c.vin ? `<span class="mono faint">VIN …${esc(c.vin.slice(-6))}</span>` : ""}</div>
      ${c.listing ? `<div class="mono faint" style="padding:0 12px 10px;font-size:11px;line-height:1.5">${esc([c.listing.price ? "$" + Number(c.listing.price).toLocaleString() : "", c.listing.dealer, c.listing.city].filter(Boolean).join(" · "))}</div>` : ""}
      ${statusOf(c) ? `<div class="mono" style="padding:0 12px 10px;font-size:10px;letter-spacing:.1em;color:var(--signal)">${esc(STATUS_TAG[statusOf(c)].replace(/[()]/g, "").trim())}</div>` : ""}
      ${p ? `<span class="credit">Photo: ${esc(p.credit)}, CC BY-SA 4.0, edited</span>` : ""}
    </article>`;
  }).join("");
  return head(2, "Which cars are you weighing?", S.type === "buy" ? "Up to five, any makes. Every dealer quotes an out-the-door price, so they line up side by side." : "Up to five, any makes. Every dealer quotes the same terms, so they line up side by side.") + `
  <div class="adder" ${full ? 'aria-disabled="true"' : ""}>
    <div class="field"><label for="make">Make</label>
      <select id="make" data-pick="make" ${full ? "disabled" : ""}><option value="">Choose a make</option>${makes.map((m) => `<option ${m === pick.make ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></div>
    <div class="field"><label for="model">Model</label>
      <select id="model" data-pick="model" ${pick.make && !full ? "" : "disabled"}><option value="">${pick.make ? "Choose a model" : "Pick a make first"}</option>${models.map((m) => `<option value="${esc(m)}" ${m === pick.model ? "selected" : ""}>${esc(m)}${STATUS_TAG[STATUS[pick.make + "|" + m]] || ""}</option>`).join("")}${pick.make ? `<option value="Other" ${pick.model === "Other" ? "selected" : ""}>Other — type it</option>` : ""}</select></div>
    ${pick.model === "Other" ? `<div class="field" style="grid-column:1/-1"><label for="other">Model name</label><input id="other" type="text" data-pick="other" value="${esc(pick.other)}" autocomplete="off" placeholder="e.g. Cayenne Coupe"></div>` : ""}
    <button type="button" class="btn" data-act="add" ${full ? "disabled" : ""}>Add car <span aria-hidden="true">+</span></button>
  </div>
  ${pick.make && pick.model && STATUS[pick.make + "|" + pick.model] ? `<p class="note" style="margin:-8px 0 20px">${esc(STATUS_NOTE[STATUS[pick.make + "|" + pick.model]])}</p>` : ""}
  <div class="mono" style="margin-bottom:12px">${S.cars.length} of ${MAX_CARS} added${full ? " · remove one to add another" : ""}</div>
  ${S.cars.length ? `<div class="garage">${cards}</div>` : `<div class="empty">No cars yet. Pick a make and model above.</div>`}`;
}

function normalizeDrive(c) {
  const d = drivesFor(c), o = driveOpts(c);
  if (!d) return;
  if (!o.length) { c.drive = d.join("/") + " (only option)"; c.feats = c.feats.filter((f) => f !== "AWD"); }
  else if (!o.includes(c.drive)) c.drive = o[0];
}
function vSpecs() {
  S.cars.forEach(normalizeDrive);
  return head(3, "Features & colors", "Tell us what matters on each car. We check which trims and packages include them before any dealer is asked.") +
    S.cars.map((c, i) => {
      const p = photo(c);
      const nf = c.feats.length, no = c.out.length;
      const status = [nf ? nf + " must-have" + (nf > 1 ? "s" : "") : "", no ? no + " color" + (no > 1 ? "s" : "") + " ruled out" : ""].filter(Boolean).join(" · ") || "Any spec, any color";
      return `<details class="spec" ${i === 0 ? "open" : ""}>
        <summary>${p ? `<img src="${p.src}" alt="">` : `<span class="thumb" aria-hidden="true"></span>`}<span class="nm"><span class="mono faint">${esc(c.make)}</span><b>${esc(c.model === "Other" ? c.other : c.model)}</b><span class="dim" style="font-size:13px">${esc(status)}</span></span></summary>
        <div class="body">
          <div class="row2">
            ${trimField(c)}
            ${driveField(c)}
          </div>
          ${usedOk() && !c.vin ? `<div class="row2">
            <div class="field"><label for="ymin-${c.id}">Model years</label><select id="ymin-${c.id}" data-car="${c.id}" data-k="yearMin">${YEARS.map((y) => `<option value="${y}" ${String(y) === String(c.yearMin || "") ? "selected" : ""}>${y === "" ? "Any year" : y + " or newer"}</option>`).join("")}</select></div>
            <div class="field"><label for="mm-${c.id}">Odometer</label><select id="mm-${c.id}" data-car="${c.id}" data-k="maxMiles">${ODO.map(([v, l]) => `<option value="${v}" ${String(v) === String(c.maxMiles || "") ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          </div>` : ""}
          ${pkgField(c)}
          <fieldset class="group" style="margin:0"><legend>Must-haves</legend><div class="chips">
            ${FEATURES.filter((f) => f !== "AWD" || driveOpts(c).length > 1).map((f) => `<button type="button" class="chip" data-act="feat" data-id="${c.id}" data-v="${esc(f)}" aria-pressed="${c.feats.includes(f)}">${c.feats.includes(f) ? "✓ " : ""}${esc(f)}</button>`).join("")}
          </div></fieldset>
          <fieldset class="group" style="margin:0"><legend>Colors · tap any you'd rule out</legend><div class="swatches">
            ${COLORS.map(([n, hex]) => `<button type="button" class="sw" data-act="out" data-id="${c.id}" data-v="${n}" aria-pressed="${c.out.includes(n)}" aria-label="${c.out.includes(n) ? "Ruled out: " : "OK: "}${n}"><span class="c" style="background:${hex}"></span>${n}</button>`).join("")}
          </div><span class="mono" style="margin-top:6px">${c.out.length ? "Any color except " + esc(c.out.join(", ")) : "Any color"}</span></fieldset>
        </div>
      </details>`;
    }).join("");
}

// Trim picker from researched data when we have it; free text otherwise.
function trimField(c) {
  const t = TRIMS[c.make + "|" + c.model];
  if (!t || !t.trims || !t.trims.length || c.vin) return `<div class="field"><label for="trim-${c.id}">Trim <small>optional</small></label><input id="trim-${c.id}" type="text" data-car="${c.id}" data-k="trim" value="${esc(c.trim)}" placeholder="e.g. Premium, Sport Touring" autocomplete="off"></div>`;
  const names = t.trims.map((x) => (typeof x === "string" ? x : x.name));
  const custom = c.trim && !names.includes(c.trim) && c.trim !== "__other";
  return `<div class="field"><label for="trim-${c.id}">Trim</label><select id="trim-${c.id}" data-car="${c.id}" data-k="trim">
    <option value="" ${!c.trim ? "selected" : ""}>Not sure, compare trims</option>
    ${t.trims.map((x) => { const n = typeof x === "string" ? x : x.name; const d = typeof x === "string" ? "" : [x.powertrain, x.msrp ? "from $" + Number(x.msrp).toLocaleString("en-US") : ""].filter(Boolean).join(" · "); return `<option value="${esc(n)}" ${c.trim === n ? "selected" : ""}>${esc(n)}${d ? " — " + esc(d) : ""}</option>`; }).join("")}
    <option value="__other" ${custom || c.trim === "__other" ? "selected" : ""}>Other, type it</option></select>
    ${custom || c.trim === "__other" ? `<input type="text" style="margin-top:8px" data-car="${c.id}" data-k="trimOther" value="${esc(custom ? c.trim : "")}" placeholder="Trim name" autocomplete="off">` : ""}</div>`;
}
// Drivetrains this car can actually have: from the chosen trim if known, else the whole model.
function drivesFor(c) {
  const t = TRIMS[c.make + "|" + c.model];
  if (!t) return null;
  const tr = (t.trims || []).find((x) => typeof x === "object" && x.name === c.trim);
  const d = (tr && tr.drive && tr.drive.length ? tr.drive : t.drives) || null;
  return d && d.length ? d : null;
}
const isAll = (d) => d.some((x) => x === "AWD" || x === "4WD");
function driveOpts(c) {
  const d = drivesFor(c);
  if (!d) return DRIVES;
  const all = d.filter((x) => x === "AWD" || x === "4WD"), two = d.filter((x) => x === "FWD" || x === "RWD");
  if (!all.length || !two.length) return [];          // only one kind offered: nothing to choose
  const a = all.includes("4WD") && !all.includes("AWD") ? "4WD" : "AWD";
  return ["No preference", a + " required", two.join(" / ") + " is fine"];
}
function driveField(c) {
  const d = drivesFor(c), opts = driveOpts(c);
  if (!opts.length) {
    const t = TRIMS[c.make + "|" + c.model], perTrim = c.trim && (t.trims || []).some((x) => x.name === c.trim) && !(t.drives || []).every((x) => d.includes(x)) === false ? false : !!(c.trim && (t.trims || []).some((x) => x.name === c.trim));
    const kind = isAll(d) ? (d.includes("4WD") && !d.includes("AWD") ? "4WD" : "AWD") : d.includes("RWD") && !d.includes("FWD") ? "Rear-wheel drive" : d.includes("FWD") && !d.includes("RWD") ? "Front-wheel drive" : d.join(" / ");
    const label = kind + (perTrim && t.drives.length > d.length ? " on this trim" : isAll(d) ? " on every version" : " only");
    return `<div class="field"><span class="lbl" style="padding:0">Drivetrain</span><div class="fixed">${esc(label)}</div></div>`;
  }
  const cur = opts.includes(c.drive) ? c.drive : opts[0];
  return `<div class="field"><label for="drive-${c.id}">Drivetrain</label><select id="drive-${c.id}" data-car="${c.id}" data-k="drive">${opts.map((o) => `<option ${o === cur ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
}

function pkgField(c) {
  const t = TRIMS[c.make + "|" + c.model];
  if (!t || !t.packages || !t.packages.length) return "";
  const have = c.pkgs || [];
  return `<fieldset class="group" style="margin:0"><legend>Packages you want</legend><div class="chips">
    ${t.packages.map((x) => { const n = typeof x === "string" ? x : x.name; return `<button type="button" class="chip" data-act="pkg" data-id="${c.id}" data-v="${esc(n)}" aria-pressed="${have.includes(n)}">${have.includes(n) ? "✓ " : ""}${esc(n)}</button>`; }).join("")}
  </div></fieldset>`;
}

const NOW = new Date().getFullYear() + 1;
const YEARS = ["", ...Array.from({ length: 12 }, (_, i) => NOW - i)];
const ODO = [["", "Any mileage"], ["15000", "Under 15,000 mi"], ["30000", "Under 30,000 mi"], ["50000", "Under 50,000 mi"], ["75000", "Under 75,000 mi"]];
const usedOk = () => false; // quotes are new cars only for now; used/certified lives in the finder

function seg(name, opts, val, suffix) {
  return `<div class="chips" role="radiogroup">${opts.map((o) => `<button type="button" class="chip mono" role="radio" data-act="set" data-k="${name}" data-v="${esc(o)}" aria-pressed="${o === val}" aria-checked="${o === val}">${esc(o)}${suffix || ""}</button>`).join("")}</div>`;
}
// Chips plus an "Other" chip that reveals a typed value.
const FMT = {
  months: { re: /^\d{1,2}$/, ph: "e.g. 30", unit: "months", clean: (v) => v.replace(/\D/g, "").slice(0, 2) },
  term: { re: /^\d{1,2}$/, ph: "e.g. 66", unit: "months", clean: (v) => v.replace(/\D/g, "").slice(0, 2) },
  miles: { ph: "e.g. 9,000", unit: "miles a year", clean: (v) => { const n = v.replace(/\D/g, "").slice(0, 6); return n ? Number(n).toLocaleString("en-US") : ""; } },
  down: { ph: "e.g. $3,500", unit: "due at signing", clean: money },
  cashDown: { ph: "e.g. $8,000", unit: "down", clean: money },
  tradeOwed: { ph: "e.g. $8,500", unit: "owed", clean: money }
};
function money(v) { const n = v.replace(/\D/g, "").slice(0, 7); return n ? "$" + Number(n).toLocaleString("en-US") : ""; }
function segx(k, opts, suffix) {
  const other = S.custom[k] || (S[k] && !opts.includes(S[k]));
  const f = FMT[k];
  return `<div class="chips" role="radiogroup">${opts.map((o) => `<button type="button" class="chip mono" role="radio" data-act="pick" data-k="${k}" data-v="${esc(o)}" aria-pressed="${!other && o === S[k]}" aria-checked="${!other && o === S[k]}">${esc(o)}${suffix || ""}</button>`).join("")}<button type="button" class="chip mono" role="radio" data-act="other" data-k="${k}" aria-pressed="${!!other}" aria-checked="${!!other}">Other</button></div>
  ${other ? `<div class="field other"><input type="text" inputmode="numeric" id="x-${k}" data-k="${k}" data-fmt="${k}" value="${esc(S[k])}" placeholder="${f.ph}" aria-label="${f.unit}" autocomplete="off"><span class="mono faint">${f.unit}</span></div>` : ""}`;
}
const TERMS = ["24", "30", "36", "39", "42", "48"];
const termList = () => [...new Set([...S.terms, ...(/^\d{2}$/.test(S.termOther) ? [S.termOther] : [])])].sort((a, b) => a - b);
const termsText = () => { const l = termList(); return (l.length ? l.join(" / ") + " mo" : "") + (S.promo ? (l.length ? " + " : "") + "dealer's promoted term" : ""); };
function vArea() {
  const buy = S.type === "buy";
  const terms = buy ? `
  <fieldset class="group"><legend>How will you pay?</legend>${seg("pay", ["Cash", "Dealer financing", "My own loan"], S.pay)}</fieldset>
  ${S.pay === "Dealer financing" ? `<fieldset class="group"><legend>Loan length (months)</legend>${segx("term", ["36", "48", "60", "72"])}</fieldset>` : ""}
  ${S.pay !== "Cash" ? `<div class="field group" style="max-width:320px"><label for="apr">${S.pay === "My own loan" ? "Your pre-approved rate" : "Pre-approved rate to beat"} <small>optional</small></label><div class="field other" style="margin:0"><input id="apr" type="text" inputmode="decimal" data-k="apr" value="${esc(S.apr)}" placeholder="e.g. 5.9" autocomplete="off"><span class="mono faint">% APR</span></div></div>` : ""}
  ${S.pay !== "Cash" ? `<fieldset class="group"><legend>Down payment</legend>${segx("cashDown", ["$0", "$2,500", "$5,000", "$10,000"])}</fieldset>` : ""}
  <fieldset class="group"><legend>Trading a car in?</legend>${seg("trade", ["No", "Yes"], S.trade)}
    ${S.trade === "Yes" ? `<div class="field"><label for="tradeCar">Year, make, model and miles <small>optional</small></label><input id="tradeCar" type="text" data-k="tradeCar" value="${esc(S.tradeCar)}" placeholder="e.g. 2019 Honda Accord, 62,000 mi" autocomplete="off"></div>
      <div class="field" style="max-width:320px"><label for="tradeOwed">Still owe on it? <small>optional</small></label><input id="tradeOwed" type="text" inputmode="numeric" data-k="tradeOwed" data-fmt="tradeOwed" value="${esc(S.tradeOwed)}" placeholder="e.g. $8,500" autocomplete="off"></div>
      <p class="dim" style="font-size:13px;margin:0">We ask dealers to price the trade separately, so it can't hide inside the car's price.</p>` : ""}</fieldset>` : `
  <fieldset class="group"><legend>Lease lengths · pick any you'd consider</legend><div class="chips">
    ${TERMS.map((m) => `<button type="button" class="chip mono" data-act="term" data-v="${m}" aria-pressed="${S.terms.includes(m)}">${S.terms.includes(m) ? "✓ " : ""}${m} mo</button>`).join("")}
    <button type="button" class="chip" data-act="promo" aria-pressed="${!!S.promo}">${S.promo ? "✓ " : ""}Dealer's promoted term</button>
  </div>
  <div class="field other" style="margin-top:10px"><input type="text" inputmode="numeric" id="x-termOther" data-k="termOther" value="${esc(S.termOther)}" placeholder="Another length, e.g. 27" aria-label="Another lease length in months" autocomplete="off"><span class="mono faint">months</span></div>
  ${S.promo ? `<p class="dim" style="font-size:13px;margin:8px 0 0">Brands put their best lease deals on one term, often 36 or 39 months. We'll also ask each dealer for that offer if it's different.</p>` : ""}</fieldset>
  <fieldset class="group"><legend>Miles per year</legend>${segx("miles", ["7,500", "10,000", "12,000", "15,000"])}</fieldset>
  <fieldset class="group"><legend>Cash due at signing</legend>${segx("down", ["$0", "$2,000", "$5,000"])}</fieldset>`;
  const extras = `
  ${S.type === "lease" || S.pay !== "Cash" ? `<fieldset class="group"><legend>Your credit, roughly</legend><p class="dim" style="font-size:13px;margin:-4px 0 4px">${S.type === "lease" ? "Lease rates (money factors) are tiered by credit." : "Dealers quote APR by credit tier."} No credit check; this just keeps quotes realistic.</p>${seg("credit", CREDIT, S.credit)}</fieldset>` : ""}
  <fieldset class="group"><legend>Incentives you may qualify for · optional</legend><div class="chips">
    ${INCENT.map((x) => `<button type="button" class="chip" data-act="incent" data-v="${esc(x)}" aria-pressed="${S.incent.includes(x)}">${S.incent.includes(x) ? "✓ " : ""}${esc(x)}</button>`).join("")}
  </div><p class="dim" style="font-size:13px;margin:8px 0 0">Brands offer extra cash for these, often $500 to $1,500. We ask dealers to apply them.</p></fieldset>
  <label class="check group"><input type="checkbox" data-k="noAddons" ${S.noAddons ? "checked" : ""}><span>No dealer add-ons or markups (market adjustments, nitrogen, paint or tire protection, VIN etching). Most hidden money is here.</span></label>`;
  return head(4, buy ? "Payment & area" : "Terms & area", buy ? "Dealers quote the out-the-door price: car, fees and tax, so the numbers compare like for like." : "Pick every lease length you would take. Each dealer quotes all of them on the same terms, so the numbers line up.") + terms + `
  <div class="field group" style="max-width:260px"><label for="zip">ZIP code</label><input id="zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5" data-k="zip" value="${esc(S.zip)}" placeholder="33141"></div>
  <fieldset class="group"><legend>How far would you go for the right deal?</legend><p class="dim" style="font-size:13px;margin:-4px 0 4px">Farther dealers often deliver or are worth a flight and a drive home.</p>${seg("radius", ["25 mi", "50 mi", "100 mi", "250 mi", "Anywhere"], S.radius)}</fieldset>
  <div class="field group" style="max-width:360px"><label for="timing">When do you need the car?</label><select id="timing" data-k="timing">${["As soon as possible", "Within a month", "In 1 to 3 months", "Just exploring"].map((t) => `<option ${t === S.timing ? "selected" : ""}>${t}</option>`).join("")}</select></div>` + extras;
}
const CREDIT = ["Excellent (740+)", "Good (680–739)", "Fair (620–679)", "Not sure"];
const INCENT = ["Military / veteran", "Recent college grad", "First responder", "I own this brand now", "I own another brand", "Costco / USAA / AAA member"];

function termsLine() {
  if (S.type !== "buy") return `${termsText() || "?"} · ${S.miles || "?"} mi/yr · ${S.down || "?"} at signing`;
  const pay = S.pay === "Dealer financing" ? `Financing ${S.term || "?"} mo, ${S.cashDown || "?"} down` : S.pay === "My own loan" ? `Own loan, ${S.cashDown || "?"} down` : "Cash";
  return ["New", pay, S.trade === "Yes" ? "trade-in" : ""].filter(Boolean).join(" · ");
}
function previewText() {
  const base = previewBase(), lines = base.split("\n");
  const ex = [];
  if (S.type === "buy" && S.pay !== "Cash" && /\d/.test(S.apr)) ex.push(S.pay === "My own loan" ? `I'm pre-approved at ${S.apr}% APR.` : `I'm pre-approved at ${S.apr}% APR, so please beat that if you can.`);
  if (S.incent.length) ex.push(`I may qualify for ${S.incent.map((x) => ({ "Military / veteran": "military", "Recent college grad": "recent-grad", "First responder": "first-responder", "I own this brand now": "loyalty", "I own another brand": "conquest", "Costco / USAA / AAA member": "member" }[x] || x)).join(", ").replace(/, ([^,]*)$/, " and $1")} incentives; please include any that apply.`);
  if (S.type === "buy" && S.trade === "Yes") ex.push(`Please price the trade separately${S.tradeOwed ? ` (about ${S.tradeOwed} owed)` : ""}.`);
  if (S.noAddons) ex.push("No add-ons or market adjustment, please.");
  if (ex.length && lines.length > 2) lines[1] += " " + ex.join(" ");
  return lines.join("\n");
}
function previewBase() {
  const c = S.cars[0];
  const car = c ? (c.year ? c.year + " " : "") + carName(c) + (c.trim && c.trim !== "__other" ? " " + c.trim : "") : "UX 300h Premium";
  const stock = c && c.vin ? ` (VIN ${c.vin})` : "";
  const n = firstName();
  const t = S.tone === "vary" ? "friendly" : S.tone;
  if (S.type === "buy") {
    const how = S.pay === "Cash" ? "paying cash" : S.pay === "My own loan" ? "with my own financing" : `financing over ${S.term} months with ${S.cashDown} down`;
    const tr = S.trade === "Yes" ? " I also have a trade-in" + (S.tradeCar ? ": " + S.tradeCar : "") + "." : "";
    // (the separate-trade ask and other extras are appended in previewText)
    if (t === "brief") return `Hi Andres,\nBest out-the-door price on the ${car}${stock}, ${how}? Itemized, please.${tr}\n${n}`;
    if (t === "business") return `Hi Andres,\nI'm comparing written out-the-door quotes on the ${car}${stock}, ${how}${S.zip ? ", ZIP " + S.zip : ""}. Please itemize the selling price, each fee and tax${S.pay === "Dealer financing" ? ", plus the APR" : ""}.${tr}\nThank you,\n${n}`;
    return `Hi Andres, hope your week's going well.\nI'm looking at the ${car}${stock} and getting a few written quotes before I decide. Could you send your best out-the-door price, ${how}? Itemized would be great.${tr}\nThanks,\n${n}`;
  }
  const l = termList(), andList = (a, w) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " " + w + " " + a[a.length - 1], mo = l.length ? andList(l, "and") + "-month" : "";
  const promoAsk = S.promo ? (l.length ? ", plus your best promoted term if it's different" : "") : "";
  const terms = mo ? `${mo}, ${S.miles}-mile` : `${S.miles}-mile`;
  const termWord = mo ? mo + " " : "";
  if (t === "brief") return `Hi Andres,\nBest ${l.length ? l.join("/") + " mo" : "promoted-term"} / ${S.miles.replace(",000", "k")} lease on the ${car}${stock}, ${S.down} due at signing${promoAsk}? Itemized in the email, please.\n${n}`;
  if (t === "business") return `Hi Andres,\nI'm comparing written lease quotes on the ${car}${stock}: ${l.length ? andList(l, "or") + " months" : "your best promoted term"}, ${S.miles} miles a year, ${S.down} due at signing${S.zip ? ", ZIP " + S.zip : ""}${promoAsk}. Please include the selling price, money factor and each fee.\nThank you,\n${n}`;
  return `Hi Andres, hope your week's going well.\nI'm looking at the ${car}${stock} and getting a few written quotes before I decide. Could you put together your best ${terms} lease with ${S.down} due at signing${promoAsk}? Itemized would be great.\nThanks,\n${n}`;
}

function vSend() {
  const tone = TONES.find((t) => t.id === S.tone) || TONES[0];
  const senderCards = [
    { id: "scout", tag: "Recommended", title: "Spec Scout sends it", body: "Sent in your name from our dedicated inbox, with your email copied on every thread. Nothing to connect." },
    { id: "gmail", tag: "Beta", title: "Send from my Gmail", body: "One click with Google. Send-only access: we can't read your inbox. Dealer replies come to us, with you copied." }
  ];
  return head(5, "Hand it off", "You hear from us once there are quotes worth comparing, not once per dealer.") + `
  <div class="row2 group">
    <div class="field"><label for="name">Your name</label><input id="name" type="text" autocomplete="name" data-k="name" value="${esc(S.name)}"></div>
    <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" inputmode="email" data-k="email" value="${esc(S.email)}"></div>
  </div>
  <div class="row2 group">
    <div class="field"><label for="phone">Mobile <small>optional, for updates by text</small></label><input id="phone" type="tel" autocomplete="tel" data-k="phone" value="${esc(S.phone)}"></div>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="font-family:var(--mono);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--dim);padding-bottom:8px">Send me updates by</legend>${seg("updates", ["Email", "Text"], S.updates)}</fieldset>
  </div>
  <fieldset class="group"><legend>Which address emails the dealers?</legend><div class="choices">
    ${senderCards.map((s) => `<button type="button" class="choice" style="min-height:130px" data-act="set" data-k="sender" data-v="${s.id}" aria-pressed="${S.sender === s.id}"><span class="mono">${s.tag}</span><span><span class="t" style="font-size:24px">${s.title}</span><br><span class="d">${s.body}</span></span></button>`).join("")}
  </div></fieldset>
  <fieldset class="group"><legend>How should the emails sound?</legend>
    <div class="chips">${TONES.map((t) => `<button type="button" class="chip" data-act="set" data-k="tone" data-v="${t.id}" aria-pressed="${S.tone === t.id}">${t.label}${t.id === "vary" ? " · recommended" : ""}</button>`).join("")}</div>
    <p class="dim" style="font-size:13px;max-width:60ch">${tone.note}</p>
  </fieldset>
  <div class="preview group" aria-label="Preview of a dealer email">
    <div class="mono faint" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px"><span>Preview · what a dealer sees</span><span>From: ${esc(S.name || "you")} · Cc: you</span></div>
    <p>${esc(previewText())}</p>
    <span class="sig">Sent with help from Spec Scout, my buying assistant. I'm copied on this thread.</span>
  </div>
  <div class="group" style="gap:14px">
    <label class="check"><input type="checkbox" data-k="agreeSend" ${S.agreeSend ? "checked" : ""}><span>You may request and negotiate written ${S.type === "buy" ? "price" : "lease"} quotes from dealers in my name.</span></label>
    <label class="check"><input type="checkbox" data-k="agreeAi" ${S.agreeAi ? "checked" : ""}><span>An AI assistant drafts the emails and a person reviews every quote. Nothing commits me to a deal, and my credit and income are never shared.</span></label>
    <label class="check"><input type="checkbox" data-k="agreeData" ${S.agreeData ? "checked" : ""}><span>Spec Scout is free during the beta. You may use my results with my name and contact details removed. <a href="/privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="/terms.html" target="_blank" rel="noopener">Terms</a></span></label>
  </div>`;
}

function vDone() {
  const r = S.submitted || {};
  const params = new URLSearchParams(location.search);
  const g = params.get("google");
  let gmail = "";
  if (S.sender === "gmail") {
    if (g === "connected" || r.gmailConnected) gmail = `<p class="note">✓ Gmail connected${r.gmailEmail ? " as " + esc(r.gmailEmail) : ""}. Dealer emails will go out from your address, and replies will come to us with you copied.</p>`;
    else gmail = `<div class="preview" style="gap:14px"><b>One more step: connect Gmail</b><p class="dim" style="white-space:normal">Google will ask to let Spec Scout <b>send email on your behalf</b>. We can't read your inbox. While we're in beta, Google shows an "unverified app" notice first: tap <b>Advanced</b>, then <b>Go to Spec Scout</b>.</p>
      ${g === "error" ? `<p class="err">That didn't go through. Try again, or switch to having Spec Scout send it.</p>` : ""}
      <a class="gbtn" href="${esc(r.connectUrl || "#")}"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</a>
      <button type="button" class="link" data-act="set" data-k="sender" data-v="scout">Have Spec Scout send it instead</button></div>`;
  }
  return `<div class="done"><div class="step-head"><div class="mono" style="color:var(--ok)">Request received${r.id ? " · " + esc(r.id.slice(0, 8)) : ""}</div><h1 id="step-title" tabindex="-1">You're in.</h1>
    <p>We'll look over your request and confirm by ${S.updates === "Text" ? "text" : "email"} before anything goes to a dealer.</p></div>
    ${gmail}
    <ol class="timeline">
      <li><span class="w">Today</span><span><b>We check the specs</b><br><span class="dim" style="font-size:14px">Which trims and packages match your must-haves, and which dealers in range carry them.</span></span></li>
      <li><span class="w">Days 1–3</span><span><b>Dealers quote, we push back</b><br><span class="dim" style="font-size:14px">Missing numbers get chased. Marked-up rates and add-on fees get challenged with real competing quotes.</span></span></li>
      <li><span class="w">About day 4</span><span><b>You compare</b><br><span class="dim" style="font-size:14px">One side-by-side comparison. You pick a dealer, or we keep negotiating.</span></span></li>
    </ol>
    ${r.view ? `<div class="note" style="display:grid;gap:12px"><span>Your request has its own page: every dealer we contact, every offer and how each one grades. The link is in your confirmation email too.</span><a class="btn" href="${esc(r.view)}" style="justify-self:start">Track your request <span aria-hidden="true">→</span></a></div>` : ""}
    <button type="button" class="link" data-act="restart">Start another request</button></div>`;
}

// ---------- summary ----------
function summaryRows() {
  return [
    ["Type", S.type === "buy" ? "Buy" : "Lease", 0],
    ["Cars", S.cars.length ? S.cars.map((c) => (c.year ? c.year + " " : "") + carName(c) + (c.trim && c.trim !== "__other" ? " " + c.trim : "")).join(", ") : "—", 1],
    ["Must-haves", S.cars.some((c) => c.feats.length) ? S.cars.filter((c) => c.feats.length).map((c) => (c.model === "Other" ? c.other : c.model) + ": " + c.feats.join(", ")).join("; ") : "—", 2],
    [S.type === "buy" ? "Payment" : "Terms", termsLine(), 3],
    ["Extras", [S.credit && "Credit: " + S.credit.replace(/ \(.*/, ""), S.type === "buy" && S.pay !== "Cash" && S.apr && "Pre-approved " + S.apr + "%", S.incent.length && S.incent.length + " incentive" + (S.incent.length > 1 ? "s" : ""), S.noAddons && "No add-ons"].filter(Boolean).join(" · ") || "—", 3],
    ["Area", S.zip ? `${S.zip} · ${S.radius === "Anywhere" ? "anywhere in the US" : "within " + S.radius}` : "—", 3],
    ["Sender", S.sender === "gmail" ? "Your Gmail (beta)" : "Spec Scout, you copied", 4],
    ["Voice", (TONES.find((t) => t.id === S.tone) || TONES[0]).label, 4]
  ];
}
const STEP_TITLES = () => ["Lease or buy", "Cars", "Features & colors", S.type === "buy" ? "Payment & area" : "Terms & area", "Send"];
function stepList() {
  const rows = summaryRows(), titles = STEP_TITLES(), done = !!S.submitted;
  return `<ol class="steps">${titles.map((t, i) => {
    const cur = !done && i === S.step, open = !done && !cur && i <= (S.maxStep || 0);
    const st = cur ? "cur" : open ? "open" : done || i < S.step ? "past" : "later";
    const items = rows.filter((r) => r[2] === i);
    const body = items.map(([k, v]) => `<div>${items.length > 1 ? `<dt>${k}</dt>` : ""}<dd>${esc(v)}</dd></div>`).join("");
    return `<li class="${st}"${open ? ` data-act="goto" data-v="${i}"` : ""}${cur ? ` aria-current="step"` : ""}>
      <${open ? `button type="button" data-act="goto" data-v="${i}"` : "div"} class="sh"><span class="n">${String(i + 1).padStart(2, "0")}</span><span class="t">${t}</span>${open ? `<span class="go">Edit</span>` : cur ? `<span class="go">Now</span>` : ""}</${open ? "button" : "div"}>
      ${i <= Math.max(S.maxStep || 0, S.step) || done ? `<dl>${body}</dl>` : ""}</li>`;
  }).join("")}</ol>`;
}
function vSummary() { return `<h2>Your request</h2>${stepList()}`; }
function vMini() {
  if (S.submitted || (S.step === 0 && !S.maxStep)) return "";
  return `<details class="mini"><summary><span class="mono">Step ${S.step + 1} of 5 · ${STEP_TITLES()[S.step]}</span><span class="dim">${esc(S.cars.length ? S.cars.length + " car" + (S.cars.length > 1 ? "s" : "") + " · " : "")}${esc(termsLine())}</span></summary>${stepList()}</details>`;
}

// ---------- validation ----------
function check(step) {
  if (step === "cars" && !S.cars.length) return "Add at least one car.";
  if (step === "area") {
    const n = (v) => parseInt(String(v).replace(/\D/g, ""), 10);
    if (S.type === "buy") {
      if (S.pay === "Dealer financing" && !(n(S.term) >= 12 && n(S.term) <= 96)) return "Loan length should be between 12 and 96 months.";
      if (S.pay !== "Cash" && !S.cashDown) return "Add a down payment, even if it's $0.";
    } else {
      if (S.termOther && !(n(S.termOther) >= 12 && n(S.termOther) <= 60)) return "Lease length should be between 12 and 60 months.";
      if (!termList().length && !S.promo) return "Pick at least one lease length, or the dealer's promoted term.";
      if (!(n(S.miles) >= 5000 && n(S.miles) <= 30000)) return "Miles per year should be between 5,000 and 30,000.";
      if (!S.down) return "Add the cash due at signing, even if it's $0.";
    }
    if (!/^\d{5}$/.test(S.zip)) return "Enter a five-digit ZIP code.";
  }
  if (step === "send") {
    if (!S.name.trim()) return "Add your name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(S.email.trim())) return "Enter a valid email address.";
    if (S.updates === "Text" && S.phone.replace(/\D/g, "").length < 10) return "Add a mobile number for text updates, or choose email.";
    if (!S.agreeSend || !S.agreeAi || !S.agreeData) return "Tick all three boxes to send your request.";
  }
  return "";
}

// ---------- render ----------
function render(focus) {
  const miniOpen = !!(document.querySelector(".mini") || {}).open;
  const done = !!S.submitted;
  const stepName = done ? "done" : STEPS[S.step];
  $("#progress").innerHTML = STEPS.map((_, i) => `<i class="${done || i <= S.step ? "on" : ""}"></i>`).join("");
  const views = { type: vType, cars: vCars, specs: vSpecs, area: vArea, send: vSend, done: vDone };
  $("#app").innerHTML = vMini() + views[stepName]() + `<p class="err" role="alert">${esc(error)}</p>`;
  $("#summary").innerHTML = vSummary();
  if (miniOpen && !focus) { const m = document.querySelector(".mini"); if (m) m.open = true; }
  const last = S.step === STEPS.length - 1;
  $("#navbar").style.display = done ? "none" : "";
  $("#navbar").innerHTML = `${S.step > 0 ? `<button type="button" class="link" data-act="back">← Back</button>` : `<a class="link" href="/">← Home</a>`}
    <button type="button" class="btn" data-act="next" ${busy ? "disabled" : ""}>${busy ? "Sending…" : last ? "Send request" : ["Choose cars", "Features & colors", S.type === "buy" ? "Payment & area" : "Terms & area", "Last step"][S.step]} <span aria-hidden="true">→</span></button>`;
  if (focus) { const t = $("#step-title"); if (t) { t.focus({ preventScroll: true }); window.scrollTo(0, 0); } }
}

// ---------- step transitions ----------
// Old step slides and fades out one way, the new one slides in from the other side.
let moving = false;
function swap(dir, apply) {
  const el = $("#app");
  if (!dir || !el.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { apply(); return; }
  const d = Math.min(window.innerWidth * 0.35, 420) * (dir > 0 ? 1 : -1);
  moving = true;
  el.animate([{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: `translateX(${-d}px)` }],
    { duration: 220, easing: "cubic-bezier(.55,0,1,.45)", fill: "forwards" }).finished.then(() => {
    apply();
    el.getAnimations().forEach((a) => a.cancel());
    return el.animate([{ opacity: 0, transform: `translateX(${d}px)` }, { opacity: 1, transform: "translateX(0)" }],
      { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" }).finished;
  }).catch(() => {}).finally(() => { moving = false; });
}

// ---------- actions ----------
function go(delta) {
  if (moving) return;
  if (delta > 0) { const m = check(STEPS[S.step]); if (m) { error = m; render(); return; } }
  error = "";
  if (delta > 0 && S.step === STEPS.length - 1) return submit();
  const from = S.step;
  S.step = Math.max(0, Math.min(STEPS.length - 1, S.step + delta));
  S.maxStep = Math.max(S.maxStep || 0, S.step);
  save(); swap(S.step - from, () => render(true));
}

async function submit() {
  busy = true; render();
  const payload = Object.assign({}, S, { step: undefined, submitted: undefined, source: location.href, ua: navigator.userAgent });
  try {
    const r = await fetch("/api/request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.id) throw new Error(j.error || "The server didn't accept the request.");
    S.submitted = { id: j.id, token: j.token || "", connectUrl: j.connectUrl || "", view: j.view || "", at: new Date().toISOString() };
    busy = false; error = ""; save(); render(true);
  } catch (e) {
    busy = false; error = "Couldn't send just now (" + e.message + "). Your answers are saved on this device; try again in a minute."; render();
  }
}

const app = document.body;
app.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id, v = b.dataset.v;
  const car = id && S.cars.find((c) => c.id === id);
  if (a === "next") return go(1);
  if (a === "back") return go(-1);
  if (a === "type") { S.type = v; return go(1); }
  else if (a === "goto") {
    if (moving) return;
    const i = +v, from = S.step;
    if (i > S.step) { for (let k = S.step; k < i; k++) { const m = check(STEPS[k]); if (m) { S.step = k; error = m; save(); swap(k - from, () => render(true)); return; } } }
    error = ""; S.step = i; save(); swap(i - from, () => render(true)); return;
  }
  else if (a === "pick") { S[b.dataset.k] = v; S.custom[b.dataset.k] = false; error = ""; }
  else if (a === "other") { if (!S.custom[b.dataset.k]) { S.custom[b.dataset.k] = true; S[b.dataset.k] = ""; } save(); render(); const x = $("#x-" + b.dataset.k); if (x) x.focus(); return; }
  else if (a === "set") {
    S[b.dataset.k] = v;
    if (b.dataset.k === "sender" && S.submitted && S.submitted.token) {
      fetch("/api/sender", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: S.submitted.id, token: S.submitted.token, sender: v }) }).catch(() => {});
    }
  }
  else if (a === "add") {
    if (!pick.make || !pick.model || (pick.model === "Other" && !pick.other.trim())) { error = "Pick a make and a model first."; render(); return; }
    if (S.cars.some((c) => c.make === pick.make && c.model === pick.model && (c.model !== "Other" || c.other === pick.other))) { error = "That car is already on your list."; render(); return; }
    S.cars.push({ id: uid(), make: pick.make, model: pick.model, other: pick.other.trim(), trim: "", drive: "No preference", feats: [], out: [] });
    pick = { make: pick.make, model: "", other: "" }; error = "";
  }
  else if (a === "rm") { S.cars = S.cars.filter((c) => c.id !== id); }
  else if (a === "term") { S.terms = S.terms.includes(v) ? S.terms.filter((x) => x !== v) : S.terms.concat(v); S.months = termList()[0] || S.months; error = ""; }
  else if (a === "incent") { S.incent = S.incent.includes(v) ? S.incent.filter((x) => x !== v) : S.incent.concat(v); }
  else if (a === "promo") { S.promo = !S.promo; error = ""; }
  else if (a === "pkg" && car) { car.pkgs = (car.pkgs || []).includes(v) ? car.pkgs.filter((x) => x !== v) : (car.pkgs || []).concat(v); }
  else if (a === "feat" && car) { car.feats = car.feats.includes(v) ? car.feats.filter((x) => x !== v) : car.feats.concat(v); }
  else if (a === "out" && car) { car.out = car.out.includes(v) ? car.out.filter((x) => x !== v) : car.out.concat(v); }
  else if (a === "restart") { S = blank(); history.replaceState(null, "", location.pathname); }
  else return;
  const openIdx = [...document.querySelectorAll("details.spec")].map((d) => d.open);
  save(); render();
  document.querySelectorAll("details.spec").forEach((d, i) => { if (openIdx[i] !== undefined) d.open = openIdx[i]; });
  if (a === "add") { const m = $("#model"); if (m) m.focus(); }
});
app.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.pick) {
    pick[t.dataset.pick] = t.value; error = "";
    if (t.dataset.pick === "make") { pick.model = ""; pick.other = ""; render(); const m = $("#model"); if (m) m.focus(); }
    else if (t.dataset.pick === "model") { render(); const o = $("#other") || $("#model"); if (o) o.focus(); }
    return;
  }
  if (t.dataset.car) {
    const c = S.cars.find((x) => x.id === t.dataset.car);
    if (c) {
      if (t.dataset.k === "trimOther") c.trim = t.value.trim() ? t.value : "__other";
      else c[t.dataset.k] = t.value;
      if (t.tagName === "SELECT" && t.dataset.k === "trim") {
        const o = driveOpts(c); if (o.length && !o.includes(c.drive)) c.drive = o[0];
        if (!o.length) { c.drive = drivesFor(c) ? drivesFor(c).join("/") + " (only option)" : c.drive; c.feats = c.feats.filter((f) => f !== "AWD"); }
        save(); render(); const el = document.getElementById(t.id); if (el) el.focus(); return; }
    }
    save(); $("#summary").innerHTML = vSummary(); return;
  }
  if (t.dataset.k) {
    if (error) { error = ""; const er = document.querySelector(".err"); if (er) er.textContent = ""; }
    if (t.type === "checkbox") S[t.dataset.k] = t.checked;
    else if (t.dataset.k === "zip") { t.value = t.value.replace(/\D/g, "").slice(0, 5); S.zip = t.value; }
    else if (t.dataset.k === "apr") { t.value = t.value.replace(/[^\d.]/g, "").slice(0, 5); S.apr = t.value; }
    else if (t.dataset.k === "termOther") { t.value = t.value.replace(/\D/g, "").slice(0, 2); S.termOther = t.value; S.months = termList()[0] || S.months; }
    else if (t.dataset.fmt) { const v = FMT[t.dataset.fmt].clean(t.value); if (v !== t.value) { t.value = v; t.setSelectionRange(v.length, v.length); } S[t.dataset.k] = v; }
    else S[t.dataset.k] = t.value;
    save(); $("#summary").innerHTML = vSummary();
    const mini = document.querySelector(".mini summary .dim"); if (mini) mini.textContent = (S.cars.length ? S.cars.length + " car" + (S.cars.length > 1 ? "s" : "") + " · " : "") + termsLine();
    if (t.dataset.k === "name") { const p = document.querySelector(".preview p"); if (p) p.textContent = previewText(); }
    if (t.dataset.k === "zip" && t.value.length === 5) { const sel = t.selectionStart; render(); const z = $("#zip"); if (z) { z.focus(); z.setSelectionRange(sel, sel); } }
  }
});
app.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("input[type=text],input[type=email],input[type=tel]") && !e.target.closest(".mini")) { e.preventDefault(); if (e.target.id === "other") $("[data-act=add]").click(); else go(1); } });

// A car picked in the finder (/find/) arrives here with its VIN.
try {
  const h = JSON.parse(localStorage.getItem("leasescout-handoff") || "null");
  if (h && h.make && !S.submitted) {
    localStorage.removeItem("leasescout-handoff");
    if (!S.cars.some((c) => c.vin && c.vin === h.vin)) {
      if (S.cars.length >= MAX_CARS) S.cars.pop();
      S.cars.push({ id: uid(), make: h.make, model: h.model, other: "", trim: h.trim || "", year: h.year || "", vin: h.vin || "", img: h.img || "",
        listing: { price: h.price || "", dealer: h.dealer || "", city: h.city || "", url: h.url || "", dist: h.dist || "" }, drive: "No preference", feats: h.feats || [], out: h.out || [] });
    }
    S.condition = "new";
    S.step = 1; S.maxStep = Math.max(S.maxStep || 0, 1); save();
  }
} catch (e) {}

// Returning from Google: ?google=connected|error keeps the done screen.
if (new URLSearchParams(location.search).get("google") && S.submitted) { S.sender = "gmail"; }
render();
