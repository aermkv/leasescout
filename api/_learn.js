// Step one of every dealer reply: work out what it means and save it. Step two (writing the answer) starts from this, and so do later emails,
// other dealers in the same search, and other shoppers looking at the same model. Lessons are totals and medians; nobody else's words or name leave their search.
import { middle } from "../assets/js/stats.js";
const TOPICS = { color: "Color", trim: "Trim or model year", options: "Options or packages", msrp: "MSRP or stock number", credit: "Credit", ownership: "Brands owned now", trade_in: "Trade-in", timing: "When they'll buy", location: "ZIP or address", phone: "Phone number", down_payment: "Money down", terms: "Term or miles", other: "Something else" };
const TACTICS = { visit_push: "Pushes for a visit", call_push: "Pushes for a call", payment_only: "Gives only a payment", credit_app: "Wants a credit application first", addons: "Includes add-ons", urgency: "Uses a deadline", other_car: "Steers to a different car" };
const S = (d) => ({ type: "array", items: { type: "string" }, description: d });
export const ANALYSIS = {
  topics: { type: "array", items: { type: "string", enum: Object.keys(TOPICS) }, description: "What they asked the shopper about" },
  ignored: S("Things the shopper asked for that this email doesn't give, in two to four words each"),
  tactics: { type: "array", items: { type: "string", enum: Object.keys(TACTICS) } },
  alternatives: S("Other cars, model years or terms they say they have, one short phrase each"),
  promises: S("Things they commit to in the text that add to or override the attached sheets, like '$0 collected at signing even though the sheet shows a balance'"),
  flexibility: { type: "string", enum: ["open", "firm", "unknown"], description: "open: they say or clearly imply the price can move. firm: they say it can't." },
  car_facts: S("General facts they state about this model's trims, model years, options or manufacturer rebates that would be true at any dealer. Nothing about people. Empty if none.")
};
const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n), list = (v, n, k) => (Array.isArray(v) ? v : []).map((x) => str(x, n)).filter(Boolean).slice(0, k), only = (v, o) => [...new Set((Array.isArray(v) ? v : []).filter((x) => o[x]))];
const cash = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
export function analyze(x, { at, sent, offer, grade, missing = [] }) {
  const m = (grade || {}).metrics || {}, a = { at, kind: x.kind, said: str(x.summary, 300), topics: only(x.topics, TOPICS), tactics: only(x.tactics, TACTICS), ignored: list(x.ignored, 50, 5), alt: list(x.alternatives, 90, 3), flex: ["open", "firm"].includes(x.flexibility) ? x.flexibility : "", facts: list(x.car_facts, 200, 4), asks: list(x.asks, 140, 5), promises: list(x.promises, 160, 4), v: 3, hours: sent ? Math.round((new Date(at) - new Date(sent)) / 36e5) : null };
  if (offer) a.quote = Object.fromEntries(Object.entries({ off: m.discount, mf: offer.mf, doc: offer.doc_fee, addons: offer.addons, left: m.notInPayment, grade: (grade || {}).grade }).filter(([, v]) => v != null));
  a.next = x.kind === "declined" || x.kind === "auto_reply" ? "none" : !offer ? (x.kind === "visit_only" || a.tactics.some((t) => ["visit_push", "call_push", "credit_app"].includes(t)) ? "numbers_first" : "answer") : missing.length > 1 ? "fill_gaps" : "negotiate"; a.missing = missing; return a;
}
// The newest email, plus every promise made so far. A "just checking in" after a quote hasn't left anything out.
export const latest = (o) => {
  const l = ((o || {}).agent || {}).read || [], a = l.at(-1); if (!a) return null; const late = !!(o.offer && !a.quote && l.some((x) => x.quote));
  return { ...a, promises: [...new Set(l.flatMap((x) => x.promises || []))].slice(-4), ...(late ? { ignored: [], alt: a.alt && a.alt.length ? a.alt : [...l].reverse().find((x) => x.quote).alt || [], next: a.next === "none" ? "none" : "negotiate" } : {}) };
};
// What the writer is told about the email it is answering.
export const brief = (a) => !a ? "" : [a.ignored.length && `They skipped: ${a.ignored.join(", ")}. Ask again for what matters most.`, a.alt.length && `They also mentioned: ${a.alt.join("; ")}`, (a.promises || []).length && `They already promised in writing: ${a.promises.join("; ")}. Don't ask about these again; you can ask for them to appear on the final sheet.`, a.flex === "open" && "They sound willing to move on price.", a.flex === "firm" && "They say the price is firm, so ask about fees, rebates and the rate instead of repeating the price request.",
  a.next === "numbers_first" && "They want a visit, call or application before giving numbers. Say you'll come in once the numbers are in writing, and make it easy: ask for just the selling price, the rate and the total due at signing.", a.tactics.includes("payment_only") && "They gave only a payment. Ask what price and rate it's based on.", a.tactics.includes("urgency") && "They mention a deadline. Don't react to it."].filter(Boolean).join("\n");
