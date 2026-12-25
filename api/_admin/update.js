// POST /api/admin/update — operator changes a request's status or notes. Body: { table: "requests"|"spec_requests", id, status?, notes? }
import { change, search, book } from "../_finder.js";
import { handle, send, readJson, db, isAdmin } from "../_lib.js";

const STATUS = {
  requests: ["new", "reviewing", "outreach", "comparing", "negotiating", "delivered", "closed"],
  spec_requests: ["new", "searching", "sent", "closed"],
  grade_requests: ["new", "reviewed", "closed"]
};
export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  const b = await readJson(req);
  if (!STATUS[b.table] || !/^[0-9a-f-]{36}$/.test(b.id || "")) return send(res, 400, { error: "Bad table or id" });
  const patch = {};
  if (b.status !== undefined) { if (!STATUS[b.table].includes(b.status)) return send(res, 400, { error: "Bad status" }); patch.status = b.status; }
  if (b.notes !== undefined) patch.notes = String(b.notes).slice(0, 5000);
  if (b.user_note !== undefined && b.table === "requests") patch.user_note = String(b.user_note).slice(0, 2000);
  if (b.is_test !== undefined) patch.is_test = b.is_test === true;
  if (b.minutes !== undefined && b.table !== "grade_requests") patch.minutes = b.minutes === "" || b.minutes === null ? null : Math.max(0, Math.min(100000, parseInt(b.minutes, 10) || 0));
  if (b.table === "spec_requests" && b.run) {
    const at = `spec_requests?id=eq.${b.id}`, [row] = await db(at + "&select=*"); if (!row) return send(res, 404, { error: "Not found" });
    const out = await search(row, async (v) => { const results = typeof v === "function" ? v(book((await db(at + "&select=results"))[0])) : v; const [r] = await db(at, { method: "PATCH", body: { results }, prefer: "return=representation" }); return r; });
    return send(res, 200, { ok: true, row: out });
  }
  if (b.table === "spec_requests" && (b.match || b.matches || b.match_delete || b.list_note !== undefined)) {
    const [row] = await db(`spec_requests?id=eq.${b.id}&select=results`), c = change(row, b);
    if (c.error) return send(res, 400, { error: c.error });
    patch.results = c.results;
  }
  if (!Object.keys(patch).length) return send(res, 400, { error: "Nothing to change" });
  const [row] = await db(`${b.table}?id=eq.${b.id}`, { method: "PATCH", body: patch, prefer: "return=representation" });
  send(res, 200, { ok: true, row });
});
