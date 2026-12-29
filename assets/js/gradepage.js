// /grade — the standalone deal grader. Uploads are read on the server; the grade updates in the browser as numbers change.
import { pickOption } from "./options.js";
import { gradeOffer, compsHtml, optionsHtml, replyText, money } from "./grade.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const KEY = "specscout-grade-v1";
const blank = { type: "lease", first_in_das: "yes", tax_in_monthly: "no", used: "no", term: "36", miles: "10000" };
let S = (() => { try { return { ...blank, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...blank }; } })();
let comps = null, sales = null, mkt = null, salesCar = "", compsKey = "", compsTimer = 0; // recent offers on the same model, from /api/comps
let reading = false, err = "", ai = null, paste = false; // ai: { from, notes, keys }

// [key, label, hint, wide]
const LEASE = [
  ["car", "Car", "Year, make, model, trim", true, "text"], ["dealer", "Dealer", "Optional", false, "text"],
  ["msrp", "MSRP", "From the window sticker"], ["selling", "Selling price", "Cap cost before money down"],
  ["monthly", "Monthly payment"], ["das", "Due at signing", "Total, $0 if none"], ["term", "Term (months)"], ["miles", "Miles per year"],
  ["payments", "Payments after signing", "Only if stated, e.g. 35 of 36"],
  ["mf", "Money factor or APR", "e.g. 0.00210 or 5.0"], ["residual_pct", "Residual %", "e.g. 58"], ["acq_fee", "Acquisition fee", "Bank fee, often $595–$1,095"],
  ["doc_fee", "Doc fee"], ["addons", "Dealer add-ons $", "Coatings, etching, protection plans"], ["addon_names", "Which add-ons?", "Optional", false, "text"],
  ["rebates", "Rebates / incentives"], ["base_mf", "Lender's base money factor", "Optional, if you know it (Leasehackr, Edmunds)"]
];
const BUY = [
  ["car", "Car", "Year, make, model, trim", true, "text"], ["dealer", "Dealer", "Optional", false, "text"],
  ["msrp", "MSRP", "From the window sticker"], ["selling", "Selling price", "The car's price before fees and tax"], ["rebates", "Rebates / incentives"],
  ["otd", "Out-the-door price", "Everything: fees, taxes, add-ons"], ["doc_fee", "Doc fee"], ["addons", "Dealer add-ons $"], ["addon_names", "Which add-ons?", "Optional", false, "text"],
  ["tax_rate", "Sales tax %", "Optional, sharpens the fee check"], ["apr", "Dealer APR %", "Leave blank if paying cash"], ["term", "Loan term (months)"],
  ["odometer", "Miles on the car", "Used cars"], ["down", "Down payment"], ["trade_value", "Trade-in value"], ["trade_payoff", "Still owed on your trade", "Optional"], ["preapproved_apr", "Your pre-approved APR %", "Optional"], ["monthly", "Quoted monthly", "Optional"]
];
const MAIN = { lease: ["car", "msrp", "selling", "monthly", "das", "term", "miles", "mf"], buy: ["car", "msrp", "selling", "otd", "tax_rate", "apr", "term"] };
let more = false, example = false, copied = "";
const EXAMPLE = { type: "lease", car: "2027 BMW X5 xDrive40i", dealer: "", msrp: "71900", selling: "69400", monthly: "949", das: "2500", first_in_das: "yes", tax_in_monthly: "no", term: "36", miles: "10000", mf: "0.0026", residual_pct: "57", acq_fee: "1295", doc_fee: "999", addons: "895", addon_names: "Ceramic coating" };
function fieldsHtml(list, type) {
  const main = list.filter(([k]) => MAIN[type].includes(k)), rest = list.filter(([k]) => !MAIN[type].includes(k)), filled = rest.filter(([k]) => S[k]), empty = rest.filter(([k]) => !S[k]);
  return `<div class="fgrid group">${main.map(field).join("")}</div>
    ${filled.length ? `<div class="fgrid group">${filled.map(field).join("")}</div>` : ""}
    ${!empty.length ? "" : `<button type="button" class="link" id="more" aria-expanded="${more}">${more ? "− Hide the extra details" : `+ Add ${filled.length ? "more" : "fees, add-ons and other"} details`}</button>`}
    ${more && empty.length ? `<div class="fgrid group">${empty.map(field).join("")}</div>` : ""}`;
}
const field = ([k, label, hint, wide, type]) => `<div class="field${wide ? " wide" : ""}"><label for="f-${k}">${label}${hint ? ` <small>${hint}</small>` : ""}</label>
  <input id="f-${k}" type="text" ${type === "text" ? "" : 'inputmode="decimal"'} data-k="${k}" value="${esc(S[k] || "")}" autocomplete="off"></div>`;
