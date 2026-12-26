// POST /api/admin/ops-connect — returns the Google consent URL for connecting the operator inbox (deals@) to send alerts.
// GET  /api/admin/ops-connect — reports whether it's connected.
import { handle, send, sign, env, siteUrl, GMAIL_SCOPE, db, isAdmin, googleApp } from "../_lib.js";
import { READ_SCOPE } from "../_gmail.js";

export default handle(async (req, res) => {
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  if (req.method === "GET") {
    const [row] = await db("ops_settings?key=eq.ops_gmail&select=value,updated_at");
    return send(res, 200, row ? { connected: true, email: JSON.parse(row.value).email, app: JSON.parse(row.value).app || "main", since: row.updated_at } : { connected: false });
  }
  const nonce = String(Date.now());
  const q = new URLSearchParams({
    client_id: googleApp("ops").id, redirect_uri: `${siteUrl()}/api/google/callback`, response_type: "code",
    scope: ["openid", "email", GMAIL_SCOPE, READ_SCOPE].join(" "), access_type: "offline", prompt: "consent",
    state: `ops-${nonce}.${sign("ops-" + nonce)}`, login_hint: env("OPS_REPLY_TO", false) || ""
  });
  send(res, 200, { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
});
