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
  if (msrp == null && selling != null) { F.push(["warn", `Selling price is ${money(selling)}, but there's no MSRP to compare it with.`]); A.push("The MSRP from the window sticker, so you can see the real discount."); return add(-18, true); }
  if (selling == null) { F.push(["warn", "No selling price listed, so we can't tell how much is off MSRP."]); A.push("The selling price (on a lease, the capitalized cost) before any down payment or rebates."); return add(-18, true); }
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

// Fill in what the offer implies but doesn't spell out: a selling price from a stated discount,
// and the money factor from the payment when the net cap cost and residual are shown.
export function deriveOffer(o0) {
  const o = { ...o0 }, notes = [];
  const msrp = num(o.msrp), disc = num(o.discount), dp = num(o.discount_pct);
  if (num(o.selling) == null && msrp != null && (disc > 0 || dp > 0)) {
    o.selling = round(msrp - (disc > 0 ? disc : msrp * dp / 100));
    notes.push(`Selling price ${money(o.selling)} worked out from MSRP minus the ${disc > 0 ? money(disc) : dp + "%"} discount.`);
  }
  if (o.type !== "buy" && num(o.das) == null && num(o.down) > 0) {
    o.das = num(o.down); delete o.down;
    notes.push(`The offer lists ${money(o.das)} cash down but no total due at signing, so we counted the cash down. Ask whether the first payment or any fees are extra.`);
  }
  const cap = num(o.adj_cap), term = num(o.term), monthly = num(o.monthly);
  const res = num(o.residual_amt) ?? (msrp != null && num(o.residual_pct) != null ? msrp * num(o.residual_pct) / 100 : null);
  const taxed = o.tax_in_monthly === true || o.tax_in_monthly === "yes", rate = num(o.tax_rate);
  if (o.type !== "buy" && num(o.mf) == null && num(o.apr) == null && cap && res && term && monthly && (!taxed || rate != null)) {
    const mf = (monthly / (taxed ? 1 + rate / 100 : 1) - (cap - res) / term) / (cap + res);
    if (mf > 0.00001 && mf < 0.006) { o.mf = round(mf, 5); o.mf_derived = true; notes.push(`The money factor isn't listed, but the payment works out to about ${o.mf.toFixed(5)} (${round(mf * 2400, 2)}% APR).`); }
  }
  return { offer: o, notes };
}
// Points off for effective cost as a % of MSRP, interpolated so a few dollars never flips a grade by a big step.
const COST_CURVE = [[0.9, 0], [1.0, 4], [1.1, 9], [1.2, 15], [1.3, 21], [1.45, 30], [1.6, 40], [1.8, 50]];
const costPenalty = (p) => curve(COST_CURVE, p);

