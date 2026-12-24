// POST /api/admin/notify — emails the user a link to their request page. Body: { request_id, message? }
import { handle, send, readJson, db, isAdmin, viewUrl, env } from "../_lib.js";
import { sendOps } from "../_mail.js";
import { book, publish } from "../_finder.js";

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  const b = await readJson(req);
  if (!/^[0-9a-f-]{36}$/.test(b.request_id || "")) return send(res, 400, { error: "Bad request id" });
  if (b.table === "spec_requests") {   // the finder: put the list on their page, then email the link (never the list itself)
    const [s] = await db(`spec_requests?id=eq.${b.request_id}&select=*`); if (!s) return send(res, 404, { error: "Not found" });
    const live = book(s).list.filter((m) => !m.gone), first = !book(s).published_at, car = `${s.make} ${s.model}`, note = String(b.message || "").trim().slice(0, 2000);
    if (!live.length) return send(res, 400, { error: "Add at least one car first." });
    const [row] = await db(`spec_requests?id=eq.${s.id}`, { method: "PATCH", body: { results: publish(s), ...(["new", "searching"].includes(s.status) ? { status: "sent" } : {}) }, prefer: "return=representation" });
    const sent = await sendOps({ to: s.email, replyTo: env("OPS_REPLY_TO", false) || undefined, subject: first ? `Your ${car} list is ready — Spec Scout` : `Your ${car} list has been updated — Spec Scout`,
      text: `Hi ${String(s.name).split(" ")[0]},\n\n${note || (first ? `We found ${live.length} ${car}${live.length > 1 ? "s" : ""} worth a look.` : `There's something new on your ${car} list.`)}\n\nSee prices, what we checked on each car, and tell us which ones you like:\n${viewUrl(s.id)}\n\nCars sell quickly, so it's worth looking soon. Reply to this email with any questions.\n\nSpec Scout` });
    return send(res, sent ? 200 : 502, sent ? { ok: true, row } : { error: "The list is on their page, but the email didn't send. Is deals@ connected on this page?", row });
  }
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
