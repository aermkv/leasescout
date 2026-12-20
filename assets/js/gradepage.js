// /grade — the standalone deal grader. Grades instantly in the browser; "Get a human review" saves it for the operator.
import { gradeOffer, money } from "./grade.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KEY = "specscout-grade-v1";
const blank = { type: "lease", first_in_das: "yes", tax_in_monthly: "no", term: "36", miles: "10000" };
let S = (() => { try { return { ...blank, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...blank }; } })();
let file = null, sent = null, busy = false, err = "";

// [key, label, hint, wide]
const LEASE = [
  ["car", "Car", "Year, make, model, trim", true, "text"], ["dealer", "Dealer", "Optional", false, "text"],
  ["msrp", "MSRP", "From the window sticker"], ["selling", "Selling price", "Cap cost before money down"],
  ["monthly", "Monthly payment"], ["das", "Due at signing", "Total, $0 if none"], ["term", "Term (months)"], ["miles", "Miles per year"],
  ["mf", "Money factor or APR", "e.g. 0.00210 or 5.0"], ["residual_pct", "Residual %", "e.g. 58"], ["acq_fee", "Acquisition fee", "Bank fee, often $595–$1,095"],
  ["doc_fee", "Doc fee"], ["addons", "Dealer add-ons $", "Coatings, etching, protection plans"], ["addon_names", "Which add-ons?", "Optional", false, "text"],
  ["rebates", "Rebates / incentives"], ["base_mf", "Lender's base money factor", "Optional, if you know it (Leasehackr, Edmunds)"]
];
const BUY = [
  ["car", "Car", "Year, make, model, trim", true, "text"], ["dealer", "Dealer", "Optional", false, "text"],
  ["msrp", "MSRP", "From the window sticker"], ["selling", "Selling price", "The car's price before fees and tax"], ["rebates", "Rebates / incentives"],
  ["otd", "Out-the-door price", "Everything: fees, taxes, add-ons"], ["doc_fee", "Doc fee"], ["addons", "Dealer add-ons $"], ["addon_names", "Which add-ons?", "Optional", false, "text"],
  ["tax_rate", "Sales tax %", "Optional, sharpens the fee check"], ["apr", "Dealer APR %", "Leave blank if paying cash"], ["term", "Loan term (months)"],
  ["down", "Down payment"], ["trade_value", "Trade-in value"], ["preapproved_apr", "Your pre-approved APR %", "Optional"], ["monthly", "Quoted monthly", "Optional"]
];
const field = ([k, label, hint, wide, type]) => `<div class="field${wide ? " wide" : ""}"><label for="f-${k}">${label}${hint ? ` <small>${hint}</small>` : ""}</label>
  <input id="f-${k}" type="text" ${type === "text" ? "" : 'inputmode="decimal"'} data-k="${k}" value="${esc(S[k] || "")}" autocomplete="off"></div>`;
const chips = (k, opts) => `<div class="chips">${opts.map(([v, l]) => `<button type="button" class="chip mono" data-k="${k}" data-v="${v}" aria-pressed="${S[k] === v}">${l}</button>`).join("")}</div>`;

function offer() { const o = { ...S }; delete o.car; delete o.dealer; delete o.name; delete o.email; delete o.details; delete o.zip; return o; }

