// GET /api/admin/list — latest quote requests and spec-match requests for the operator page (/admin/).
import { handle, send, db, isAdmin } from "../_lib.js";

export default handle(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET" });
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  const [quotes, specs, grants] = await Promise.all([
    db("requests?select=*&order=created_at.desc&limit=200"),
    db("spec_requests?select=*&order=created_at.desc&limit=200"),
    db("gmail_grants?select=request_id,google_email,revoked,created_at")
  ]);
  const g = Object.fromEntries(grants.map((x) => [x.request_id, x]));
  send(res, 200, { quotes: quotes.map((q) => ({ ...q, gmail: g[q.id] || null })), specs });
});