const chips = (k, opts) => `<div class="chips">${opts.map(([v, l]) => `<button type="button" class="chip mono" data-k="${k}" data-v="${v}" aria-pressed="${S[k] === v}">${l}</button>`).join("")}</div>`;

function offer() { const o = { ...S }; delete o.car; delete o.dealer; delete o.name; delete o.email; delete o.details; delete o.zip; return o; }

const market = () => comps || sales || mkt ? { ...(comps || { list: [], discounts: [] }), sales, ...(mkt ? { market: mkt } : {}) } : null;
const NAMES = { msrp: "MSRP", selling: "Selling price", das: "Due at signing", mf: "Money factor", residual_pct: "Residual %", otd: "Out-the-door price", apr: "APR" };
// What's missing is a short to-do list, not a wall: each one jumps to its field.
const missingHtml = (g) => !(g.missing || []).length ? "" : `<div class="miss"><p>This is graded on what's there. Add any of these for a sharper answer:</p><div>${g.missing.map((k) => `<button type="button" class="chip mono" data-go="${k}">+ ${NAMES[k]}</button>`).join("")}</div></div>`;
const replyHtml = (g) => { const t = example ? "" : replyText(offer(), g, S.car); return t ? `<details class="reply"><summary>A reply you can send the dealer</summary><textarea readonly rows="${Math.min(16, t.split("\n").length + 3)}" aria-label="Reply to the dealer">${esc(t)}</textarea><button type="button" class="btn ghost small" data-act="copyreply">Copy the reply</button></details>` : ""; };
function resultHtml() {
  const g = gradeOffer(offer(), market());
  if (!g.grade) return `<div class="result"><div class="mono faint">Your grade</div><p class="dim">${esc(g.findings[0] ? g.findings[0][1] : "")} Upload the offer or fill in the numbers, and the grade appears here.</p>
    <p class="dim" style="font-size:14px">No offer yet? <button type="button" class="link say" data-act="example">See an example</button></p></div>`;
  const icon = { good: "✓", warn: "!", bad: "✕", info: "·" };
  const m = g.metrics, lease = g.kind === "lease";
  const tiles = lease ? [["Effective / mo", money(m.effective)], ["% of MSRP / mo", m.onePct != null ? m.onePct + "%" : "—"], ["Off MSRP", m.discount != null ? m.discount + "%" : "—"], ["Rate", m.apr != null ? "≈" + m.apr + "% APR" : "—"]]
    : [["Out the door", money(m.otd)], ["Off MSRP", m.discount != null ? m.discount + "%" : "—"], ["Taxes and fees", money(m.overPrice)], ["Interest", m.interest != null ? money(m.interest) : "—"]].map((t) => t[0] === "Off MSRP" && S.used === "yes" ? (m.vsSimilar != null ? ["Vs. similar cars", (m.vsSimilar > 0 ? "+" : "") + m.vsSimilar + "%"] : ["Price", S.selling ? money(Number(String(S.selling).replace(/[^0-9.]/g, ""))) : "—"]) : t);
  return `<div class="result" aria-live="polite"><div class="top"><span class="gbadge big g${g.grade}">${g.grade}</span><div><b>${esc(g.verdict)}</b><span>${g.score}/100${g.incomplete ? " · can go up with the missing numbers" : ""}</span></div></div>
    <dl class="metrics">${tiles.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
    ${missingHtml(g)}
    <ul class="findings">${g.findings.map(([lv, t]) => `<li class="${lv}"><i aria-hidden="true">${icon[lv]}</i><span>${esc(t)}</span></li>`).join("")}</ul>
    ${optionsHtml(g)}
    ${compsHtml(g)}
    ${g.asks.length ? `<div class="asks"><div class="mono">Push back on</div><ul>${g.asks.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
    ${replyHtml(g)}
    <div class="row"><button type="button" class="btn ghost small" data-act="share">${copied || "Share this grade"}</button><a class="link" href="/start">Get competing quotes <i class="arr" aria-hidden="true"></i></a></div>
    <p class="faint" style="font-size:12px">Rules of thumb and arithmetic on the numbers you entered, not financial advice. Rates and incentives vary by region and credit.</p></div>`;
}

function floatHtml() {
  const g = gradeOffer(offer(), market());
  return g.grade ? `<a class="gfloat" href="#result"><span class="gbadge g${g.grade}">${g.grade}</span><span>${esc(g.verdict)}</span><span class="mono">See why ↓</span></a>` : "";
}
const pasteHtml = () => `<div class="field"><label for="paste">Paste the dealer's email or text</label><textarea id="paste" rows="5" style="min-height:120px;padding:12px" ${reading ? "disabled" : ""}></textarea></div>
      <div class="row"><button type="button" class="btn" id="readtext" ${reading ? "disabled" : ""}>Read it <i class="arr" aria-hidden="true"></i></button><button type="button" class="link" id="pastetoggle">Cancel</button></div>`;
function uploadHtml() {
  const pick = `<input type="file" id="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" hidden>`, bad = err ? `<p class="err" role="alert">${esc(err)}</p>` : "";
  // Once an offer has been read, the form and the grade are what matters: the upload shrinks to one line.
  if (ai) return `<section class="up read">${pick}
    <div class="readbar" role="status">${reading ? `<span><span class="spin" aria-hidden="true"></span> Reading your offer…</span>` : `<span>Filled in from your upload. Check the numbers below.</span><button type="button" class="link say" id="drop">Upload another</button><button type="button" class="link say" id="pastetoggle">Paste one</button>`}</div>
    ${paste ? pasteHtml() : ""}${bad}</section>`;
  return `<section class="up group">
    <button type="button" class="drop big" id="drop">${reading ? `<b><span class="spin" aria-hidden="true"></span> Reading your offer…</b><span>Usually 5–15 seconds.</span>`
      : `<b>Upload the offer</b><span>A photo or screenshot of the worksheet, buyer's order or text, or a PDF. We read the numbers for you.</span>`}</button>${pick}
    ${paste ? pasteHtml() : `<p class="dim" style="font-size:14px">Got it as an email or text instead? <button type="button" class="link say" id="pastetoggle">Paste it</button> · Or type the numbers below.</p>`}
    <p class="faint" style="font-size:12px">Uploads are read by Claude, Anthropic's AI, and aren't kept. If a VIN is showing, we use it once to look up that car's online price. We keep the numbers, never names, so later offers on the same model can be compared with them. Cover anything personal you'd rather not send.</p>
    ${bad}</section>`;
}
// Under the form, after an upload: confirm the numbers, and the reader's notes for anyone who wants them.
const afterHtml = () => !ai ? "" : `${ai.id ? `<div class="group">${ai.ok ? `<p class="dim" style="font-size:14px" role="status">Thanks, saved. Anything you change from here is just for you.</p>` : `<button type="button" class="btn ghost" style="justify-self:start" data-act="allok">I've checked these numbers</button>`}</div>` : ""}
    ${ai.notes.length ? `<details class="rnotes group"><summary>Notes from reading your offer (${ai.notes.length})</summary><ul>${ai.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></details>` : ""}`;
function render() {
  const lease = S.type !== "buy";
  $("#app").innerHTML = `
  <section class="hero${ai ? " brief" : ""}">${ai ? "" : `<div class="mono faint">Free deal grader · lease or buy · new or used</div>`}
    <h1 class="h1">${ai ? "Your offer, graded." : "Grade your car offer."}</h1>
    ${ai ? "" : `<p class="lede">Upload the dealer's offer, or type in the numbers. You get a grade, what each loan or lease option really costs, any hidden markup, and a reply to send back.</p>`}</section>
  ${example ? `<p class="demo mono">Example offer with made-up numbers. <button type="button" class="link say" id="clear">Clear it and enter mine</button></p>` : ""}
  <div class="gr${ai ? " after-read" : ""}"><div>
    ${uploadHtml()}
    ${ai ? "" : `<h2 class="h2" style="font-size:28px;margin:8px 0 14px">The numbers</h2>`}
    <div class="group">${chips("type", [["lease", "Lease"], ["buy", "Buy"]])}</div>
    ${lease ? "" : `<div class="group">${chips("used", [["no", "New"], ["yes", "Used or certified"]])}</div>`}
    ${fieldsHtml(lease ? LEASE : BUY, lease ? "lease" : "buy")}
    ${lease ? `<div class="row2 group"><fieldset class="group" style="margin:0"><legend>Does due at signing include the first payment?</legend>${ai && ai.downOnly ? `<p class="hint">Your offer only lists cash down, so this one is worth asking the dealer.</p>` : ""}${chips("first_in_das", [["yes", "Yes"], ["no", "No"]])}</fieldset>
      <fieldset class="group" style="margin:0"><legend>Does the monthly include sales tax?</legend>${chips("tax_in_monthly", [["no", "No / not sure"], ["yes", "Yes"]])}${S.tax_in_monthly === "yes" ? field(["tax_rate", "Tax rate %", "e.g. 7"]) : ""}</fieldset></div>` : ""}
    ${afterHtml()}
    <div class="row group"><button type="button" class="link" id="clear">Clear everything</button></div>
  </div><div id="result">${resultHtml()}</div></div>
  <aside class="note-us" style="margin-top:40px"><div class="mono">Want a better offer?</div><p>Send us the cars you're weighing. We get itemized quotes from dealers near you, or anywhere in the US, grade each one and push back on the markups. Free during the beta.</p><a class="btn" href="/start" style="justify-self:start">Get competing quotes <i class="arr" aria-hidden="true"></i></a></aside>
  <div id="float">${floatHtml()}</div>`;
}
// Look up recent offers on the same car once there's a car name, and again when the car, price or term changes.
function loadComps(wait = 500) {
  const q = new URLSearchParams(); for (const k of ["car", "type", "msrp", "term", "monthly", "selling", ...(S.type === "buy" ? ["used", "odometer"] : [])]) if (S[k]) q.set(k, S[k]);
  const key = q.toString(); if (key === compsKey) return;
  clearTimeout(compsTimer);
  compsTimer = setTimeout(async () => {
    compsKey = key;
    let c = null, m = null;
    if (String(S.car || "").trim().length > 4) try { const j = await (await fetch("/api/comps?" + key)).json(); c = j.comps || null; m = j.market || null; } catch { /* grade without them */ }
    if (compsKey !== key) return;
    comps = c; mkt = m && mkt && mkt.listed && !m.listed ? { ...m, listed: mkt.listed } : m; paint(); loadSales();
  }, wait);
}
async function loadSales() {
  const car = String(S.car || "").trim(); if (car === salesCar) return;
  salesCar = car; sales = null;
  if (car.length < 5) return;
  try { const j = await (await fetch("/api/comps?sales=1&car=" + encodeURIComponent(car))).json(); if (salesCar === car) { sales = j.sales || null; if (sales) paint(); } } catch { if (salesCar === car) salesCar = ""; }
}
const paint = () => { $("#result").innerHTML = resultHtml(); $("#float").innerHTML = floatHtml(); };
function shareText() {
  const g = gradeOffer(offer(), market()), m = g.metrics, lease = g.kind === "lease";
  return `${S.car || "My car offer"}: graded ${g.grade} (${g.score}/100). ${lease ? `Real cost ${money(m.effective)}/mo with everything counted${m.onePct ? `, ${m.onePct}% of MSRP` : ""}.` : m.otd ? `${money(m.otd)} out the door${m.discount != null ? `, ${m.discount}% off MSRP` : ""}.` : ""} Graded free at https://specscout.io/grade`;
}
async function share() {
  const text = shareText();
  if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ text }); } catch { /* closed */ } return; }
  try { await navigator.clipboard.writeText(text); copied = "Copied"; } catch { copied = "Couldn't copy"; }
  paint(); setTimeout(() => { copied = ""; paint(); }, 2000);
}
const ev = (s) => window.specscoutEvent?.(s);
// Tells us which numbers the AI got wrong, so reading accuracy can be measured. Numbers only, never the car, dealer or names.
let fixTimer = 0;
function fixed(k) {
  if (!ai || !ai.id || ai.ok) return;
  if (k === "car") ai.car = true;   // only that it changed, not what to
  else if (["dealer", "addon_names", "base_mf", "preapproved_apr"].includes(k)) return;
  else if (S[k] === ai.was[k]) delete ai.fixes[k]; else ai.fixes[k] = S[k];
  clearTimeout(fixTimer); fixTimer = setTimeout(sendFixes, 1500);
}
function sendFixes() {
  if (!ai || !ai.id) return;
  fetch("/api/event", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ read: ai.id, token: ai.token, fixes: ai.fixes, ok: ai.ok, car: !!ai.car }) }).catch(() => {});
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