function resultHtml() {
  const g = gradeOffer(offer());
  if (!g.grade) return `<div class="result"><div class="mono faint">Your grade</div><p class="dim">${esc(g.findings[0] ? g.findings[0][1] : "")} Fill in the numbers and the grade appears here as you type.</p></div>`;
  const icon = { good: "✓", warn: "!", bad: "✕", info: "·" };
  const m = g.metrics, lease = g.kind === "lease";
  const tiles = lease ? [["Effective / mo", money(m.effective)], ["% of MSRP / mo", m.onePct != null ? m.onePct + "%" : "—"], ["Off MSRP", m.discount != null ? m.discount + "%" : "—"], ["Rate", m.apr != null ? "≈" + m.apr + "% APR" : "—"]]
    : [["Out the door", money(m.otd)], ["Off MSRP", m.discount != null ? m.discount + "%" : "—"], ["Over the price", money(m.overPrice)], ["Est. monthly", m.payment ? money(m.payment) : "—"]];
  return `<div class="result" aria-live="polite"><div class="top"><span class="gbadge big g${g.grade}">${g.grade}</span><div><b>${esc(g.verdict)}</b><span>${g.score}/100${g.incomplete ? " · capped until the missing numbers are in" : ""}</span></div></div>
    <dl class="metrics">${tiles.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    <ul class="findings">${g.findings.map(([lv, t]) => `<li class="${lv}"><i aria-hidden="true">${icon[lv]}</i><span>${esc(t)}</span></li>`).join("")}</ul>
    ${g.asks.length ? `<div class="asks"><div class="mono">Push back on</div><ul>${g.asks.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
    <p class="faint" style="font-size:12px">Rules of thumb and arithmetic on the numbers you entered, not financial advice. Rates and incentives vary by region and credit.</p></div>`;
}

function floatHtml() {
  const g = gradeOffer(offer());
  return g.grade ? `<a class="gfloat" href="#result"><span class="gbadge g${g.grade}">${g.grade}</span><span>${esc(g.verdict)}</span><span class="mono">See why ↓</span></a>` : "";
}
function render() {
  const lease = S.type !== "buy";
  $("#app").innerHTML = `
  <section class="hero"><div class="mono faint">Free deal grader · lease or buy · new or used</div>
    <h1 class="h1">Grade your car offer.</h1>
    <p class="lede">Type in the numbers from a dealer's quote. You get a grade as you type, the real monthly cost, any hidden markup, and what to push back on.</p></section>
  <div class="gr"><div>
    <div class="group">${chips("type", [["lease", "Lease"], ["buy", "Buy"]])}</div>
    <div class="fgrid group">${(lease ? LEASE : BUY).map(field).join("")}</div>
    ${lease ? `<div class="row2 group"><fieldset class="group" style="margin:0"><legend>Does due at signing include the first payment?</legend>${chips("first_in_das", [["yes", "Yes"], ["no", "No"]])}</fieldset>
      <fieldset class="group" style="margin:0"><legend>Does the monthly include sales tax?</legend>${chips("tax_in_monthly", [["no", "No / not sure"], ["yes", "Yes"]])}${S.tax_in_monthly === "yes" ? field(["tax_rate", "Tax rate %", "e.g. 7"]) : ""}</fieldset></div>` : ""}
    <section class="group" style="margin-top:20px;border-top:1px solid var(--line);padding-top:28px">
      <h2 class="h2" style="font-size:32px">Get a human review</h2>
      <p class="dim" style="font-size:14px;max-width:58ch">Send the offer sheet or paste the dealer's email. A person checks it against the fine print and emails you a reviewed grade, usually within a day. Free.</p>
      ${sent ? `<p class="note" style="color:var(--ok)">✓ Got it. We'll email ${esc(S.email)} with a reviewed grade. Want competing quotes too? <a href="/start">Start a request →</a></p>` : `
      <button type="button" class="drop" id="drop"><b>${file ? "✓ " + esc(file.name) : "Add a photo or PDF of the offer"}</b><span>${file ? Math.round(file.size / 1024) + " KB · tap to replace" : "Worksheet, buyer's order or screenshot. Up to 3 MB."}</span></button>
      <input type="file" id="file" accept="image/*,application/pdf" hidden>
      <div class="field"><label for="f-details">Or paste the offer <small>optional</small></label><textarea id="f-details" data-k="details" rows="4" style="min-height:96px;padding:12px">${esc(S.details || "")}</textarea></div>
      <div class="row2"><div class="field"><label for="f-name">Name</label><input id="f-name" type="text" autocomplete="name" data-k="name" value="${esc(S.name || "")}"></div>
        <div class="field"><label for="f-email">Email</label><input id="f-email" type="email" inputmode="email" autocomplete="email" data-k="email" value="${esc(S.email || "")}"></div></div>
      <input type="text" id="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
      <label class="check"><input type="checkbox" id="agree" ${S.agree ? "checked" : ""}><span>Spec Scout may review this offer and email me about it. <a href="/privacy.html" target="_blank" rel="noopener">Privacy</a></span></label>
      <p class="err" role="alert">${esc(err)}</p>
      <div><button type="button" class="btn" id="send" ${busy ? "disabled" : ""}>${busy ? "Sending…" : "Send for review"} <span aria-hidden="true">→</span></button></div>`}
    </section>
  </div><div id="result">${resultHtml()}</div></div><div id="float">${floatHtml()}</div>`;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

async function shrink(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 1.5e6) return f;
  try {
    const bmp = await createImageBitmap(f); const s = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
    return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return f; }
}
const b64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(f); });

document.addEventListener("input", (e) => {
  const k = e.target.dataset.k; if (!k) return;
  S[k] = e.target.value; save();
  if (!["name", "email", "details", "car", "dealer"].includes(k)) { $("#result").innerHTML = resultHtml(); $("#float").innerHTML = floatHtml(); }
});
document.addEventListener("change", async (e) => {
  if (e.target.id === "agree") { S.agree = e.target.checked; save(); }
  if (e.target.id === "file" && e.target.files[0]) {
    err = ""; file = await shrink(e.target.files[0]);
    if (file.size > 3.2e6) { err = "That file is over 3 MB. Try a screenshot or a smaller photo."; file = null; }
    render();
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.k && b.dataset.v) { S[b.dataset.k] = b.dataset.v; save(); render(); return; }
  if (b.id === "drop") { $("#file").click(); return; }
  if (b.id === "send") {
    err = "";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(S.email || "").trim())) err = "Enter a valid email address.";
    else if (!S.agree) err = "Tick the box so we can review your offer.";
    if (err) return render();
    busy = true; render();
    try {
      const body = { name: S.name, email: S.email, car: S.car, dealer: S.dealer, details: S.details, offer: offer(), agree: true, website: $("#website").value, source: location.href, ua: navigator.userAgent };
      if (file) body.file = { name: file.name, type: file.type, data: await b64(file) };
      const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "The server didn't accept it.");
      sent = j; file = null;
    } catch (x) { err = "Couldn't send (" + x.message + "). Try again in a minute."; }
    busy = false; render();
  }
});
render();
