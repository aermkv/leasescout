// What the grader must always do, whatever the scoring weights are. Offers here are made up. Run: npm test
import assert from "node:assert";
const { gradeOffer, cleanOffer, deriveOffer } = await import("../assets/js/grade.js");
const lease = { type: "lease", msrp: 60000, selling: 55800, monthly: 690, das: 1800, first_in_das: true, term: 36, miles: 10000, mf: 0.0021, residual_pct: 58, acq_fee: 795, doc_fee: 499 };
const buy = { type: "buy", msrp: 45000, selling: 42500, otd: 46100, tax_rate: 7, doc_fee: 499 };
const g = (o, extra = {}) => gradeOffer({ ...o, ...extra });
const said = (r, re) => r.findings.some(([, t]) => re.test(t));
let n = 0; const ok = (name, c) => { n++; assert(c, name); };

// 1. A worse deal never scores higher.
for (const [k, vals] of Object.entries({ monthly: [500, 600, 690, 800, 950, 1200], das: [0, 1800, 4000, 8000], addons: [0, 500, 1500, 4000], doc_fee: [0, 499, 999, 1999], acq_fee: [595, 795, 1295, 1995] })) {
  const s = vals.map((v) => g(lease, { [k]: v }).score);
  ok(`${k} up, score never up: ${s}`, s.every((x, i) => !i || x <= s[i - 1]));
}
for (const [k, vals] of Object.entries({ addons: [0, 500, 1500, 4000], doc_fee: [0, 499, 999, 1999] })) {
  const s = vals.map((v) => g(buy, { [k]: v }).score); ok(`buy ${k}: ${s}`, s.every((x, i) => !i || x <= s[i - 1]));
}
{ const s = [39000, 42500, 45000, 48000].map((v) => g(buy, { selling: v, otd: v * 1.07 + 700 }).score); ok(`buy selling: ${s}`, s.every((x, i) => !i || x <= s[i - 1])); }

// 2. The arithmetic is right.
ok("effective cost, first payment inside due at signing", Math.abs(g(lease).metrics.effective - (690 * 35 + 1800) / 36) < 0.01);
ok("total", g(lease).metrics.total === 690 * 35 + 1800);
ok("effective cost, first payment on top", Math.abs(g(lease, { first_in_das: false }).metrics.effective - (690 * 36 + 1800) / 36) < 0.01);
ok("money factor to APR", g(lease).metrics.apr === 5.04);
ok("discount", g(lease).metrics.discount === 7);
ok("APR typed as a money factor", Math.abs(g(lease, { mf: 5.04 }).metrics.mf - 0.0021) < 1e-6);

// 3. Missing numbers are named, and never earn a better grade than having them.
const without = (o, k) => { const c = { ...o }; delete c[k]; return c; };
ok("no payment, no grade", g(without(lease, "monthly")).grade === null);
ok("no price, no grade", g({ type: "buy", msrp: 45000 }).grade === null);
for (const k of ["msrp", "das"]) { const r = g(without(lease, k)); ok(`${k} missing is flagged and capped`, r.incomplete && r.score <= 79 && r.missing.includes(k)); }
ok("no out-the-door price is flagged", g(without(buy, "otd")).incomplete);
{ const r = g(without(without(lease, "mf"), "residual_pct")); ok("missing rate is flagged and asked for", said(r, /money factor/i) && r.asks.some((a) => /money factor/i.test(a)) && r.score < g(lease).score); }

// 4. Common tricks are caught.
ok("add-ons called out", said(g(lease, { addons: 895, addon_names: "Ceramic coating" }), /Ceramic coating/));
ok("marked-up money factor", g(lease, { base_mf: 0.0016 }).findings.some(([l, t]) => l === "bad" && /base/.test(t)));
ok("payment higher than its own numbers", said(g(lease, { monthly: 850 }), /higher than its own numbers|less than quoted/));
ok("dealer rate above pre-approval", g(buy, { apr: 8.9, preapproved_apr: 5.9, term: 60 }).findings.some(([l]) => l === "bad"));
ok("loan payment padded", said(g(buy, { apr: 6, term: 60, monthly: 1100 }), /more than these numbers explain/));

