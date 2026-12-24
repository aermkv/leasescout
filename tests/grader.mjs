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
for (const k of ["msrp", "das"]) { const r = g(without(lease, k)); ok(`${k} missing is flagged and capped`, r.incomplete && r.score <= 74); }
ok("no out-the-door price is flagged", g(without(buy, "otd")).incomplete);
{ const r = g(without(without(lease, "mf"), "residual_pct")); ok("missing rate is flagged and asked for", said(r, /money factor/i) && r.asks.some((a) => /money factor/i.test(a)) && r.score < g(lease).score); }

// 4. Common tricks are caught.
ok("add-ons called out", said(g(lease, { addons: 895, addon_names: "Ceramic coating" }), /Ceramic coating/));
ok("marked-up money factor", g(lease, { base_mf: 0.0016 }).findings.some(([l, t]) => l === "bad" && /base/.test(t)));
ok("payment higher than its own numbers", said(g(lease, { monthly: 850 }), /higher than its own numbers|less than quoted/));
ok("dealer rate above pre-approval", g(buy, { apr: 8.9, preapproved_apr: 5.9, term: 60 }).findings.some(([l]) => l === "bad"));
ok("loan payment padded", said(g(buy, { apr: 6, term: 60, monthly: 1100 }), /more than these numbers explain/));

// 5. Input from outside is cleaned, and odd input never crashes it.
{ const c = cleanOffer({ type: "x", monthly: "$689.50", evil: "<script>", msrp: "60,000", addon_names: "a".repeat(999) }); ok("clean", c.type === "lease" && c.monthly === 689.5 && c.msrp === 60000 && !("evil" in c) && c.addon_names.length === 200); }
for (const o of [{}, { type: "buy" }, { type: "lease", monthly: 0 }, { type: "lease", monthly: 500, term: 0, msrp: 0 }, { type: "lease", monthly: -5, msrp: 1 }]) { const r = gradeOffer(cleanOffer(o)); ok("no NaN: " + JSON.stringify(o), !/NaN|undefined|Infinity/.test(JSON.stringify(r))); deriveOffer(o); }
console.log("ok", n, "grader checks");
