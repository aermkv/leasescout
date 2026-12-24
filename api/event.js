// POST /api/event — anonymous step counts ({ v, step, src, test }) and corrections to an AI-read offer ({ read, token, fixes, ok }).
// No cookies, names, emails or addresses. Never fails loudly: a lost count must not get in anyone's way.
import { handle, readJson, db, verify, siteUrl } from "./_lib.js";
import { cleanOffer } from "../assets/js/grade.js";

export const STEPS = ["visit", "home", "start", "start:cars", "start:specs", "start:area", "start:send", "start:sent", "grade", "grade:read", "grade:result", "grade:example", "grade:share", "find", "find:sent"];
export const READ = ["msrp", "selling", "monthly", "das", "term", "miles", "payments", "mf", "apr", "residual_pct", "residual_amt", "acq_fee", "doc_fee", "addons", "rebates", "tax_rate", "otd", "down", "trade_value", "first_in_das", "tax_in_monthly"];
const done = (res) => { res.statusCode = 204; res.setHeader("cache-control", "no-store"); res.end(); };

export default handle(async (req, res) => {
  if (req.method !== "POST") return done(res);
  const from = req.headers.origin; if (from && from.replace(/\/$/, "") !== siteUrl()) return done(res);
  const b = await readJson(req, 4096);
  try {
    if (b.read) {
      if (!/^[0-9a-f-]{36}$/.test(b.read) || !verify("read:" + b.read, b.token)) return done(res);
      const [row] = await db(`grade_requests?id=eq.${b.read}&select=offer,corrections`); if (!row) return done(res);
      if (row.corrections && row.corrections.ok) return done(res);   // confirmed: later edits are someone trying out numbers
      const was = row.offer || {}, now = cleanOffer({ type: was.type, ...b.fixes }), fixes = {}, added = [], final = {};
      for (const k of READ) {
        if (!b.fixes || !(k in b.fixes)) continue;
        const a = k === "mf" ? was.mf ?? was.apr : was[k], z = now[k];
        if (a === z) continue;
        final[k] = z ?? null;
        if (a === undefined) { if (z !== undefined) added.push(k); } else fixes[k] = { from: a, to: z ?? null };
      }
      await db(`grade_requests?id=eq.${b.read}`, { method: "PATCH", body: { corrections: { ...(row.corrections || {}), ok: b.ok === true, fixes, added, final, car: b.car === true, at: new Date().toISOString() } } });
    } else if (STEPS.includes(b.step) && /^[a-z0-9]{12,32}$/.test(b.v || "")) {
      await db("events?on_conflict=visit,step", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal",
        body: { visit: b.v, step: b.step, src: String(b.src || "direct").replace(/[^\w./-]/g, "").slice(0, 80) || "direct", is_test: b.test === true } });
    }
  } catch (e) { console.error("event", e.message); }
  done(res);
});