async function shrink(f) {
  if (!(f.type === "image/heic" || f.type === "image/heif" || (/^image\/(jpeg|png|webp)$/.test(f.type) && f.size >= 1.5e6))) return f;
  try {
    const bmp = await createImageBitmap(f); const s = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
    return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return f; }
}
const b64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(f); });

async function read(payload, from) {
  reading = true; err = ""; render();
  try {
    const r = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, ua: navigator.userAgent, src: window.specscoutSource ? specscoutSource() : "", test: !!window.specscoutTest?.() }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Couldn't read that one. Try a clearer photo, or type the numbers in.");
    const o = j.offer || {}, keys = [];
    S = { ...blank, name: S.name, email: S.email, type: o.type === "buy" ? "buy" : "lease" };
    for (const [k, v] of Object.entries(o)) {
      if (k === "type") continue;
      if (k === "options" || k === "picked") { S[k] = v; continue; }
      if (k === "first_in_das" || k === "tax_in_monthly" || k === "used") { S[k] = v ? "yes" : "no"; continue; }
      S[k] = String(v); if (!["adj_cap", "mf_derived", "discount", "discount_pct", "amount_financed", "list_price", "tax_amt", "other_fees"].includes(k)) keys.push(k);
    }
    if (o.apr != null && o.mf == null && S.type === "lease") { S.mf = String(o.apr); keys.push("mf"); }
    if (j.car) { S.car = j.car; keys.push("car"); }
    if (j.dealer) { S.dealer = j.dealer; keys.push("dealer"); }
    comps = j.comps || null; mkt = (comps && comps.market) || null;
    example = false; ai = { from, notes: j.notes || [], keys, id: j.id, token: j.token, was: { ...S }, fixes: {}, ok: false, downOnly: (j.notes || []).some((n) => /cash down but no total/.test(n)) }; ev("grade:read"); ev("grade:result"); paste = false; save();
  } catch (x) { err = x.message; }
  reading = false; render(); if (!err) loadSales();
  if (ai && !err) window.scrollTo({ top: 0, behavior: "smooth" });
}
async function readFile(f0) {
  if (!f0) return;
  const f = await shrink(f0);
  if (f.size > 3.2e6) { err = "That file is over 3 MB. Try a screenshot or a smaller photo."; return render(); }
  read({ file: { name: f.name, type: f.type || "application/octet-stream", data: await b64(f) } }, f0.name || "your upload");
}

