// GET /api/google/start?rid=&t= — sends the user to Google's consent screen.
// Scopes: openid + email (to know which address connected) and gmail.send (send-only; cannot read mail).
import { handle, send, verify, env, siteUrl, GMAIL_SCOPE, db } from "../_lib.js";

export default handle(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const rid = u.searchParams.get("rid"), t = u.searchParams.get("t");
  if (!rid || !verify(rid, t)) return send(res, 403, { error: "This link has expired. Start again from the form." });
  const [r] = await db(`requests?id=eq.${encodeURIComponent(rid)}&select=email`);
  const q = new URLSearchParams({
    client_id: env("GOOGLE_CLIENT_ID"),
    redirect_uri: `${siteUrl()}/api/google/callback`,
    response_type: "code",
    scope: ["openid", "email", GMAIL_SCOPE].join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: `${rid}.${t}`,
    ...(r && r.email ? { login_hint: r.email } : {})
  });
  res.statusCode = 302;
  res.setHeader("location", `https://accounts.google.com/o/oauth2/v2/auth?${q}`);
  res.end();
});
