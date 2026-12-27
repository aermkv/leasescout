// The user's request page: /r/<id>.<token> (or /r/demo for an example).
import { renderFinder, finderDemo } from "./shortlist.js";
import { gradeOffer, compsHtml, rankValue, money, pct } from "./grade.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const day = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const STEPS = [
  ["Received", "We have your request."],
  ["Dealers chosen", "Dealers in your area with the car you want."],
  ["Dealers contacted", "Every dealer gets the same itemized ask."],
  ["Comparing & negotiating", "Quotes graded, and we push back on the numbers."],
  ["Best offers ready", "Pick one, or we keep pushing."]
];
const STAGE_TO_STEP = [0, 1, 2, 3, 3, 4, 4]; // new reviewing outreach comparing negotiating delivered closed
const OFFER_STAGE = { contacted: "Contacted", replied: "Replied", quoted: "Quoted", negotiating: "Negotiating", final: "Final offer", passed: "Passed" };

function demo() {
  const o = (x) => ({ ...x, grade: gradeOffer(x.offer) });
  const offers = [
    o({ id: "a", dealer: "Bayshore BMW", dealer_city: "Miami, FL", car: "2027 BMW X5 xDrive40i", stage: "negotiating", updated_at: "2026-12-19T15:00:00Z",
      note: "We've sent them Coral Way Audi's numbers and asked them to beat $812/mo effective.",
      offer: { type: "lease", msrp: 72450, selling: 66900, term: 36, miles: 10000, monthly: 879, das: 879, mf: 0.00215, residual_pct: 57, acq_fee: 995, doc_fee: 999, addons: 0, tax_in_monthly: "yes" } }),
    o({ id: "b", dealer: "Coral Way Audi", dealer_city: "Coral Gables, FL", car: "2027 Audi Q7 45 TFSI Premium Plus", stage: "quoted", updated_at: "2026-12-19T13:00:00Z",
      offer: { type: "lease", msrp: 68200, selling: 63100, term: 36, miles: 10000, monthly: 812, das: 812, mf: 0.0018, residual_pct: 55, acq_fee: 1095, doc_fee: 899, addons: 0, tax_in_monthly: "yes" } }),
    o({ id: "c", dealer: "North Dade BMW", dealer_city: "Aventura, FL", car: "2027 BMW X5 xDrive40i", stage: "quoted", updated_at: "2026-12-18T21:00:00Z",
      note: "Added a $895 ceramic coating and a marked-up rate. We've asked them to remove both.",
      offer: { type: "lease", msrp: 71900, selling: 69400, term: 36, miles: 10000, monthly: 949, das: 2500, mf: 0.0026, residual_pct: 57, acq_fee: 1295, doc_fee: 999, addons: 895, tax_in_monthly: "yes", addon_names: "Ceramic coating" } }),
    { id: "d", dealer: "Gulf Coast Audi", dealer_city: "Fort Lauderdale, FL", car: "2027 Audi Q7 45 TFSI Premium Plus", stage: "replied", note: "Asked us to come in. We've asked for numbers by email instead.", updated_at: "2026-12-18T18:00:00Z" },
    { id: "e", dealer: "Palm Beach BMW", dealer_city: "West Palm Beach, FL", car: "2027 BMW X5 xDrive40i", stage: "contacted", updated_at: "2026-12-17T16:00:00Z" },
    { id: "f", dealer: "Biscayne Audi", dealer_city: "North Miami, FL", car: "2027 Audi Q7 45 TFSI Premium Plus", stage: "contacted", updated_at: "2026-12-17T16:00:00Z" }
  ];
  const ranked = offers.filter((x) => rankValue(x.grade) != null).sort((a, b) => rankValue(a.grade) - rankValue(b.grade));
  return {
    demo: true,
    request: { name: "Sam", created_at: "2026-12-16T14:00:00Z", stage: 4, deal_type: "lease", zip: "33141", radius_mi: 50, months: 36, miles: "10,000", due_at_signing: "$0",
      deal: { terms: [36, 39], promoted_term: true, credit: "Excellent (740+)", no_addons: true, incentives: ["I own this brand now"] }, sender: "scout",
      cars: [{ make: "BMW", model: "X5", trim: "xDrive40i", pkgs: ["Premium Package"], feats: ["Ventilated seats", "360° camera"] }, { make: "Audi", model: "Q7", trim: "45 TFSI Premium Plus", feats: ["Third row"] }],
      user_note: "Coral Way Audi's Q7 is in front at $812/mo with nothing down beyond the first payment. We've sent those numbers to Bayshore BMW and asked them to beat it on the X5. Expect an update by Tuesday. Nothing to do on your end." },
    offers, best: ranked[0] && ranked[0].id
  };
}