// Number of monthly payments left after signing. Usually the first one is part of due at signing; on some "$0 due" or
// sign-and-drive leases the brand waives it, which dealers show as 35 payments on a 36-month lease.
function paymentsAfter(o, term) {
  const n = num(o.payments), m = num(o.monthly) || 0, das = num(o.das) || 0;
  if (n != null && n > 0 && n <= term) return n;
  return term - (o.first_in_das !== false && o.first_in_das !== "no" && das > 0 && das >= m * 0.98 ? 1 : 0);
}
// Effective monthly cost before sales tax, as a % of MSRP: the number offers on the same model are compared by.
export function effectivePct(o) {
  const m = num(o.monthly), msrp = num(o.msrp), term = num(o.term) || 36; if (!m || !msrp) return null;
  const tax = num(o.tax) || (o.tax_in_monthly && o.tax_in_monthly !== "no" ? num(o.tax_rate) || 7 : 0);
  return round((m / (1 + tax / 100) * paymentsAfter(o, term) + (num(o.das) || 0)) / term / msrp * 100, 3);
}
const REL_CURVE = [[0.9, 0], [1, 5], [1.1, 14], [1.2, 26], [1.35, 42], [1.5, 50]];
const curve = (C, p) => { if (p <= C[0][0]) return C[0][1]; for (let i = 1; i < C.length; i++) { const [x1, y1] = C[i], [x0, y0] = C[i - 1]; if (p <= x1) return y0 + (y1 - y0) * (p - x0) / (x1 - x0); } return C[C.length - 1][1]; };
const median = (a) => { const b = [...a].sort((x, y) => x - y), i = b.length >> 1; return b.length % 2 ? b[i] : (b[i - 1] + b[i]) / 2; };
// How the offer compares with recent offers on the same model. Real offers (dealer quotes, offers graded here) come first;
// automakers' ads only fill in when there are none. Returns { ratio, weight } for the cost score, or null.
function marketFindings(o, comps, msrp, F, A, metrics) {
  const mine = effectivePct(o), list = comps && comps.list || []; if (!mine || !list.length) return null;
  const real = list.filter((c) => c.src !== "ad"), near = real.length ? real.slice(0, 5) : list.slice(0, 3);
  const bench = median(near.map((c) => c.pct)), ratio = mine / bench, diff = (mine - bench) / 100 * msrp;
  metrics.market = round(bench, 2); metrics.vsMarket = Math.round((ratio - 1) * 100); metrics.realOffers = real.length;
  const who = real.length >= 2 ? `${near.length} real offers on this model cost` : real.length === 1 ? "The one real offer we have on this model costs" : "The automaker's advertised leases on this model cost";
  const say = `${who} about ${round(bench, 2)}% of MSRP a month before tax. This one is ${round(mine, 2)}%`;
  if (ratio <= 0.93) F.push(["good", `${say}, about ${money(-diff)}/mo better.`]);
  else if (ratio <= 1.07) F.push([real.length ? "good" : "info", `${say}, about the same.`]);
  else F.push([ratio <= 1.2 ? "warn" : "bad", `${say}, about ${money(diff)}/mo more.`]);
  if (ratio > 1.07) {
    const c = near.find((x) => x.src !== "ad" && x.pct < mine) || near.find((x) => x.pct <= bench);
    if (c) A.push(`Get closer to ${c.src === "ad" ? "the automaker's advertised lease" : "another recent offer"}: ${c.car} at ${money(c.monthly)}/mo for ${c.term} months with ${money(c.das)} due${c.taxed ? ", tax included" : ", before tax and dealer fees"}.`);
  }
  return { ratio, weight: real.length >= 2 ? 0.5 : real.length || near.length > 1 ? 0.35 : 0.25 };
}
// Recorded sale prices (Washington State titles; plug-in cars only) against this offer's selling price.
const day = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
function salesFindings(comps, selling, F, A, add, metrics) {
  const s = comps && comps.sales; if (!s || selling == null) return;
  const head = `Washington State recorded ${s.n.toLocaleString("en-US")} sales of a ${s.kind} ${s.name} since ${day(s.from)}`;
  metrics.salesMid = s.mid;
  const span = `half went for ${money(s.low)} to ${money(s.high)}`;
  if (!s.trim) return F.push(["info", `${head}, all trims; ${span}. This one's price is ${money(selling)}.`]);
  if (selling <= s.low) F.push(["good", `${head}; ${span}. At ${money(selling)}, this is cheaper than three out of four.`]);
  else if (selling <= s.high) F.push(["info", `${head}; ${span}. ${money(selling)} is in the normal range (middle price ${money(s.mid)}).`]);
  else {
    F.push(["warn", `${head}; ${span}. ${money(selling)} is higher than three out of four. Extra options could explain it.`]);
    A.push(`Get the price closer to what others paid: around ${money(s.mid)} before tax.`);
    if (!(metrics.discount >= 5)) add(-5);
  }
}
function discountMarket(comps, metrics, F) {
  const d = comps && comps.discounts || []; if (!d.length || metrics.discount == null) return;
  const m = round(median(d), 1); metrics.marketDiscount = m;
  F.push([metrics.discount >= m - 1 ? "good" : "warn", `${d.length === 1 ? "One real dealer quote on this model was" : `${d.length} real dealer quotes on this model were`} ${m}% off MSRP${d.length > 1 ? " (median)" : ""}; this one is ${metrics.discount}%.`]);
}

