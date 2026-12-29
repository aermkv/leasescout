// GET /api/admin/list — latest quote requests and spec-match requests for the operator page (/admin/).
import { handle, send, db, isAdmin, viewUrl } from "../_lib.js";
import { habits } from "../_learn.js";
import { isTest } from "../../assets/js/stats.js";

export default handle(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET" });
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  const opt = (p) => db(p).catch(() => []);   // tables added Dec 20 may not exist yet
  const [quotes, specs, grants, offers, grades, funnel] = await Promise.all([
    db("requests?select=*&order=created_at.desc&limit=200"),
    db("spec_requests?select=*&order=created_at.desc&limit=200"),
    db("gmail_grants?select=request_id,google_email,revoked,created_at"),
    opt("offers?select=*&order=created_at.asc&limit=2000"),
    opt("grade_requests?select=*&order=created_at.desc&limit=200"),
    db("event_counts?select=*&order=n.desc&limit=1000").catch(() => null)   // null until the Dec 24 SQL has been run
  ]);
  const g = Object.fromEntries(grants.map((x) => [x.request_id, x]));
  const byReq = {}; for (const o of offers) (byReq[o.request_id] = byReq[o.request_id] || []).push(o);
  send(res, 200, { quotes: quotes.map((q) => ({ ...q, gmail: g[q.id] || null, offers: byReq[q.id] || [], view: viewUrl(q.id) })), specs: specs.map((s) => ({ ...s, view: viewUrl(s.id) })), grades, funnel, habits: habits(quotes.filter((q) => !isTest(q)).flatMap((q) => byReq[q.id] || [])) });
});
