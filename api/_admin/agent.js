// /api/admin/agent — the operator's side of the dealer agent. GET lists emails; POST discards a draft, pauses all sending, or runs a check now. Shoppers approve their own emails, on their page.
// /api/admin/tick — the same check, called every 5 minutes by the database with its own secret (supabase/2026-12-26-agent.sql).
import crypto from "node:crypto";
import { handle, send, readJson, db, isAdmin } from "../_lib.js";
import { tick, prepare, needsForm, formFor, formSent } from "../_agent.js";
import { READ_SCOPE } from "../_gmail.js";
import { isTest } from "../../assets/js/stats.js";
const uuid = /^[0-9a-f-]{36}$/;
export default handle(async (req, res) => {
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  if (req.method === "GET") {
    try {
      const [messages, set] = await Promise.all([db("agent_messages?select=*&order=created_at.asc&limit=2000"), db("ops_settings?key=in.(ops_gmail,tick_lock,agent_pause)&select=key,value,updated_at")]), g = set.find((s) => s.key === "ops_gmail"), t = set.find((s) => s.key === "tick_lock"); let last = null; try { last = JSON.parse(t.value).at || null; } catch { /* never ran, or running now */ }
      const agreed = (await db("requests?status=neq.closed&select=*&order=created_at.desc&limit=200")).filter((r) => (r.consent || {}).forms && !isTest(r)), wait = agreed.length ? await db(`offers?request_id=in.(${agreed.map((r) => r.id).join(",")})&select=*`) : [], forms = agreed.map((r) => ({ id: r.id, name: r.name, list: wait.filter((o) => o.request_id === r.id && needsForm(o)).map((o) => formFor(r, o)).filter((f) => !f.looking) })).filter((x) => x.list.length);
      return send(res, 200, { ready: true, forms, messages, paused: set.some((s) => s.key === "agent_pause" && s.value === "1"), canRead: !!g && String(JSON.parse(g.value).scope || "").includes(READ_SCOPE), last, running: !!t && t.value === "busy" });
    } catch { return send(res, 200, { ready: false, messages: [] }); }
  }
  if (req.method !== "POST") return send(res, 405, { error: "Use GET or POST" });
  const b = await readJson(req);
  if (typeof b.pause === "boolean") { await db("ops_settings?on_conflict=key", { method: "POST", prefer: "resolution=merge-duplicates", body: { key: "agent_pause", value: b.pause ? "1" : "0", updated_at: new Date().toISOString() } }); return send(res, 200, { paused: b.pause }); }
  if (uuid.test(b.formSent || "")) { const [o] = await db(`offers?id=eq.${b.formSent}&select=request_id`), [r] = o ? await db(`requests?id=eq.${o.request_id}&select=*`) : []; if (!r || !(r.consent || {}).forms) return send(res, 404, { error: "Not found" }); const x = await formSent(r, b.formSent); return send(res, x.error ? 400 : 200, x); }
  if (uuid.test(b.discard || "")) { await db(`agent_messages?id=eq.${b.discard}&status=eq.draft`, { method: "PATCH", body: { status: "discarded" } }); return send(res, 200, { ok: true }); }
  if (uuid.test(b.find || "")) { const [r] = await db(`requests?id=eq.${b.find}&select=*`); if (!r) return send(res, 404, { error: "Not found" }); if (r.agent && r.agent.state === "finding" && Date.now() - new Date(r.agent.at) < 3e5) return send(res, 409, { error: "Already looking" }); return send(res, 200, { drafts: await prepare(r) }); }
  if (b.run) return send(res, 200, await tick());
  send(res, 400, { error: "Nothing to do" });
});
export const tickRoute = handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const [row] = await db("ops_settings?key=eq.tick_secret&select=value"), a = Buffer.from(String((row && row.value) || "")), b = Buffer.from(String(req.headers["x-tick"] || ""));
  if (a.length < 32 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return send(res, 401, { error: "Unauthorized" });
  send(res, 200, await tick());
});