// What the shopper sees above the reply.
const PLAN = { numbers_first: "We're asking for the numbers in writing before any visit or call.", answer: "We're answering their questions and asking for the itemized quote.", fill_gaps: "We're asking for the missing numbers so the offer can be compared.", negotiate: "We're asking for a better deal.", none: "" };
export const forShopper = (a) => !a ? null : { said: a.said, noticed: [...(a.promises || []).slice(0, 2).map((p) => `Promised: ${p.replace(/[.\s]+$/, "")}.`), a.ignored.length && a.next !== "none" && `Left out: ${a.ignored.join(", ")}.`, a.alt.length && `Also offered: ${a.alt.join("; ")}.`, a.flex === "open" && "Sounds open to moving on price.", a.flex === "firm" && "Says the price is firm.", ...a.tactics.map((t) => TACTICS[t] + ".")].filter(Boolean).slice(0, 5), plan: PLAN[a.next] || "" };
// Everyone else's quotes on this model, and this dealer's own habits.
export function lessons(offers, { make, model, type, site, skip }) {
  const name = `${make} ${model}`.toLowerCase(), l = offers.filter((o) => o.request_id !== skip), disc = (x) => (x && x.msrp > 0 && x.selling > 0 && !x.used ? ((x.msrp - x.selling) / x.msrp) * 100 : null);
  const same = l.filter((o) => o.offer && (o.offer.type || "lease") === type && ` ${String(o.car).toLowerCase()} `.includes(` ${name} `)).map((o) => disc(o.offer)).filter((x) => x != null && x > -5 && x < 30), here = site ? l.filter((o) => o.website === site) : [];
  const moved = here.map((o) => (o.first_offer && o.offer ? disc(o.offer) - disc(o.first_offer) : null)).filter((x) => x != null), doc = here.map((o) => (o.offer || {}).doc_fee).filter((x) => x != null);
  return { n: same.length, off: same.length >= 3 ? Math.round(middle(same) * 10) / 10 : null, best: same.length >= 3 ? Math.round(Math.max(...same) * 10) / 10 : null, moved: moved.length >= 2 ? Math.round(middle(moved) * 10) / 10 : null, doc: doc.length ? Math.round(middle(doc)) : null };
}
// How far to push, from what others really got. A private guide: the email never mentions other shoppers.
export function target(o, k = {}) {
  const x = o.offer || {}, g = o.grade || { metrics: {} }, msrp = Number(x.msrp) || 0, off = msrp - (Number(x.selling) || 0), pct = (g.metrics || {}).discount, top = Math.max(10, Math.min(16, k.best || 0)); if (x.used || !msrp || !x.selling || pct == null || pct < 0 || pct >= top) return "";
  const step = Math.max(500, msrp * 0.02), goal = k.off != null && k.off > pct ? Math.max(off + step, (msrp * Math.min(k.off + 1, k.best)) / 100) : off + step, next = Math.round(goal / 500) * 500, m = x.type !== "buy" && x.term > 0 ? 1 / x.term + (Number(x.mf) || 0) : 0; return next > off ? `Ask for ${cash(next)} off MSRP instead of ${cash(off)}${m ? `. That would lower the payment by about ${cash((next - off) * m)} a month` : ""}.` : "";
}
// Totals for the operator.
export function habits(offers) {
  const reads = offers.flatMap((o) => ((o.agent || {}).read || []).filter((a) => a.kind !== "auto_reply")), n = reads.length, top = (k, names) => Object.entries(reads.flatMap((a) => a[k] || []).reduce((c, t) => ((c[t] = (c[t] || 0) + 1), c), {})).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t, c]) => ({ label: names[t] || t, n: c, pct: Math.round((c / n) * 100) }));
  return { n, topics: top("topics", TOPICS), tactics: top("tactics", TACTICS), ignored: Object.entries(reads.flatMap((a) => a.ignored || []).reduce((c, t) => ((c[t.toLowerCase()] = (c[t.toLowerCase()] || 0) + 1), c), {})).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, c]) => ({ label, n: c, pct: Math.round((c / n) * 100) })) };
}