// A one-pay lease: everything is paid at signing, so there's no monthly payment to wait for.
const onePay = (o) => { const das = num(o.das), msrp = num(o.msrp); return num(o.monthly) == null && das != null && (num(o.payments) === 0 || (msrp != null && das >= msrp * 0.25)); };
export function gradeLease(o, comps) {
  o = deriveOffer(o).offer;
  const F = [], A = []; let score = 100, incomplete = false;
  const add = (n, inc) => { score += n; if (inc) incomplete = true; };
  const msrp = num(o.msrp), selling = num(o.selling), term = num(o.term) || 36, monthly = num(o.monthly) ?? (onePay(o) ? 0 : null), dasIn = num(o.das), das = dasIn || 0;
  let mf = num(o.mf); const apr = num(o.apr); if (mf == null && apr != null) mf = apr / 2400; if (mf != null && mf > 0.05) mf = mf / 2400; // someone typed an APR into MF
  const resPct = num(o.residual_pct), resAmt = num(o.residual_amt);
  const residual = resAmt != null ? resAmt : resPct != null && msrp != null ? msrp * resPct / 100 : null;
  // The first payment can only be "included" if what's due at signing covers it.
  const after = paymentsAfter(o, term), firstIn = after < term, waived = firstIn && das < (num(o.monthly) || 0) * 0.98;
  const metrics = {};

  if (monthly == null) return { kind: "lease", grade: null, score: null, incomplete: true, verdict: "Need a monthly payment to grade this", metrics, findings: [["warn", "No monthly payment yet."]], asks: ["The monthly payment, due at signing, selling price, money factor and residual."] };
  const total = monthly * after + das;
  const eff = total / term;
  metrics.effective = round(eff); metrics.total = Math.round(total); metrics.term = term;
  if (!monthly) F.push(["info", `One-pay lease: ${money(das)} up front works out to ${money(eff)}/mo over ${term} months.`]);
  else F.push(["info", `Effective cost ${money(eff)}/mo: ${money(monthly)} × ${waived ? `${after} payments` : `${term} months`} plus ${money(das)} due at signing${waived ? ` over ${term} months` : firstIn && das ? " (first payment included)" : ""}, ${money(total)} in total.`]);

  if (dasIn == null) { F.push(["warn", "Due at signing isn't listed, so the real cost could be higher than this."]); A.push("The total due at signing, itemized."); add(-3, true); }
  if (msrp != null) {
    const r = eff / msrp; metrics.onePct = round(r * 100, 2);
    const miles = num(o.miles) || 10000;
    const note = miles > 12000 ? ` (with ${miles.toLocaleString()} miles a year, a little higher is fair)` : "";
    const p = r * 100, mk = marketFindings(o, comps, msrp, F, A, metrics);
    // With recent offers on the same model to go by, half the cost score comes from them and half from the general rule.
    add(-(mk ? costPenalty(p) * (1 - mk.weight) + curve(REL_CURVE, mk.ratio) * mk.weight : costPenalty(p)));
    if (p <= 1) F.push(["good", `${metrics.onePct}% of MSRP per month, at or under the classic 1% benchmark. Excellent.`]);
    else if (p <= 1.15) F.push(["good", `${metrics.onePct}% of MSRP per month. With today's rates, that's a good lease.`]);
    else if (p <= 1.3) F.push(["warn", `${metrics.onePct}% of MSRP per month, a middling price; strong deals land near 1–1.15%${note}.`]);
    else if (p <= 1.45) F.push(["warn", `${metrics.onePct}% of MSRP per month, on the high side${note}.`]);
    else F.push(["bad", `${metrics.onePct}% of MSRP per month, ${p <= 1.6 ? "" : "very "}expensive for this car${note}.`]);
  } else { F.push(["warn", "No MSRP listed, so we can't compare the payment to the car's price."]); A.push("The MSRP on the window sticker."); add(-5, true); }

  // Only a missing piece of the total cost (MSRP, due at signing) caps a lease at C; other gaps just cost points.
  let gaps = 0;   // points lost only because the dealer left a number out
  discountFindings(msrp, selling, F, A, (n) => { add(n); if (selling == null && n < 0) gaps -= n; });
  if (msrp != null && selling != null) metrics.discount = round((msrp - selling) / msrp * 100, 1);
  discountMarket(comps, metrics, F);
  salesFindings(comps, selling, F, A, (n) => add(n), metrics);

  if (mf == null) { F.push(["warn", "No money factor or rate listed. That's where hidden markup usually sits."]); A.push("The money factor (lease rate) in writing."); add(-8); gaps += 8; }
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
  if (residual == null) { F.push(["warn", "No residual listed."]); A.push("The residual value (% of MSRP) for this term and mileage."); add(-4); gaps += 4; }
  else if (msrp) metrics.residualPct = round(residual / msrp * 100, 1);

  feeFindings(o, F, A, add, "lease");

  // Math check: what this payment should be from its own numbers, with every fee rolled in and nothing down.
  const adjCap = num(o.adj_cap);
  if (o.mf_derived) {
    F.push(["warn", "The dealer left the money factor off. We worked it out from the payment, so ask for it in writing."]); A.push("The money factor in writing, and whether it's the lender's base rate."); add(-4);
  } else if (adjCap != null && residual != null && mf != null) {
    const taxed = o.tax_in_monthly && o.tax_in_monthly !== "no", rate = taxed ? (num(o.tax_rate) ?? 7) / 100 : 0;
    const base = (adjCap - residual) / term + (adjCap + residual) * mf, gap = (monthly / (1 + rate) - base) * term;
    metrics.mathMonthly = round(base);
    if (gap > Math.max(400, base * term * 0.02)) { F.push(["warn", `The dealer's own numbers work out to about ${money(base)}/mo, ${money(gap / term)}/mo less than quoted${taxed ? "" : " (sales tax could explain some of it)"}.`]); A.push("Show the payment math line by line: net cap cost, residual, money factor and tax."); add(taxed ? -10 : -4); }
    else F.push(["good", "The payment matches the dealer's own cap cost, residual and money factor."]);
  } else if (selling != null && residual != null && mf != null) {
    const cap = selling + (num(o.acq_fee) || 0) + (num(o.doc_fee) || 0) + (num(o.addons) || 0) - (num(o.rebates) || 0);
    const base = (cap - residual) / term + (cap + residual) * mf;
    const rate = o.tax_in_monthly && o.tax_in_monthly !== "no" ? (num(o.tax_rate) ?? 7) / 100 : 0;
    const paid = (monthly / (1 + rate)) * term + das - (term - after) * monthly / (1 + rate);
    const expect = base * term;
    const gap = paid - expect;
    metrics.mathMonthly = round(base);
    if (gap > Math.max(800, expect * 0.04)) {
      F.push(["warn", `The payment is higher than its own numbers explain. They work out to about ${money(base)}/mo with every fee included, leaving about ${money(gap)} unaccounted for. Some may be registration or taxes; the rest could be add-ons or a higher rate.`]);
      A.push("An itemized worksheet: cap cost, every fee, taxes, money factor and residual."); add(-10);
    } else if (gap < -Math.max(1000, expect * 0.08)) {
      F.push(["warn", `The payment is about ${money(-gap)} lower over the lease than its own numbers explain (they work out to about ${money(base)}/mo). There may be a rebate you'd have to qualify for, or a cost that isn't listed.`]);
      A.push("Written confirmation of this exact payment, with every rebate named and who qualifies for it."); add(-3);
    } else F.push(["good", "The payment matches its own numbers (selling price, money factor and residual)."]);
  }

  if (gaps >= 8) F.push(["info", `${gaps} points came off because the dealer left numbers out. The grade can go up once they send them.`]);
  score = Math.max(0, Math.min(100, Math.round(score)));
  // Blanks alone don't make a fair price an F: the grade says "ask", not "walk away".
  const vague = gaps >= 12 && score + gaps >= 70; if (vague && score < 60) score = 60;
  if (incomplete) score = Math.min(score, 74);
  const g = letter(score);
  return { kind: "lease", score, grade: g, incomplete, verdict: incomplete ? "Incomplete quote — ask for the missing numbers" : vague && "CDF".includes(g) ? "Too vague to trust — get the missing numbers" : VERDICT[g], metrics, findings: F, asks: A };
}

