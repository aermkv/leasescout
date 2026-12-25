// Car finder (beta): the buyer describes the exact car; we search nationwide listings,
// check each match (listing data, photos, window stickers where they exist) and email the shortlist.
import { MAKES, FEATURES, COLORS } from "./models.js";

const KEY = "leasescout-find-v2";
const NOW = new Date().getFullYear() + 1;
const YEARS = Array.from({ length: 16 }, (_, i) => NOW - i);
const ODO = [["", "Any mileage"], ["15000", "Under 15,000"], ["30000", "Under 30,000"], ["50000", "Under 50,000"], ["75000", "Under 75,000"], ["100000", "Under 100,000"]];
const HISTORY = ["Clean title", "No accidents", "One owner", "Service records"];
const RADII = [["100", "100 mi"], ["250", "250 mi"], ["500", "500 mi"], ["Anywhere", "Anywhere"]];
const blank = () => ({ condition: "either", make: "", model: "", trim: "", yearMin: "", yearMax: "", maxPrice: "", maxMiles: "", zip: "", radius: "Anywhere",
  feats: [], out: [], details: "", name: "", email: "", wantsQuote: true, cpo: false, history: ["Clean title", "No accidents"], sent: null });

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => (n ? "$" + Number(n).toLocaleString("en-US") : "");

let F = load(), busy = false, err = "";

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d) return Object.assign(blank(), d); } catch (e) {}
  const f = blank();
  try { // borrow contact details and the first car from the quote form, if any
    const i = JSON.parse(localStorage.getItem("leasescout-intake-v2") || "null");
    if (i) { f.zip = i.zip || ""; f.name = i.name || ""; f.email = i.email || ""; const c = (i.cars || [])[0]; if (c && c.model !== "Other") { f.make = c.make; f.model = c.model; f.feats = c.feats || []; f.out = c.out || []; } }
  } catch (e) {}
  return f;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) {} }

function seg(k, opts) {
  return `<div class="chips" role="radiogroup">${opts.map(([v, l]) => `<button type="button" class="chip" role="radio" data-set="${k}" data-v="${v}" aria-pressed="${F[k] === v}" aria-checked="${F[k] === v}">${l}</button>`).join("")}</div>`;
}
const yearSel = (k, label, any) => `<div class="field"><label for="${k}">${label}</label><select id="${k}" data-k="${k}"><option value="">${any}</option>${YEARS.map((y) => `<option ${String(y) === String(F[k]) ? "selected" : ""}>${y}</option>`).join("")}</select></div>`;