async function load() {
  const k = decodeURIComponent(location.pathname.replace(/^\/r\/?/, "").replace(/\/$/, "")) || new URLSearchParams(location.search).get("k") || "";
  if (!k || k === "demo") return render(demo());
  if (k === "finder-demo") return renderFinder(finderDemo(), k);
  try {
    const r = await fetch("/api/status?k=" + encodeURIComponent(k));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Couldn't load this request.");
    j.kind === "finder" ? renderFinder(j, k) : render(j);
  } catch (e) {
    $("#app").innerHTML = `<div class="hero"><h1 class="h1">Hmm.</h1><p class="lede">${esc(e.message)}</p><p class="dim">Still stuck? Email <a href="mailto:hello@specscout.io">hello@specscout.io</a>.</p></div>`;
  }
}

const carName = (c) => [c.year, c.make, c.model === "Other" ? c.other : c.model, c.trim].filter(Boolean).join(" ");
const isBuy = (d) => d.request.deal_type === "buy";

function headline(d, quoted) {
  const st = STAGE_TO_STEP[d.request.stage] || 0;
  const best = d.offers.find((o) => o.id === d.best);
  if (best) {
    const v = rankValue(best.grade);
    if (quoted.length === 1) return `Your first offer: ${money(v)}${isBuy(d) ? " out the door" : "/mo"}.`;
    return `${quoted.length} offer${quoted.length > 1 ? "s" : ""} in. Best so far: ${money(v)}${isBuy(d) ? " out the door" : "/mo"}.`;
  }
  if (d.offers.length) return `${d.offers.length} dealer${d.offers.length > 1 ? "s" : ""} contacted. Quotes are on the way.`;
  return st <= 1 ? "We're finding dealers with your car." : "Dealers are being contacted.";
}

function gradeBadge(g, big) {
  if (!g || !g.grade) return `<span class="gbadge none${big ? " big" : ""}" title="Not enough numbers to grade">—</span>`;
  return `<span class="gbadge g${g.grade}${big ? " big" : ""}" title="${esc(g.verdict)} (${g.score}/100)">${g.grade}</span>`;
}

