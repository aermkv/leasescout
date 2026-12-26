// GET /api/google/callback — exchanges Google's code for tokens, stores the refresh token encrypted, returns to the form.
import { handle, verify, env, siteUrl, GMAIL_SCOPE, db, encrypt, googleApp } from "../_lib.js";

const back = (res, status) => { res.statusCode = 302; res.setHeader("location", `${siteUrl()}/start/?google=${status}`); res.end(); };

export default handle(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const [rid, t] = String(u.searchParams.get("state") || "").split(".");
  if (u.searchParams.get("error") || !rid || !verify(rid, t)) return back(res, "error");

  const app = googleApp(rid.startsWith("ops-") ? "ops" : "main");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: u.searchParams.get("code") || "",
      client_id: app.id,
      client_secret: app.secret,
      redirect_uri: `${siteUrl()}/api/google/callback`,
      grant_type: "authorization_code"
    })
  });
  const tok = await r.json();
  if (!r.ok || !tok.refresh_token || !String(tok.scope || "").includes(GMAIL_SCOPE)) { console.error("google token", r.status, tok.error); return back(res, "error"); }

  // The id_token comes straight from Google's token endpoint over TLS, so reading its payload is enough here.
  let googleEmail = "";
  try { googleEmail = JSON.parse(Buffer.from(tok.id_token.split(".")[1], "base64url").toString()).email || ""; } catch {}

  if (rid.startsWith("ops-")) {
    if (Date.now() - Number(rid.slice(4)) > 15 * 60 * 1000) return back(res, "error");
    await db("ops_settings?on_conflict=key", { method: "POST", prefer: "resolution=merge-duplicates",
      body: { key: "ops_gmail", value: JSON.stringify({ email: googleEmail, refresh_token_enc: encrypt(tok.refresh_token), scope: tok.scope, app: app.kind }), updated_at: new Date().toISOString() } });
    res.statusCode = 302; res.setHeader("location", `${siteUrl()}/admin/?ops=connected`); return res.end();
  }
  await db("gmail_grants?on_conflict=request_id", {
    method: "POST", prefer: "resolution=merge-duplicates",
    body: { request_id: rid, google_email: googleEmail, refresh_token_enc: encrypt(tok.refresh_token), scope: tok.scope, revoked: false }
  });
  await db(`requests?id=eq.${encodeURIComponent(rid)}`, { method: "PATCH", body: { sender: "gmail", gmail_email: googleEmail } });
  back(res, "connected");
});
