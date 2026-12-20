// Spec Scout deal grader. The same file runs in the browser (/grade, /r/) and on the server (offers logged in /admin/).
// Everything here is arithmetic on the numbers in the offer plus a few rules of thumb; each finding says which.

export const num = (v) => {
  if (v === null || v === undefined || v === "" || v === false) return null;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
export const money = (n, cents) => n == null ? "—" : (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
export const pct = (n, d = 1) => n == null ? "—" : (n * 100).toFixed(d) + "%";
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

const LETTERS = [[90, "A"], [80, "B"], [70, "C"], [60, "D"], [0, "F"]];
const letter = (s) => LETTERS.find(([min]) => s >= min)[1];
const VERDICT = { A: "Strong deal", B: "Good deal", C: "Average — room to push", D: "Below average", F: "Walk away or push hard" };

function discountFindings(msrp, selling, F, A, add) {
  if (msrp == null || selling == null) { F.push(["warn", "No selling price listed, so we can't tell how much is off MSRP."]); A.push("The selling price (capitalized cost) before any down payment or rebates."); return add(-12, true); }
  const d = (msrp - selling) / msrp;
  if (d < 0) { F.push(["bad", `Selling price is ${money(selling - msrp)} over MSRP (a market adjustment).`]); A.push("Drop the market adjustment; other dealers are quoting at or under MSRP."); return add(-25); }
  if (d >= 0.08) { F.push(["good", `${pct(d)} off MSRP (${money(msrp - selling)}). That's a strong discount.`]); return add(0); }
  if (d >= 0.05) { F.push(["good", `${pct(d)} off MSRP (${money(msrp - selling)}).`]); return add(-4); }
  if (d >= 0.02) { F.push(["warn", `Only ${pct(d)} off MSRP (${money(msrp - selling)}).`]); A.push("A bigger discount off MSRP; 5–8% is common on most mainstream and luxury models right now."); return add(-10); }
  F.push(["bad", `Little or no discount (${pct(d)} off MSRP).`]); A.push("A real discount off MSRP before anything else is negotiated."); return add(-16);
}
function feeFindings(o, F, A, add, kind) {
  const doc = num(o.doc_fee), addons = num(o.addons), acq = num(o.acq_fee);
  if (addons > 0) {
    F.push(["bad", `${money(addons)} in dealer add-ons${o.addon_names ? " (" + String(o.addon_names).slice(0, 120) + ")" : ""}.`]);
    A.push("Remove the dealer add-ons (protection packages, etching, nitrogen and the like). They're optional and mostly profit.");
    add(addons > 1000 ? -15 : -10);
  }
  if (doc != null) {
    if (doc > 1000) { F.push(["warn", `Doc fee is ${money(doc)}, high even for states without a cap.`]); A.push("Lower the doc fee, or take it off the selling price instead."); add(-6); }
    else if (doc > 500) F.push(["info", `Doc fee is ${money(doc)}. Normal in some states (FL, GA, TX dealers often charge more), capped low in others.`]);
  }
  if (kind === "lease" && acq != null) {
    if (acq > 1195) { F.push(["warn", `Acquisition fee is ${money(acq)}; most brands charge $595–$1,095, so it may be marked up.`]); A.push("Charge the lender's standard acquisition fee without a markup."); add(-5); }
  }
}

export function gradeLease(o) {
  const F = [], A = []; let score = 100, incomplete = false;
  const add = (n, inc) => { score += n; if (inc) incomplete = true; };
  const msrp = num(o.msrp), selling = num(o.selling), term = num(o.term) || 36, monthly = num(o.monthly), das = num(o.das) || 0;
  let mf = num(o.mf); const apr = num(o.apr); if (mf == null && apr != null) mf = apr / 2400; if (mf != null && mf > 0.05) mf = mf / 2400; // someone typed an APR into MF
  const resPct = num(o.residual_pct), resAmt = num(o.residual_amt);
  const residual = resAmt != null ? resAmt : resPct != null && msrp != null ? msrp * resPct / 100 : null;
  const firstIn = o.first_in_das !== false && o.first_in_das !== "no";
  const metrics = {};

  if (monthly == null) return { kind: "lease", grade: null, score: null, incomplete: true, verdict: "Need a monthly payment to grade this", metrics, findings: [["warn", "No monthly payment yet."]], asks: ["The monthly payment, due at signing, selling price, money factor and residual."] };
  const total = monthly * term + das - (firstIn ? monthly : 0);
  const eff = total / term;
  metrics.effective = round(eff); metrics.total = Math.round(total); metrics.term = term;
  F.push(["info", `Effective cost ${money(eff)}/mo: ${money(monthly)} × ${term} months plus ${money(das)} due at signing${firstIn && das ? " (first payment included)" : ""}, ${money(total)} in total.`]);

  if (msrp != null) {
    const r = eff / msrp; metrics.onePct = round(r * 100, 2);
    const miles = num(o.miles) || 10000;
    const note = miles > 12000 ? ` (with ${miles.toLocaleString()} miles a year, a little higher is fair)` : "";
    if (r <= 0.01) F.push(["good", `${metrics.onePct}% of MSRP per month, at or under the classic 1% benchmark. Excellent.`]);
    else if (r <= 0.0115) { F.push(["good", `${metrics.onePct}% of MSRP per month. With today's rates, that's a good lease.`]); add(-4); }
    else if (r <= 0.013) { F.push(["warn", `${metrics.onePct}% of MSRP per month, about average for today's rates; strong deals land near 1–1.15%${note}.`]); add(-10); }
    else if (r <= 0.0145) { F.push(["warn", `${metrics.onePct}% of MSRP per month, on the high side${note}.`]); add(-18); }
    else if (r <= 0.016) { F.push(["bad", `${metrics.onePct}% of MSRP per month, expensive for this car${note}.`]); add(-28); }
    else { F.push(["bad", `${metrics.onePct}% of MSRP per month, very expensive for this car${note}.`]); add(-40); }
  } else { F.push(["warn", "No MSRP listed, so we can't compare the payment to the car's price."]); A.push("The MSRP on the window sticker."); add(-5, true); }

  discountFindings(msrp, selling, F, A, add);
  if (msrp != null && selling != null) metrics.discount = round((msrp - selling) / msrp * 100, 1);

  if (mf == null) { F.push(["warn", "No money factor or rate listed. That's where hidden markup usually sits."]); A.push("The money factor (lease rate) in writing."); add(-8, true); }
  else {
    metrics.mf = round(mf, 5); metrics.apr = round(mf * 2400, 2);
    const base = num(o.base_mf);
    if (base != null && base > 0) {
      const b = base > 0.05 ? base / 2400 : base;
      if (mf > b + 0.00005) { F.push(["bad", `Money factor ${mf.toFixed(5)} is above the lender's base ${b.toFixed(5)}, a markup of about ${money((mf - b) * ((selling || msrp || 0) + (residual || 0)) * term)} over the lease.`]); A.push(`Use the lender's base money factor (${b.toFixed(5)}).`); add(-12); }
      else F.push(["good", `Money factor ${mf.toFixed(5)} matches the lender's base rate.`]);
    } else if (mf * 2400 > 8) { F.push(["warn", `Money factor ${mf.toFixed(5)} (about ${metrics.apr}% APR) is high. It may be marked up, or it may be the lender's rate for your credit.`]); A.push("Confirm the money factor is the lender's base rate for top-tier credit, with no markup."); add(-8); }
    else F.push(["info", `Money factor ${mf.toFixed(5)} ≈ ${metrics.apr}% APR.`]);
  }
  if (residual == null) { F.push(["warn", "No residual listed."]); A.push("The residual value (% of MSRP) for this term and mileage."); add(-4, true); }
  else if (msrp) metrics.residualPct = round(residual / msrp * 100, 1);

  feeFindings(o, F, A, add, "lease");

  // Math check: what this payment should be from its own numbers, with every fee rolled in and nothing down.
  if (selling != null && residual != null && mf != null) {
    const cap = selling + (num(o.acq_fee) || 0) + (num(o.doc_fee) || 0) + (num(o.addons) || 0) - (num(o.rebates) || 0);
    const base = (cap - residual) / term + (cap + residual) * mf;
    const rate = o.tax_in_monthly && o.tax_in_monthly !== "no" ? (num(o.tax_rate) ?? 7) / 100 : 0;
    const paid = (monthly / (1 + rate)) * term + das - (firstIn ? monthly : 0) * (rate ? 1 / (1 + rate) : 1);
    const expect = base * term;
    const gap = paid - expect;
    metrics.mathMonthly = round(base);
    if (gap > Math.max(800, expect * 0.04)) {
      F.push(["warn", `The payment is higher than its own numbers explain. They work out to about ${money(base)}/mo with every fee included, leaving about ${money(gap)} unaccounted for. Some may be registration or taxes; the rest could be add-ons or a higher rate.`]);
      A.push("An itemized worksheet: cap cost, every fee, taxes, money factor and residual."); add(-10);
    } else F.push(["good", "The payment matches its own numbers (selling price, money factor and residual)."]);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  if (incomplete) score = Math.min(score, 74);
  const g = letter(score);
  return { kind: "lease", score, grade: g, incomplete, verdict: incomplete ? "Incomplete quote — ask for the missing numbers" : VERDICT[g], metrics, findings: F, asks: A };
}

export function gradeBuy(o) {
  const F = [], A = []; let score = 100, incomplete = false;
  const add = (n, inc) => { score += n; if (inc) incomplete = true; };
  const msrp = num(o.msrp), selling = num(o.selling), otd = num(o.otd), rebates = num(o.rebates) || 0;
  const metrics = {};
  if (otd == null && selling == null) return { kind: "buy", grade: null, score: null, incomplete: true, verdict: "Need a price to grade this", metrics, findings: [["warn", "No out-the-door or selling price yet."]], asks: ["A written out-the-door price with every fee and tax itemized."] };

  discountFindings(msrp, selling, F, A, add);
  if (msrp != null && selling != null) metrics.discount = round((msrp - selling) / msrp * 100, 1);
  if (rebates) F.push(["info", `${money(rebates)} in rebates or incentives applied.`]);

  if (otd == null) { F.push(["warn", "No out-the-door price. Without it, fees and add-ons can show up at signing."]); A.push("An out-the-door price in writing: car, fees, taxes, everything."); add(-12, true); }
  else {
    metrics.otd = Math.round(otd);
    if (selling != null) {
      const over = otd - (selling - rebates);
      const rate = num(o.tax_rate);
      const taxEst = rate != null ? (selling - rebates + (num(o.addons) || 0) + (num(o.doc_fee) || 0)) * rate / 100 : null;
      const other = taxEst != null ? over - taxEst - (num(o.doc_fee) || 0) - (num(o.addons) || 0) : null;
      metrics.overPrice = Math.round(over);
      F.push(["info", `${money(over)} on top of the car's price for taxes, fees and extras.`]);
      if (other != null) {
        metrics.otherFees = Math.round(other);
        if (other > 1200) { F.push(["warn", `After estimated tax (${rate}%), doc fee and add-ons, ${money(other)} is still unexplained. Title and registration are usually a few hundred dollars.`]); A.push("Itemize every fee in the out-the-door price."); add(-8); }
      }
    }
  }
  feeFindings(o, F, A, add, "buy");

  const apr = num(o.apr), pre = num(o.preapproved_apr), term = num(o.term);
  if (apr != null) {
    metrics.apr = apr;
    if (pre != null && apr > pre + 0.25) { F.push(["bad", `Dealer rate ${apr}% is higher than your ${pre}% pre-approval.`]); A.push(`Beat your ${pre}% pre-approval, or you'll bring your own loan.`); add(-10); }
    else if (pre == null && apr > 9) { F.push(["warn", `${apr}% APR is high for strong credit; check a bank or credit union rate before signing.`]); add(-6); }
    else F.push(["info", `${apr}% APR${pre != null ? `, at or under your ${pre}% pre-approval` : ""}.`]);
    if (term && otd != null) {
      const principal = otd - (num(o.down) || 0) - (num(o.trade_value) || 0);
      const r = apr / 1200;
      const pay = r ? principal * r / (1 - Math.pow(1 + r, -term)) : principal / term;
      metrics.payment = round(pay); metrics.interest = Math.round(pay * term - principal);
      F.push(["info", `About ${money(pay)}/mo for ${term} months on ${money(principal)} financed, ${money(pay * term - principal)} in interest.`]);
      const quoted = num(o.monthly);
      if (quoted != null && quoted > pay * 1.03 + 5) { F.push(["warn", `The quoted ${money(quoted)}/mo is more than these numbers explain (${money(pay)}). Something may be packed into the loan.`]); A.push("Show the payment math: amount financed, rate and term."); add(-8); }
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  if (incomplete) score = Math.min(score, 74);
  const g = letter(score);
  return { kind: "buy", score, grade: g, incomplete, verdict: incomplete ? "Incomplete quote — ask for the missing numbers" : VERDICT[g], metrics, findings: F, asks: A };
}

export const gradeOffer = (o) => (o && o.type === "buy" ? gradeBuy(o) : gradeLease(o || {}));

// The number offers are ranked by: effective monthly for leases, out-the-door price for purchases.
export const rankValue = (g) => g ? (g.kind === "buy" ? g.metrics.otd ?? null : g.metrics.effective ?? null) : null;

// Offer fields the grader understands (used to sanitize input on the server).
export const FIELDS = ["type", "msrp", "selling", "term", "miles", "monthly", "das", "first_in_das", "mf", "apr", "base_mf", "residual_pct", "residual_amt",
  "acq_fee", "doc_fee", "addons", "addon_names", "rebates", "tax_in_monthly", "tax_rate", "otd", "down", "trade_value", "preapproved_apr"];
export function cleanOffer(b) {
  const o = {};
  for (const k of FIELDS) {
    const v = b && b[k];
    if (v === undefined || v === null || v === "") continue;
    if (k === "type") o.type = v === "buy" ? "buy" : "lease";
    else if (k === "addon_names") o.addon_names = String(v).slice(0, 200);
    else if (k === "first_in_das" || k === "tax_in_monthly") o[k] = v === true || v === "yes";
    else { const n = num(v); if (n != null && Math.abs(n) < 1e7) o[k] = n; }
  }
  if (!o.type) o.type = "lease";
  return o;
}
