// POST /api/admin/notify — emails the user a link to their request page. Body: { request_id, message? }
import { handle, send, readJson, db, isAdmin, viewUrl, env } from "../_lib.js";
import { sendOps } from "../_mail.js";

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  const b = await readJson(req);
  if (!/^[0-9a-f-]{36}$/.test(b.request_id || "")) return send(res, 400, { error: "Bad request id" });
  const [r] = await db(`requests?id=eq.${b.request_id}&select=id,name,email,cars`);
  if (!r) return send(res, 404, { error: "Not found" });
  const msg = String(b.message || "").trim().slice(0, 2000);
  const ok = await sendOps({
    to: r.email, replyTo: env("OPS_REPLY_TO", false) || undefined,
    subject: String(b.subject || "").trim().slice(0, 120) || "Update on your car request — Spec Scout",
    text: `Hi ${String(r.name).split(" ")[0]},\n\n${msg || "There's an update on your request."}\n\nSee every dealer, offer and grade here:\n${viewUrl(r.id)}\n\nReply to this email with any questions.\n\nSpec Scout`
  });
  if (!ok) return send(res, 502, { error: "Email didn't send. Is deals@ connected on this page?" });
  send(res, 200, { ok: true });
});