function compareTable(d, quoted) {
  const buy = isBuy(d), top = quoted.length > 1 ? d.best : null;
  const O = (o) => o.offer || {}, ask = d.request, n = (v) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
  // A blank means the dealer didn't say, which isn't the same as zero.
  const NA = `<span class="dim">Not given yet</span>`, val = (v, f = money) => (v != null ? f(v) : NA);
  const extras = (o) => O(o).addons ? `<span class="flag">${money(O(o).addons)}</span>` : O(o).addons === 0 ? "None" : `<span class="dim">None mentioned</span>`;
  const off = (yes, text) => (yes ? `<small class="flag">You asked for ${text}</small>` : ""), taxed = (o) => O(o).tax_in_monthly && O(o).tax_in_monthly !== "no";
  // One payment at signing is normal on a $0-down lease, so only flag more than that.
  const dueOver = (o) => /\d/.test(ask.due_at_signing || "") && n(O(o).das) > n(ask.due_at_signing) + n(O(o).monthly) * 1.02;
  const rows = buy ? [
    ["Out the door", (o) => `<b class="big">${money(o.grade.metrics.otd)}</b>`],
    ["MSRP", (o) => val(O(o).msrp)],
    ["Selling price", (o) => O(o).selling != null ? `${money(O(o).selling)}${o.grade.metrics.discount != null ? `<small>${o.grade.metrics.discount}% off</small>` : ""}` : NA],
    ["Taxes, fees & extras", (o) => o.grade.metrics.overPrice != null ? money(o.grade.metrics.overPrice) : "—"],
    ["Dealer add-ons", extras],
    ["APR", (o) => O(o).apr != null ? O(o).apr + "%" : NA],
    ["Est. monthly", (o) => o.grade.metrics.payment ? money(o.grade.metrics.payment) + (O(o).term ? `<small>${O(o).term} mo</small>` : "") : "—"]
  ] : [
    ["Effective / mo", (o) => `<b class="big">${money(o.grade.metrics.effective)}</b><small>${n(O(o).das) ? "includes money due at signing" : "nothing due at signing"}</small><small>${taxed(o) ? "tax included" : "tax not confirmed"}</small>`],
    ["Monthly", (o) => money(O(o).monthly)],
    ["Due at signing", (o) => val(O(o).das) + off(dueOver(o), esc(ask.due_at_signing))],
    ["Term · miles", (o) => `${O(o).term || "—"} mo${O(o).miles ? " · " + Number(O(o).miles).toLocaleString() : ""}${off(O(o).miles && n(ask.miles) > n(O(o).miles), `${esc(ask.miles)} miles`)}`],
    ["% of MSRP / mo", (o) => o.grade.metrics.onePct != null ? o.grade.metrics.onePct + "%" : "—"],
    ["MSRP", (o) => val(O(o).msrp)],
    ["Selling price", (o) => O(o).selling != null ? `${money(O(o).selling)}${o.grade.metrics.discount != null ? `<small>${o.grade.metrics.discount}% off</small>` : ""}` : NA],
    ["Money factor", (o) => o.grade.metrics.mf != null ? `${o.grade.metrics.mf.toFixed(5)}<small>≈ ${o.grade.metrics.apr}% APR</small>` : NA],
    ["Residual", (o) => o.grade.metrics.residualPct != null ? o.grade.metrics.residualPct + "%" : NA],
    ["Dealer add-ons", extras]
  ];
  const cols = quoted.map((o) => `<th scope="col" class="${o.id === top ? "best" : ""}">
      ${o.id === top ? `<span class="tag">Best so far</span>` : `<span class="tag ghost">${OFFER_STAGE[o.stage] || ""}</span>`}
      <div class="ohead">${gradeBadge(o.grade, true)}<div><b>${esc(o.dealer)}</b><span>${esc(o.car || "")}</span></div></div></th>`).join("");
  return `<div class="cmp-wrap" tabindex="0" aria-label="Offers compared"><table class="cmp">
    <thead><tr><th class="rowh" scope="col"><span class="mono faint">${quoted.length > 1 ? "Ranked by " : ""}${buy ? "out-the-door price" : "effective monthly"}</span></th>${cols}</tr></thead>
    <tbody>${rows.map(([k, f]) => `<tr><th scope="row" class="rowh">${k}</th>${quoted.map((o) => `<td class="${o.id === top ? "best" : ""}">${f(o)}</td>`).join("")}</tr>`).join("")}
    <tr><th scope="row" class="rowh">Grade</th>${quoted.map((o) => `<td class="${o.id === top ? "best" : ""}"><b>${esc(o.grade.verdict)}</b><small>${o.grade.score}/100</small></td>`).join("")}</tr></tbody>
  </table></div>`;
}