function vForm() {
  const models = F.make ? MAKES[F.make].map((m) => m[0]) : [];
  const used = F.condition !== "new";
  return `
  <div class="f-head">
    <span class="mono beta">Car finder · Beta · Free</span>
    <h1 class="display">Find the <br>exact car.</h1>
    <p class="dim">Describe it down to the options. We search dealer listings nationwide, check each match against its photos and window sticker, then get the out-the-door price in writing from each dealer.</p>
    <p class="eg"><span class="mono faint">For example</span>2020–22 BMW X7, 6-cylinder, Driving Assistance Professional, 2nd-row bench, any color but white.</p>
  </div>
  <div class="f-body">
    <div class="f-col">
      <fieldset class="group"><legend>New or used</legend>${seg("condition", [["new", "New"], ["used", "Used or certified"], ["either", "Either"]])}</fieldset>
      <div class="row2 group">
        <div class="field"><label for="make">Make</label><select id="make" data-k="make"><option value="">Choose a make</option>${Object.keys(MAKES).map((m) => `<option ${m === F.make ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></div>
        <div class="field"><label for="model">Model</label><select id="model" data-k="model" ${F.make ? "" : "disabled"}><option value="">${F.make ? "Choose a model" : "Pick a make first"}</option>${models.map((m) => `<option ${m === F.model ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></div>
      </div>
      <div class="row2 group">
        <div class="field"><label for="trim">Trim or engine <small>optional</small></label><input id="trim" type="text" data-k="trim" value="${esc(F.trim)}" placeholder="e.g. xDrive40i" autocomplete="off"></div>
        <div class="field"><label for="maxPrice">Max price <small>optional</small></label><input id="maxPrice" type="text" inputmode="numeric" data-k="maxPrice" value="${esc(F.maxPrice ? money(F.maxPrice) : "")}" placeholder="e.g. $45,000" autocomplete="off"></div>
      </div>
      ${used ? `<div class="row3 group">${yearSel("yearMin", "Years from", "Any")}${yearSel("yearMax", "To", "Any")}
        <div class="field"><label for="maxMiles">Odometer</label><select id="maxMiles" data-k="maxMiles">${ODO.map(([v, l]) => `<option value="${v}" ${v === String(F.maxMiles) ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
      <fieldset class="group"><legend>If it's used</legend><div class="chips">
        <button type="button" class="chip" data-act="cpo" aria-pressed="${F.cpo}">${F.cpo ? "✓ " : ""}Certified only</button>
        ${HISTORY.map((h) => `<button type="button" class="chip" data-tog="history" data-v="${h}" aria-pressed="${F.history.includes(h)}">${F.history.includes(h) ? "✓ " : ""}${h}</button>`).join("")}
      </div></fieldset>` : ""}
      <fieldset class="group"><legend>Colors · tap any you'd rule out</legend><div class="swatches">
      ${COLORS.map(([n, hex]) => `<button type="button" class="sw" data-tog="out" data-v="${n}" aria-pressed="${F.out.includes(n)}" aria-label="${F.out.includes(n) ? "Ruled out: " : "OK: "}${n}"><span class="c" style="background:${hex}"></span>${n}</button>`).join("")}
    </div></fieldset>
    </div>
    <div class="f-col">
      <fieldset class="group"><legend>Must-haves</legend><div class="chips">
      ${FEATURES.map((f) => `<button type="button" class="chip" data-tog="feats" data-v="${esc(f)}" aria-pressed="${F.feats.includes(f)}">${F.feats.includes(f) ? "✓ " : ""}${esc(f)}</button>`).join("")}
    </div></fieldset>
      <div class="field group"><label for="details">Anything else specific?</label>
        <textarea id="details" data-k="details" rows="2" maxlength="1000" placeholder="Package names, seat layout, wheels, interior color…">${esc(F.details)}</textarea></div>
      <div class="where group">
        <div class="field"><label for="zip">Your ZIP</label><input id="zip" type="text" inputmode="numeric" maxlength="5" autocomplete="postal-code" data-k="zip" value="${esc(F.zip)}" placeholder="33141"></div>
        <fieldset><legend class="lbl">How far would you go?</legend>${seg("radius", RADII)}</fieldset>
      </div>
      <div class="row2 group">
        <div class="field"><label for="fname">First name</label><input id="fname" type="text" autocomplete="given-name" data-k="name" value="${esc(F.name)}"></div>
        <div class="field"><label for="femail">Email for matches</label><input id="femail" type="email" autocomplete="email" data-k="email" value="${esc(F.email)}"></div>
      </div>
      <input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="hp">
      <label class="check group"><input type="checkbox" data-k="wantsQuote" ${F.wantsQuote ? "checked" : ""}><span>Get each dealer's out-the-door price in writing, itemized.</span></label>
      <p class="err" role="alert">${esc(err)}</p>
      <button type="submit" class="btn" ${busy ? "disabled" : ""}>${busy ? "Sending…" : "Find my car"} <i class="arr" aria-hidden="true"></i></button>
      <p class="faint small-note">We only email you about this search. <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
    </div>
  </div>`;
}

function vSide() {
  if (F.sent) return `<div class="sent">
    <span class="mono" style="color:var(--signal)">Request received</span>
    <h2 class="h2">We're on it, ${esc(F.sent.name)}.</h2>
    <p class="dim">Your ${esc(F.sent.car)} list gets its own page, with photos, specs and what we could confirm on each car. The link is also in your email at <b>${esc(F.sent.email)}</b>.</p>
    <ol class="how"><li><b>Search</b><span class="dim">Dealer listings nationwide, ${esc(F.sent.radius === "Anywhere" ? "anywhere in the US" : "within " + F.sent.radius + " miles")}.</span></li>
    <li><b>Verify</b><span class="dim">Factory options from listing data and window stickers; seats, wheels and colors checked in the photos.</span></li>
    <li><b>Shortlist</b><span class="dim">Confirmed matches first, then near misses, each with price, miles and distance.</span></li></ol>
    ${F.sent.view ? `<a class="btn" href="${esc(F.sent.view)}">See your page <i class="arr" aria-hidden="true"></i></a>` : ""}
    <button type="button" class="btn ghost" data-act="again">Search for another car</button></div>`;
  return "";
}

function render() {
  $("#filters").innerHTML = F.sent ? "" : vForm();
  $("#filters").hidden = !!F.sent;
  $("#results").innerHTML = vSide(); $("#results").hidden = !F.sent;
}

function check() {
  if (!F.make || !F.model) return "Pick a make and model.";
  if (!/^\d{5}$/.test(F.zip)) return "Enter a five-digit ZIP code.";
  if (!F.name.trim()) return "Add your first name.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F.email.trim())) return "Enter an email we can send matches to.";
  return "";
}

async function submit() {
  err = check(); if (err) { render(); const e = $(".err"); if (e) e.scrollIntoView({ block: "center" }); return; }
  busy = true; render();
  try {
    const r = await fetch("/api/spec", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...F, sent: undefined, website: (document.querySelector(".hp") || {}).value || "", source: window.specscoutSource ? specscoutSource() : "", test: !!window.specscoutTest?.() }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "That didn't go through.");
    F.sent = { name: F.name.trim(), email: F.email.trim(), car: `${F.make} ${F.model}`, radius: F.radius, id: j.id, view: j.view || "" }; window.specscoutEvent?.("find:sent");
    save(); if (j.view) { location.href = j.view; return; } window.scrollTo({ top: 0 });
  } catch (e) { err = e.message + " Try again in a minute."; }
  busy = false; render();
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button,a"); if (!t) return;
  if (t.dataset.set) { F[t.dataset.set] = t.dataset.v; save(); render(); }
  else if (t.dataset.tog) { const k = t.dataset.tog, v = t.dataset.v; F[k] = F[k].includes(v) ? F[k].filter((x) => x !== v) : F[k].concat(v); save(); render(); }
  else if (t.dataset.act === "cpo") { F.cpo = !F.cpo; save(); render(); }
  else if (t.dataset.act === "again") { F.sent = null; F.trim = ""; F.details = ""; F.feats = []; save(); render(); }
});
document.addEventListener("input", (e) => {
  const t = e.target, k = t.dataset.k; if (!k) return;
  if (k === "zip") { t.value = t.value.replace(/\D/g, "").slice(0, 5); F.zip = t.value; }
  else if (k === "maxPrice") { const n = t.value.replace(/\D/g, "").slice(0, 7); F.maxPrice = n; t.value = n ? money(n) : ""; }
  else if (t.type === "checkbox") F[k] = t.checked;
  else F[k] = t.value;
  if (k === "make") { F.model = ""; save(); render(); $("#model").focus(); return; }
  if (t.tagName === "SELECT") { save(); render(); const el = document.getElementById(t.id); if (el) el.focus(); return; }
  if (err) { err = ""; const er = $(".err"); if (er) er.textContent = ""; }
  save();
});
document.addEventListener("submit", (e) => { e.preventDefault(); submit(); });

render();