export function gradeBuy(o, comps) {
  o = deriveOffer(o).offer;
  const F = [], A = []; let score = 100, incomplete = false;
  const add = (n, inc) => { score += n; if (inc) incomplete = true; };
  const msrp = num(o.msrp), selling = num(o.selling), otd = num(o.otd), rebates = num(o.rebates) || 0;
  const metrics = {};
  if (otd == null && selling == null) return { kind: "buy", grade: null, score: null, incomplete: true, verdict: "Need a price to grade this", metrics, findings: [["warn", "No out-the-door or selling price yet."]], asks: ["A written out-the-door price with every fee and tax itemized."] };

  const used = o.used === true || o.used === "yes";
  if (used) { F.push(["info", "Used car: this grades the fees, the rate and the math. It can't tell you whether the price is fair for this car, so check it against similar ones for sale."]); A.push("The vehicle history report, and time for your own mechanic to inspect it."); }
  else { discountFindings(msrp, selling, F, A, add); if (msrp != null && selling != null) metrics.discount = round((msrp - selling) / msrp * 100, 1); discountMarket(comps, metrics, F); }
  salesFindings(comps, selling, F, A, (n) => add(n), metrics);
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
      const owed = num(o.trade_payoff) || 0, stated = num(o.amount_financed), principal = stated > 0 ? stated : otd - (num(o.down) || 0) - (num(o.trade_value) || 0) + owed;   // what's still owed on a trade goes into the new loan
      if (owed > (num(o.trade_value) || 0)) { F.push(["warn", `You owe ${money(owed - (num(o.trade_value) || 0))} more on your trade than they're giving you, and it's going into this loan.`]); A.push("A better trade-in price. Get a second offer from CarMax or Carvana to compare."); }
      const r = apr / 1200;
      const pay = r ? principal * r / (1 - Math.pow(1 + r, -term)) : principal / term;
      metrics.payment = round(pay); metrics.interest = Math.round(pay * term - principal);
      F.push(["info", `About ${money(pay)}/mo for ${term} months on ${money(principal)} financed, ${money(pay * term - principal)} in interest.`]);
      const quoted = num(o.monthly);
      if (quoted != null && quoted > pay * 1.03 + 5) { F.push(["warn", `The quoted ${money(quoted)}/mo is more than these numbers explain (${money(pay)}). Something may be packed into the loan.`]); A.push("Show the payment math: amount financed, rate and term."); add(-8); }
    }
  } else if (num(o.monthly) != null) { F.push(["warn", "There's a monthly payment but no interest rate. That's where hidden markup usually sits."]); A.push("The APR, loan length and amount financed, in writing."); add(-8); }

  score = Math.max(0, Math.min(100, Math.round(score)));
  if (incomplete) score = Math.min(score, 74);
  if (used) score = Math.min(score, 89);   // the price itself isn't judged, so never an A
  const g = letter(score);
  return { kind: "buy", score, grade: g, incomplete, verdict: incomplete ? "Incomplete quote — ask for the missing numbers" : used && g === "B" ? (F.some(([l]) => l === "bad" || l === "warn") ? "Decent terms — fix the flagged items, then check the price" : "Clean terms — now check the price") : VERDICT[g], metrics, findings: F, asks: A };
}

