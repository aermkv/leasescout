// Sends mail from the operator inbox (deals@specscout.io), connected once from /admin/ with the gmail.send scope.
// Used for new-request alerts and the "we got your request" confirmation. Never throws: mail is best-effort.
import { db, decrypt, googleApp } from "./_lib.js";

const clean = (s) => String(s || "").replace(/[\r\n]+/g, " ").trim();
const encWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);

async function opsToken() {
  const [row] = await db("ops_settings?key=eq.ops_gmail&select=value");
  if (!row) return null;
  const v = JSON.parse(row.value);
  const app = googleApp(v.app === "ops" ? "ops" : "main");
  const t = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: app.id, client_secret: app.secret, refresh_token: decrypt(v.refresh_token_enc), grant_type: "refresh_token" })
  });
  const tok = await t.json();
  return t.ok ? { access: tok.access_token, email: v.email } : null;
}

export async function sendOps({ to, subject, text, replyTo }) {
  try {
    const t = await opsToken();
    if (!t) return false;
    const headers = [
      `From: ${encWord("Spec Scout")} <${t.email}>`, `To: ${clean(to)}`, replyTo ? `Reply-To: ${clean(replyTo)}` : "",
      `Subject: ${encWord(clean(subject))}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64"
    ].filter(Boolean).join("\r\n");
    const raw = Buffer.from(`${headers}\r\n\r\n${Buffer.from(String(text)).toString("base64").replace(/.{76}/g, "$&\r\n")}`).toString("base64url");
    const s = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST", headers: { authorization: `Bearer ${t.access}`, "content-type": "application/json" }, body: JSON.stringify({ raw })
    });
    if (!s.ok) console.error("ops mail", s.status, (await s.text()).slice(0, 200));
    return s.ok;
  } catch (e) { console.error("ops mail", e.message); return false; }
}
