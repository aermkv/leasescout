// The operator's numbers, worked out from the request, offer and grader lists. Tests are left out.
import { gradeOffer } from "./grade.js";
export const isTest = (r) => r.is_test === true || (r.is_test == null && /^test\b/i.test(String(r.name || "")));
export const middle = (a) => { const s = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const hours = (a, b) => (a && b ? (new Date(b) - new Date(a)) / 36e5 : null);
const rank = (o) => { const m = o ? gradeOffer(o, null).metrics : {}; return o && o.type === "buy" ? m.otd ?? null : m.effective ?? null; };
const share = (n, of) => (of ? Math.round((n / of) * 100) : null);

export function stats({ quotes = [], grades = [], funnel }) {
  const real = quotes.filter((q) => !isTest(q)), offers = real.flatMap((q) => (q.offers || []).map((o) => ({ ...o, asked: q.created_at })));
  // Steps
  const at = (s, src) => (funnel || []).filter((r) => r.step === s && (!src || r.src === src)).reduce((n, r) => n + r.n, 0);
  const path = (steps) => steps.map(([s, label]) => ({ label, n: at(s), pct: share(at(s), at(steps[0][0])) }));
  const paths = [
    { title: "Quote request", rows: path([["start", "Opened the form"], ["start:cars", "Lease or buy chosen"], ["start:specs", "Cars chosen"], ["start:area", "Features done"], ["start:send", "Terms and area done"], ["start:sent", "Sent"]]) },
    { title: "Grader", rows: path([["grade", "Opened the grader"], ["grade:result", "Got a grade"], ["grade:read", "Used an upload or paste"], ["grade:example", "Looked at the example"], ["grade:share", "Shared"]]) },
    { title: "Car finder", rows: path([["find", "Opened the finder"], ["find:sent", "Sent"]]) }
  ];
  const sources = [...new Set((funnel || []).map((r) => r.src))].map((src) => ({ src, visits: at("visit", src), sent: at("start:sent", src), graded: at("grade:result", src) })).sort((a, b) => b.visits - a.visits).slice(0, 12);
  // Reading accuracy: only uploads somebody actually checked
  const reads = grades.filter((g) => g.source === "ai-read" && !isTest(g)), checked = reads.filter((g) => g.corrections && (g.corrections.ok || Object.keys(g.corrections.fixes || {}).length));
  const wrong = {}; let fields = 0, fixes = 0, missed = 0;
  for (const g of checked) {
    const c = g.corrections; fields += (c.read || []).length; missed += (c.added || []).length;
    for (const k of Object.keys(c.fixes || {})) if ((c.read || []).includes(k) || k === "mf") { fixes++; wrong[k] = (wrong[k] || 0) + 1; }
  }
  const reading = { reads: reads.length, checked: checked.length, fields, fixes, missed, accuracy: fields ? Math.round((1 - fixes / fields) * 1000) / 10 : null, wrong: Object.entries(wrong).sort((a, b) => b[1] - a[1]) };
  // Dealer emails: only dealers whose sender or voice was drawn at random count in a comparison
  const group = (k, names) => names.map(([v, label]) => {
    const s = offers.filter((o) => o[k] === v && o.sent_at && String(o.split || "").split(",").includes(k)), r = s.filter((o) => o.replied_at), q = s.filter((o) => o.quoted_at);
    return { label, sent: s.length, replied: r.length, replyPct: share(r.length, s.length), quoted: q.length, quotePct: share(q.length, s.length), replyHours: middle(r.map((o) => hours(o.sent_at, o.replied_at))) };
  });
  const senders = group("sender", [["scout", "Spec Scout inbox"], ["gmail", "User's Gmail"]]), voices = group("voice", [["brief", "Brief"], ["friendly", "Friendly"], ["business", "Businesslike"]]);
  // The service itself
  const started = real.filter((q) => (q.offers || []).some((o) => o.sent_at)), quoted = started.map((q) => (q.offers || []).filter((o) => o.quoted_at));
  const moves = offers.filter((o) => o.offer && o.first_offer).map((o) => { const a = rank(o.first_offer), b = rank(o.offer); return a && b ? { type: o.offer.type, by: a - b } : null; }).filter(Boolean);
  const service = {
    requests: real.length, tests: quotes.length - real.length, started: started.length, dealers: offers.filter((o) => o.sent_at).length,
    quotesEach: middle(quoted.map((l) => l.length)),
    firstQuote: middle(quoted.map((l, i) => l.length ? hours(started[i].created_at, l.map((o) => o.quoted_at).sort()[0]) : null)),
    minutes: middle(real.map((q) => q.minutes)), timed: real.filter((q) => q.minutes != null).length,
    leaseMove: middle(moves.filter((m) => m.type !== "buy").map((m) => m.by)), buyMove: middle(moves.filter((m) => m.type === "buy").map((m) => m.by)), moves: moves.length
  };
  return { paths, sources, reading, senders, voices, service };
}