// Found in the December 27 test round, with offers read from photos and texts.
{ const u = { type: "buy", used: true, selling: 27995, otd: 32228.7, tax_rate: 7, doc_fee: 899, addons: 695, apr: 9.74, term: 72, monthly: 494.61, down: 2000, trade_value: 9500, trade_payoff: 6200 }, r = gradeOffer(u);
  ok("money owed on a trade is part of the loan", Math.abs(r.metrics.payment - 494.61) < 1.5 && !said(r, /packed into the loan/)); ok("the stated amount financed wins", Math.abs(gradeOffer({ ...u, trade_payoff: null, amount_financed: 26928.7 }).metrics.payment - 494.61) < 1.5);
  ok("a used car isn't asked for a window sticker", !r.asks.some((x) => /MSRP/.test(x)) && !r.incomplete && said(r, /enough similar used cars/)); ok("flagged items aren't called clean", !/Clean/.test(r.verdict)); ok("a used car is never an A", gradeOffer({ type: "buy", used: true, selling: 20000, otd: 21500 }).grade === "B"); ok("owing more than the trade is worth", said(gradeOffer({ ...u, trade_payoff: 12000 }), /\$2,500 more on your trade/)); }
ok("one-pay lease", Math.abs(gradeOffer({ type: "lease", msrp: 53400, selling: 49900, das: 18950, term: 36, payments: 0, residual_pct: 52 }).metrics.effective - 18950 / 36) < 0.01); ok("an ordinary due at signing isn't a one-pay lease", gradeOffer({ type: "lease", msrp: 53400, das: 3999, term: 36 }).grade === null);
ok("a payment too low for its own numbers", said(gradeOffer({ type: "lease", msrp: 49975, selling: 47475, term: 24, monthly: 329, das: 3499, apr: 3.12, residual_pct: 54, doc_fee: 85, rebates: 7500 }), /lower over the lease than its own numbers/));
{ const r = gradeOffer({ type: "lease", msrp: 36470, monthly: 389, das: 2999, term: 36, tax_in_monthly: true }); ok("a bare text quote at a fair price isn't an F", r.grade === "D" && /missing numbers/.test(r.verdict)); }
{ const L = (r) => "FDCBA".indexOf(r.grade); ok("hiding a weak discount never earns a better letter", L(g(without(lease, "selling"))) <= L(g(lease, { selling: lease.msrp * 0.99 }))); } ok("a payment with no rate", said(gradeOffer({ type: "buy", msrp: 40000, selling: 37000, otd: 40500, monthly: 780 }), /no interest rate/));