document.addEventListener("input", (e) => {
  const k = e.target.dataset.k; if (!k) return;
  S[k] = e.target.value;
  if (k === "mf" || k === "monthly") delete S.mf_derived;
  if (k === "tax_rate") delete S.tax_amt;
  if (k === "car") { mkt = null; }
  if (["selling", "msrp"].includes(k)) { delete S.discount; delete S.discount_pct; delete S.list_price; }
  if (["otd", "down", "trade_value", "trade_payoff"].includes(k)) delete S.amount_financed;
  if (["selling", "msrp", "rebates", "addons", "acq_fee", "doc_fee", "das"].includes(k)) delete S.adj_cap; // the dealer's net cap no longer applies
  save(); fixed(k); if (!example && gradeOffer(offer(), null).grade) ev("grade:result");
  if (!["car", "dealer"].includes(k)) paint();
  loadComps();
});
document.addEventListener("change", (e) => { if (e.target.id === "file") readFile(e.target.files[0]); });
document.addEventListener("dragover", (e) => { if (e.target.closest("#drop")) { e.preventDefault(); e.target.closest("#drop").classList.add("over"); } });
document.addEventListener("dragleave", (e) => { e.target.closest?.("#drop")?.classList.remove("over"); });
document.addEventListener("drop", (e) => { if (e.target.closest("#drop")) { e.preventDefault(); if (!reading) readFile(e.dataTransfer.files[0]); } });
document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.go) { const k = b.dataset.go; if (!$("#f-" + k)) { more = true; render(); } const f = $("#f-" + k); if (f) { f.scrollIntoView({ block: "center", behavior: "smooth" }); f.focus({ preventScroll: true }); } return; }
  if (b.dataset.act === "copyreply") { navigator.clipboard.writeText(b.previousElementSibling.value).then(() => { b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy the reply"; }, 2000); }, () => { b.previousElementSibling.select(); }); return; }
  if (b.dataset.k === "type" && b.dataset.v !== S.type && Array.isArray(S.options)) {   // the form switches to the matching payment from the same sheet
    const p = pickOption(S.options, b.dataset.v === "buy" ? "loan" : "lease"); for (const k of ["monthly", "term", "apr", "mf", "down", "das", "miles", "residual_pct"]) delete S[k];
    if (p) { for (const k of ["monthly", "term", "miles", "residual_pct"]) if (p[k] != null) S[k] = String(p[k]); if (p.kind === "loan") { if (p.apr != null) S.apr = String(p.apr); S.down = String(p.down || 0); } else { S.das = String(p.down || 0); S.first_in_das = "no"; if (p.mf != null) S.mf = String(p.mf); } }
  }
  if (b.dataset.k && b.dataset.v) { S[b.dataset.k] = b.dataset.v; save(); if (b.dataset.k !== "type") fixed(b.dataset.k); render(); loadComps(0); return; }
  if (b.id === "more") { more = !more; render(); return; }
  if (b.dataset.act === "share") { ev("grade:share"); share(); return; }
  if (b.dataset.act === "allok") { ai.ok = true; clearTimeout(fixTimer); sendFixes(); render(); return; }
  if (b.dataset.act === "example") { S = { ...blank, ...EXAMPLE }; example = true; ai = null; ev("grade:example"); save(); render(); loadComps(0); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  if (b.id === "drop" && !reading) $("#file").click();
  if (b.id === "pastetoggle") { paste = !paste; err = ""; render(); if (paste) $("#paste").focus(); }
  if (b.id === "readtext") { const t = $("#paste").value; if (t.trim().length < 20) { err = "Paste a bit more of the offer."; return render(); } read({ text: t }, "the pasted text"); }
  if (b.id === "clear") { S = { ...blank }; example = false; more = false; comps = null; mkt = null; sales = null; salesCar = ""; compsKey = ""; clearTimeout(compsTimer); ai = null; err = ""; save(); render(); }
});
render();
loadComps(0);
