// /api/account — sign in with a code sent to your email; no password. GET lists your searches. POST { email } sends a code,
// { email, code } signs in for 90 days, { stop: id } ends a search, { out: true } signs out.
import crypto from "node:crypto";
import { handle, send, readJson, db, sign, siteUrl, env, viewUrl, visitor } from "./_lib.js";
import { sendOps } from "./_mail.js";
const DAYS = 90, NAME = "ss", same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const hash = (email, code) => sign(`code:${email}:${code}`), at = (ms) => encodeURIComponent(new Date(Date.now() - ms).toISOString());
export const cookieFor = (email, exp = Date.now() + DAYS * 864e5) => `${Buffer.from(email).toString("base64url")}.${exp}.${sign(`session:${email}:${exp}`)}`;
export function whoIs(req) {
  const c = (String(req.headers.cookie || "").match(new RegExp(`(?:^|;\\s*)${NAME}=([\\w-]+)\\.(\\d+)\\.([\\w-]+)`)) || []).slice(1); if (c.length !== 3 || Number(c[1]) < Date.now()) return "";
  const email = Buffer.from(c[0], "base64url").toString("utf8"); return same(c[2], sign(`session:${email}:${c[1]}`)) ? email : "";
}
const setCookie = (res, v, age) => res.setHeader("set-cookie", `${NAME}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`);
const searches = async (email) => {
  const e = encodeURIComponent(email), [q, f] = await Promise.all([db(`requests?email=eq.${e}&select=id,created_at,status,deal_type,cars,offers(stage,grade,visible)&order=created_at.desc&limit=50`), db(`spec_requests?email=eq.${e}&select=id,created_at,status,make,model,trim&order=created_at.desc&limit=50`)]);
  return [...q.map((r) => ({ id: r.id, kind: r.deal_type === "buy" ? "Buy" : "Lease", title: (r.cars || []).map((c) => [c.make, c.model === "Other" ? c.other : c.model].join(" ")).join(" vs. "), status: r.status, at: r.created_at, dealers: (r.offers || []).filter((o) => o.stage !== "planned" && o.visible).length, quotes: (r.offers || []).filter((o) => o.visible && o.grade && o.grade.grade).length, url: viewUrl(r.id) })),
    ...f.map((r) => ({ id: r.id, kind: "Car search", title: [r.make, r.model, r.trim].filter(Boolean).join(" "), status: r.status, at: r.created_at, url: viewUrl(r.id) }))].sort((a, b) => (a.at < b.at ? 1 : -1));
};
export default handle(async (req, res) => {
  const me = whoIs(req);
  if (req.method === "GET") return send(res, 200, me ? { email: me, searches: await searches(me) } : { email: "" });
  if (req.method !== "POST") return send(res, 405, { error: "Use GET or POST" });
  if (!/^application\/json/i.test(String(req.headers["content-type"] || ""))) return send(res, 415, { error: "Use JSON" });   // keeps other sites from posting a form here
  const b = await readJson(req, 4096);
  if (b.out) { setCookie(res, "", 0); return send(res, 200, { ok: true }); }
  if (b.stop) {
    if (!me) return send(res, 401, { error: "Sign in first." }); if (!/^[0-9a-f-]{36}$/.test(b.stop)) return send(res, 400, { error: "Bad id" }); const e = encodeURIComponent(me); let hit = [];
    for (const t of ["requests", "spec_requests"]) if (!hit.length) hit = await db(`${t}?id=eq.${b.stop}&email=eq.${e}`, { method: "PATCH", body: { status: "closed" }, prefer: "return=representation" });
    if (!hit.length) return send(res, 404, { error: "Not found" }); await db(`agent_messages?request_id=eq.${b.stop}&status=eq.draft`, { method: "PATCH", body: { status: "discarded" } }).catch(() => {}); return send(res, 200, { searches: await searches(me) });
  }
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: "Enter a valid email address." }); const e = encodeURIComponent(email);
  if (b.code === undefined) {
    const ip = visitor(req), [mine, near] = await Promise.all([db(`login_codes?email=eq.${e}&created_at=gte.${at(36e5)}&select=id&limit=6`), db(`login_codes?ip_hash=eq.${ip}&created_at=gte.${at(36e5)}&select=id&limit=16`)]); if (mine.length >= 5 || near.length >= 15) return send(res, 429, { error: "That's a lot of codes. Try again in an hour." });
    const [q, f] = await Promise.all([db(`requests?email=eq.${e}&select=id&limit=1`), db(`spec_requests?email=eq.${e}&select=id&limit=1`)]), code = String(crypto.randomInt(0, 1e6)).padStart(6, "0"), known = q.length + f.length > 0;
    await db("login_codes", { method: "POST", body: { email, code_hash: known ? hash(email, code) : "none", ip_hash: ip } });
    if (known) await sendOps({ to: email, replyTo: env("OPS_REPLY_TO", false) || undefined, subject: `${code} is your Spec Scout code`, text: `Your sign-in code is ${code}\n\nOr open this link:\n${siteUrl()}/account#${Buffer.from(JSON.stringify([email, code])).toString("base64url")}\n\nIt works for 15 minutes. If you didn't ask for it, ignore this email.\n\nSpec Scout` });
    return send(res, 200, { sent: true });   // the same answer either way, so nobody can test which addresses use the site
  }
  const [c] = await db(`login_codes?email=eq.${e}&created_at=gte.${at(9e5)}&used_at=is.null&select=*&order=created_at.desc&limit=1`), bad = () => send(res, 401, { error: "That code didn't work. Check it, or send a new one." }); if (!c || c.tries >= 5) return bad();
  if (!(await db(`login_codes?id=eq.${c.id}&tries=eq.${c.tries}`, { method: "PATCH", body: { tries: c.tries + 1 }, prefer: "return=representation" })).length) return bad();
  if (!same(c.code_hash, hash(email, String(b.code).replace(/\D/g, "")))) return bad();
  if (!(await db(`login_codes?id=eq.${c.id}&used_at=is.null`, { method: "PATCH", body: { used_at: new Date().toISOString() }, prefer: "return=representation" })).length) return bad();
  setCookie(res, cookieFor(email), DAYS * 86400); send(res, 200, { email, searches: await searches(email) });
});
