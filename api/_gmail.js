// Gmail for the operator inbox (deals@) and, when a shopper connected theirs, for sending as them. Only deals@ is ever read.
import { db, decrypt, googleApp } from "./_lib.js";
export const READ_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const clean = (s) => String(s || "").replace(/[\r\n]+/g, " ").trim(), word = (s) => (/^[\x20-\x7e]*$/.test(s) ? s.replace(/["\\]/g, "") : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);
async function token(enc, kind = "main") {
  const app = googleApp(kind);
  const t = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: app.id, client_secret: app.secret, refresh_token: decrypt(enc), grant_type: "refresh_token" }) }), j = await t.json();
  if (!t.ok) throw new Error(`Google sign-in expired (${j.error || t.status})`); return j.access_token;
}
export async function opsInbox() {   // { access, email, canRead } or null
  const [row] = await db("ops_settings?key=eq.ops_gmail&select=value"); if (!row) return null;
  const v = JSON.parse(row.value); return { access: await token(v.refresh_token_enc, v.app === "ops" ? "ops" : "main"), email: v.email, canRead: String(v.scope || "").includes(READ_SCOPE) };
}
export async function userInbox(requestId) { const [g] = await db(`gmail_grants?request_id=eq.${requestId}&revoked=eq.false&select=*`); return g ? { access: await token(g.refresh_token_enc), email: g.google_email } : null; }
const api = async (access, path, o = {}) => { const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/" + path, { ...o, headers: { authorization: `Bearer ${access}`, "content-type": "application/json" }, signal: AbortSignal.timeout(20000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`Gmail ${r.status}: ${clean((j.error || {}).message).slice(0, 160)}`); return j; };
export async function sendAs(box, { name, to, cc, replyTo, subject, text, inReplyTo, threadId }) {
  const head = [`From: ${word(clean(name))} <${box.email}>`, `To: ${clean(to)}`, cc ? `Cc: ${clean(cc)}` : "", `Reply-To: ${clean(replyTo)}`, `Subject: ${/^[\x20-\x7e]*$/.test(clean(subject)) ? clean(subject) : word(clean(subject))}`, inReplyTo ? `In-Reply-To: ${clean(inReplyTo)}\r\nReferences: ${clean(inReplyTo)}` : "", "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64"].filter(Boolean).join("\r\n");
  const raw = Buffer.from(`${head}\r\n\r\n${Buffer.from(String(text)).toString("base64").replace(/.{76}/g, "$&\r\n")}`).toString("base64url");
  return api(box.access, "messages/send", { method: "POST", body: JSON.stringify({ raw, ...(threadId ? { threadId } : {}) }) });
}
// An address of the shopper's own on our domain, e.g. sam.3f9a1c@specscout.io. Needs RESEND_API_KEY, and catch-all routing to deals@ for replies.
export async function sendOwn({ name, address, to, replyTo, subject, text, inReplyTo }) {
  const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(20000), headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ from: `"${clean(name).replace(/["\\<>]/g, "")}" <${address}>`, to: [clean(to)], reply_to: clean(replyTo), subject: clean(subject), text, ...(inReplyTo ? { headers: { "In-Reply-To": clean(inReplyTo), References: clean(inReplyTo) } } : {}) }) }), j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error(`Mail ${r.status}: ${clean(j.message).slice(0, 160)}`); return { id: "rs_" + j.id };
}
export const newest = async (access) => ((await api(access, "messages?maxResults=60&q=" + encodeURIComponent("in:anywhere -in:trash -from:me newer_than:10d"))).messages || []).map((m) => m.id);
export const read = (access, id) => api(access, `messages/${id}?format=full`);
export const attachment = async (access, id, a) => (await api(access, `messages/${id}/attachments/${a}`)).data.replace(/-/g, "+").replace(/_/g, "/");
const strip = (h) => h.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n").replace(/<\/t[dh]>/gi, "\t").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#0?39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*/g, "\n\n").trim();
export function parse(m) {
  const h = Object.fromEntries(((m.payload || {}).headers || []).map((x) => [x.name.toLowerCase(), x.value])), parts = [], files = [], dec = (d) => Buffer.from(d || "", "base64url").toString("utf8");
  (function walk(p) { if (!p) return; const b = p.body || {}; if (p.filename && b.attachmentId) files.push({ id: b.attachmentId, type: p.mimeType, size: b.size || 0, name: p.filename }); else if (/^text\/(plain|html)$/.test(p.mimeType || "") && b.data) parts.push([p.mimeType, dec(b.data)]); (p.parts || []).forEach(walk); })(m.payload);
  const plain = parts.filter((p) => p[0] === "text/plain").map((p) => p[1]).join("\n").trim(), html = parts.filter((p) => p[0] === "text/html").map((p) => p[1]).join("\n"), rich = html ? strip(html) : "", sums = (t) => [...new Set(t.match(/\$\s?\d[\d,.]*/g) || [])];
  // Our own quoted email goes. A forwarded price sheet stays: it has amounts in it and isn't ours.
  const trim = (t) => { const k = t.split(/\n(?:On [^\n]{5,200}(?:\n[^\n]{0,100})?wrote:|-{2,} ?(?:Original|Forwarded) Message|_{10,}|From: .+\n(?:Sent|Date): )/i)[0], tail = t.slice(k.length); return (sums(tail).length > 1 && !/specscout|spec scout/i.test(tail) ? t : k).replace(/^>.*$/gm, "").trim(); };
  let body = plain.length > 20 ? plain : rich || plain, cut = trim(body);
  // Dealer software often puts the price table only in the formatted version.
  if (plain.length > 20 && rich) { const more = trim(rich), have = new Set(sums(cut)); if (sums(more).some((x) => !have.has(x))) cut = `${cut}\n\n[From the formatted version of this email]\n${more}`; }
  const pics = (html.match(/<img\b[^>]*>/gi) || []).filter((t) => /src=["']?https?:/i.test(t) && !/(width|height)=["']?[0-9]{1,2}\b|logo|icon|pixel|track|facebook|instagram|linkedin|signature|spacer/i.test(t)).length, links = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((x) => strip(x[1]).slice(0, 60)).filter((t) => /quote|pric|breakdown|payment|proposal|worksheet|deal sheet/i.test(t));
  if (!sums(cut).length && (pics || links.length)) cut += `\n\n[Not readable here: ${[pics && `${pics} picture${pics > 1 ? "s" : ""} loaded from a website`, links.length && `a link labeled "${links[0]}"`].filter(Boolean).join(" and ")}. If the prices are in there, ask for them as text or a PDF.]`;
  return { id: m.id, threadId: m.threadId, from: ((h.from || "").match(/[^\s<>"]+@[^\s<>"]+/) || [""])[0].toLowerCase(), fromName: clean((h.from || "").replace(/<.*/, "").replace(/"/g, "")), to: [h.to, h.cc, h["delivered-to"], h["x-original-to"], h["envelope-to"]].filter(Boolean).join(" "), subject: clean(h.subject), messageId: h["message-id"] || "", auto: /auto-(replied|generated)/i.test(h["auto-submitted"] || "") || /bulk|auto_reply/i.test(h.precedence || ""), bounce: /mailer-daemon|postmaster/i.test(h.from || ""), text: (cut || body).slice(0, 14000), files, at: new Date(Number(m.internalDate) || Date.now()).toISOString() };
}