// 5. Input from outside is cleaned, and odd input never crashes it.
{ const c = cleanOffer({ type: "x", monthly: "$689.50", evil: "<script>", msrp: "60,000", addon_names: "a".repeat(999) }); ok("clean", c.type === "lease" && c.monthly === 689.5 && c.msrp === 60000 && !("evil" in c) && c.addon_names.length === 200); }
for (const o of [{}, { type: "buy" }, { type: "lease", monthly: 0 }, { type: "lease", monthly: 500, term: 0, msrp: 0 }, { type: "lease", monthly: -5, msrp: 1 }]) { const r = gradeOffer(cleanOffer(o)); ok("no NaN: " + JSON.stringify(o), !/NaN|undefined|Infinity/.test(JSON.stringify(r))); deriveOffer(o); }
// 6. The dealer sheet that came back "incomplete" on December 28: a discount off a made-up price, nine loan payments and three leases.
{ const options = []; for (const [t, a, r] of [[72, 1.99, [866, 851, 836]], [60, 0.9, [1001, 984, 967]], [48, 0.9, [1246, 1225, 1203]]]) r.forEach((m, i) => options.push({ kind: "loan", term: t, apr: a, down: 2000 + i * 1000, monthly: m })); [718, 690, 662].forEach((m, i) => options.push({ kind: "lease", term: 39, miles: 10000, down: 3000 + i * 1000, monthly: m }));
  const sheet = { type: "buy", used: true, odometer: 10016, selling: 67910, discount: 10000, doc_fee: 899, tax_amt: 1764.27, other_fees: 113, term: 39, monthly: 718, options }, base = { market: { base: { name: "2026 BMW X3 30 xDrive", msrp: 52650 } } }, r = gradeOffer(cleanOffer(sheet), base), S = r.options.say.map((x) => x[1]).join(" ");
  ok("the discounted price is used", r.metrics.otd === 60686 && deriveOffer(sheet).offer.selling === 57910); ok("a lease payment never joins a loan", deriveOffer(cleanOffer(sheet)).offer.monthly !== 718); ok("nothing is called missing", !r.missing.length && !r.incomplete);
  const I = (t) => r.options.loans.find((x) => x.term === t && x.down === 2000).interest; ok("interest per term", I(72) === 3666 && I(60) === 1374 && I(48) === 1122); ok("the long loan's extra cost is said", /adds \$2,292 in interest/.test(S)); ok("money down on a lease is flagged", /totaled or stolen/.test(S)); ok("$0 down lease worked out", r.options.zero === 802); ok("payments checked", /recalculated all 9/.test(S));
  ok("a used car priced above a new one isn't a B", "CDF".includes(r.grade) && said(r, /brand-new/)); const L = gradeOffer(cleanOffer({ ...sheet, type: "lease" })); ok("the lease side grades too", L.grade && L.metrics.total === 31002);
  ok("edits win over the sheet", gradeOffer({ ...deriveOffer(cleanOffer(sheet)).offer, monthly: 1100, term: 60 }).options.loans.some((x) => x.monthly === 1100)); ok("padded payments are caught", /Something may be packed in/.test(gradeOffer(cleanOffer({ ...sheet, options: options.map((x) => ({ ...x, monthly: x.monthly + 40 })) })).options.say.map((x) => x[1]).join(" ")));
  const u = (mid) => gradeOffer(cleanOffer(sheet), { market: { used: { n: 9, mid, low: mid - 4000, high: mid + 5000, miles: 9000, name: "x" } } }).score; ok("dearer than similar cars scores lower", u(60000) > u(56000) && u(56000) > u(50000)); const l = gradeOffer(cleanOffer(sheet), { market: { listed: 55900 } }); ok("the online price is caught", said(l, /listed online for \$55,900/));
  { const q = gradeOffer(cleanOffer(sheet), { market: { listed: 58876, used: { n: 40, mid: 49819, low: 39449, high: 59702, miles: 7600, name: "x" } } }); ok("a made-up discount is called out", said(q, /about \$966 off, not \$10,000/) && /above similar/.test(q.verdict) && !said(q, /You were quoted/)); }
  ok("only a payment still says something", gradeOffer({ type: "lease", monthly: 500 }).grade && gradeOffer({ type: "buy", monthly: 700, term: 72, apr: 7, selling: 38000 }).grade); }
// 7. The first real quote, December 29: tax rolled into the payment, a rebate, and $449 in fees left out of it.
{ const q = { type: "lease", msrp: 48995, selling: 45995, discount: 3000, term: 36, miles: 10000, monthly: 628.13, das: 0, mf: 0.00207, residual_amt: 31356.8, acq_fee: 895, doc_fee: 175, rebates: 1000, adj_cap: 49501.29, tax_amt: 2161.86, tax_rate: 8.875, tax_in_monthly: false }, r = gradeOffer(q);
  ok("tax is taken out before comparing", Math.abs(r.metrics.beforeTax - 563.6) < 0.1 && r.metrics.onePct === 1.15); ok("fees left out of the payment", r.metrics.notInPayment === 449 && !said(r, /payment matches/)); ok("a rebate alone explains the gap", said(gradeOffer({ ...q, adj_cap: 49051.86 }), /once the \$1,000 rebate/)); }
console.log("ok", n, "grader checks");