// comps: recent offers on the same model, from api/_comps.js (optional).
export const gradeOffer = (o, comps) => {
  o = { ...(o || {}) };
  for (const k of ["msrp", "selling", "otd", "term", "monthly"]) if (num(o[k]) != null && num(o[k]) <= 0) delete o[k]; // a zero here means "not given"
  const g = o.type === "buy" ? gradeBuy(o, comps) : gradeLease(o, comps);
  if (g.kind === "lease" && comps && comps.list && comps.list.length) g.comps = comps.list;
  if (comps && comps.sales) g.sales = comps.sales;
  return g;
};
// The comparison offers as a small list, used on /grade, /r and /admin.
const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function compsHtml(g) {
  if (!g) return "";
  const mon = (d) => new Date(d + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const list = g.comps || [], real = list.filter((c) => c.src !== "ad"), ads = list.filter((c) => c.src === "ad"), s = g.sales;
  const row = (c) => `<li><div><b>${escHtml(c.car)}</b><span>${escHtml(c.label)} · ${mon(c.date)}</span></div><div><b>${c.from ? "from " : ""}${money(c.monthly)}/mo</b><span>${escHtml(c.term)} mo · ${money(c.das)} due${c.taxed ? " · tax included" : ""} · ${c.approx ? "about " : ""}${money(c.msrp)} MSRP${c.miles ? ` · ${c.miles / 1000}k mi` : ""}</span></div><div class="cp"><b>${round(c.pct, 2)}%</b><span>of MSRP/mo</span></div></li>`;
  const block = (title, body) => `<div class="comps"><div class="mono">${title}</div>${body}</div>`;
  return (real.length ? block("Real offers on this model", `<ul>${real.map(row).join("")}</ul>`) : "")
    + (s ? block("What people paid", `<ul>${s.recent.map((r) => `<li><div><b>${money(r.price)}</b><span>${r.miles ? r.miles.toLocaleString("en-US") + " miles" : "New"}</span></div><div class="cp"><span>${day(r.date)}</span></div></li>`).join("")}</ul>
      <p>Latest of ${s.n.toLocaleString("en-US")} ${s.kind} ${escHtml(s.name)} sales; middle price ${money(s.mid)}${s.miles ? ` at about ${s.miles.toLocaleString("en-US")} miles` : ""}. Reported on title records, so options and fees can differ. Source: <a href="https://data.wa.gov/d/rpr4-cgyd" target="_blank" rel="noopener">Washington State Dept. of Licensing</a> (ODbL).</p>`) : "")
    + (ads.length ? block(real.length ? "Automaker ads, for reference" : "No real offers yet. Automaker ads, for reference", `<ul>${ads.map(row).join("")}</ul><p>Ads leave out dealer fees and tax and assume top credit, so a real quote usually runs a little higher.</p>`) : "");
}
// The number offers are ranked by: effective monthly for leases, out-the-door price for purchases.
export const rankValue = (g) => g ? (g.kind === "buy" ? g.metrics.otd ?? null : g.metrics.effective ?? null) : null;

// Offer fields the grader understands (used to sanitize input on the server).
export const FIELDS = ["type", "msrp", "selling", "term", "miles", "monthly", "das", "first_in_das", "mf", "apr", "base_mf", "residual_pct", "residual_amt",
  "acq_fee", "doc_fee", "addons", "addon_names", "rebates", "payments", "tax_in_monthly", "tax_rate", "discount", "discount_pct", "adj_cap", "mf_derived", "otd", "down", "trade_value", "trade_payoff", "amount_financed", "used", "preapproved_apr"];
export function cleanOffer(b) {
  const o = {};
  for (const k of FIELDS) {
    const v = b && b[k];
    if (v === undefined || v === null || v === "") continue;
    if (k === "type") o.type = v === "buy" ? "buy" : "lease";
    else if (k === "addon_names") o.addon_names = String(v).slice(0, 200);
    else if (k === "first_in_das" || k === "tax_in_monthly" || k === "mf_derived" || k === "used") o[k] = v === true || v === "yes" || v === "true";
    else { const n = num(v); if (n != null && Math.abs(n) < 1e7) o[k] = n; }
  }
  if (!o.type) o.type = "lease";
  return o;
}