function why(o) {
  const g = o.grade; if (!g) return "";
  const icon = { good: "✓", warn: "!", bad: "✕", info: "·" };
  return `<details class="why"><summary>${gradeBadge(g)}<span><b>${esc(o.dealer)}</b> · ${esc(o.car || "")}</span><span class="mono faint">Why this grade</span></summary>
    <ul class="findings">${g.findings.map(([lv, t]) => `<li class="${lv}"><i aria-hidden="true">${icon[lv]}</i><span>${esc(t)}</span></li>`).join("")}</ul>
    ${compsHtml(g)}
    ${g.asks.length ? `<div class="asks"><div class="mono">What we're pushing for</div><ul>${g.asks.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
    ${o.note ? `<p class="onote">${esc(o.note)}</p>` : ""}</details>`;
}

function render(d) {
  const r = d.request, st = STAGE_TO_STEP[r.stage] || 0, buy = isBuy(d);
  const quoted = d.offers.filter((o) => o.grade && o.grade.grade && o.stage !== "passed").sort((a, b) => (rankValue(a.grade) ?? 1e9) - (rankValue(b.grade) ?? 1e9));
  const deal = r.deal || {};
  const terms = buy ? [deal.pay, deal.term_months && deal.term_months + " months", deal.down && deal.down + " down", deal.trade_in && "trade-in"].filter(Boolean).join(" · ")
    : `${(deal.terms && deal.terms.length ? deal.terms.join(" or ") : r.months) + " months"}${deal.promoted_term ? " (plus the dealer's promoted term)" : ""} · ${r.miles} mi/yr · ${r.due_at_signing || "$0"} at signing`;
  $("#who").textContent = d.demo ? "Example request" : `${r.name ? r.name + "'s" : "Your"} request`;
  $("#app").innerHTML = `
  ${d.demo ? `<p class="demo mono">Example page with made-up dealers and numbers. Yours looks like this once quotes come in.</p>` : ""}
  <section class="hero">
    <div class="mono faint">${buy ? "Buy" : "Lease"} · ${esc((r.cars || []).map(carName).join(" vs. "))} · since ${day(r.created_at)}</div>
    <h1 class="h1">${esc(headline(d, quoted))}</h1>
  </section>
  <ol class="track" aria-label="Progress">${STEPS.map(([t, s], i) => `<li class="${i < st ? "done" : i === st ? "cur" : ""}"${i === st ? ' aria-current="step"' : ""}><span class="dot" aria-hidden="true"></span><b>${t}</b><span>${s}</span></li>`).join("")}</ol>
  ${r.user_note ? `<aside class="note-us"><div class="mono">From Spec Scout</div><p>${esc(r.user_note)}</p></aside>` : ""}
  ${quoted.length ? `<section class="sec${quoted.length > 1 ? "" : " solo"}"><div class="sec-h"><h2 class="h2">${quoted.length > 1 ? "Offers, side by side" : "Your first offer"}</h2><p class="dim">Every quote is graded on the same math: the real cost, the discount, the rate and every fee. ${quoted.length > 1 ? "" : "More will line up beside this one as dealers reply. "}Open the grade below to see why.</p></div>
    ${compareTable(d, quoted)}<div class="whys">${quoted.map(why).join("")}</div></section>` : ""}
  <section class="sec"><div class="sec-h"><h2 class="h2">Dealers</h2><p class="dim">${d.offers.length ? `${d.offers.length} contacted so far. Each one got the same itemized ask.` : "We'll list each dealer here as we reach out."}</p></div>
    ${d.offers.length ? `<ul class="dealers">${d.offers.map((o) => `<li><span class="pill ${o.stage}">${OFFER_STAGE[o.stage] || o.stage}</span><span class="dn"><b>${esc(o.dealer)}</b><span>${esc([o.dealer_city, o.car].filter(Boolean).join(" · "))}</span>${o.note && !(o.grade && o.grade.grade) ? `<span class="onote">${esc(o.note)}</span>` : ""}</span>${o.grade && o.grade.grade ? gradeBadge(o.grade) : `<span></span>`}</li>`).join("")}</ul>` : `<p class="empty">No dealers yet.</p>`}</section>
  <section class="sec"><div class="sec-h"><h2 class="h2">What you asked for</h2></div>
    <dl class="ask">
      ${(r.cars || []).map((c) => `<div><dt>${esc(c.make)}</dt><dd><b>${esc(carName(c))}</b>${[c.pkgs && c.pkgs.length && "Packages: " + c.pkgs.join(", "), c.feats && c.feats.length && "Must have: " + c.feats.join(", "), c.out && c.out.length && "Not " + c.out.join(", ")].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("")}</dd></div>`).join("")}
      <div><dt>${buy ? "Payment" : "Terms"}</dt><dd>${esc(terms)}</dd></div>
      <div><dt>Area</dt><dd>${esc(r.zip)} · ${r.radius_mi ? "within " + r.radius_mi + " miles" : "anywhere in the US"}</dd></div>
      ${deal.credit || deal.incentives?.length || deal.no_addons ? `<div><dt>Extras</dt><dd>${esc([deal.credit && "Credit: " + deal.credit, ...(deal.incentives || []), deal.no_addons && "No dealer add-ons"].filter(Boolean).join(" · "))}</dd></div>` : ""}
    </dl></section>
  <footer class="foot"><p>Questions or changes? Reply to any of our emails, or write <a href="mailto:hello@specscout.io">hello@specscout.io</a>. Nothing is signed or committed without you.</p>
    <p><a class="link" href="/grade">Have a written offer from somewhere else? Grade it <i class="arr" aria-hidden="true"></i></a></p></footer>`;
}
load();
