// POST /api/admin/send — sends one dealer email from a user's connected Gmail. Operator use only (x-admin-key).
// Body: { requestId, to, cc?, subject, text, replyTo?, inReplyTo?, references?, threadId? }
// replyTo defaults to OPS_REPLY_TO so dealer replies reach the operator inbox; the user is cc'd by default.
import { handle, send, readJson, db, decrypt, env } from "../_lib.js";
import crypto from "node:crypto";

const clean = (s) => String(s || "").replace(/[\r\n]+/g, " ").trim();
const encWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const k = Buffer.from(String(req.headers["x-admin-key"] || "")), want = Buffer.from(env("ADMIN_KEY"));
  if (k.length !== want.length || !crypto.timingSafeEqual(k, want)) return send(res, 401, { error: "Unauthorized" });

  const b = await readJson(req);
  if (!b.requestId || !b.to || !b.subject || !b.text) return send(res, 400, { error: "requestId, to, subject and text are required" });
  const [grant] = await db(`gmail_grants?request_id=eq.${encodeURIComponent(b.requestId)}&revoked=eq.false&select=*`);
  const [reqRow] = await db(`requests?id=eq.${encodeURIComponent(b.requestId)}&select=name,email`);
  if (!grant || !reqRow) return send(res, 404, { error: "No connected Gmail for this request" });

  const t = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), refresh_token: decrypt(grant.refresh_token_enc), grant_type: "refresh_token" })
  });
  const tok = await t.json();
  if (!t.ok) {
    if (tok.error === "invalid_grant") await db(`gmail_grants?request_id=eq.${encodeURIComponent(b.requestId)}`, { method: "PATCH", body: { revoked: true } });
    return send(res, 409, { error: `Gmail access is no longer valid (${tok.error}). Ask the user to reconnect, or send from the Lease Scout inbox.` });
  }

  const from = `${encWord(clean(reqRow.name))} <${grant.google_email}>`;
  const cc = b.cc === undefined ? reqRow.email : b.cc;
  const headers = [
    `From: ${from}`, `To: ${clean(b.to)}`, cc ? `Cc: ${clean(cc)}` : "",
    `Reply-To: ${clean(b.replyTo || env("OPS_REPLY_TO", false) || grant.google_email)}`,
    `Subject: ${encWord(clean(b.subject))}`,
    b.inReplyTo ? `In-Reply-To: ${clean(b.inReplyTo)}` : "", b.references ? `References: ${clean(b.references)}` : "",
    "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64"
  ].filter(Boolean).join("\r\n");
  const raw = Buffer.from(`${headers}\r\n\r\n${Buffer.from(String(b.text)).toString("base64").replace(/.{76}/g, "$&\r\n")}`).toString("base64url");

  const s = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST", headers: { authorization: `Bearer ${tok.access_token}`, "content-type": "application/json" },
    body: JSON.stringify({ raw, ...(b.threadId ? { threadId: b.threadId } : {}) })
  });
  const out = await s.json();
  if (!s.ok) return send(res, 502, { error: `Gmail refused the message: ${out.error && out.error.message}` });
  await db("sent_messages", { method: "POST", body: { request_id: b.requestId, gmail_id: out.id, thread_id: out.threadId, to_addr: clean(b.to), subject: clean(b.subject) } });
  send(res, 200, { id: out.id, threadId: out.threadId });
});
