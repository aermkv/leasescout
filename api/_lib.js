// Shared helpers for the Vercel functions. No npm dependencies: Node 18+ fetch and crypto only.
import crypto from "node:crypto";

export const env = (k, required = true) => {
  const v = process.env[k];
  if (required && !v) throw Object.assign(new Error(`Server is missing ${k}`), { status: 500 });
  return v || "";
};

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}

export async function readJson(req, limit = 64 * 1024) {
  if (req.body && typeof req.body === "object") return req.body;
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw Object.assign(new Error("Request too large"), { status: 413 }); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); }
  catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
}

// Supabase REST (PostgREST) with the service-role key. Tables are locked down by RLS; only this server writes.
export async function db(path, { method = "GET", body, prefer } = {}) {
  const base = env("SUPABASE_URL").replace(/\/+$/, "").replace(/\/rest\/v1$/, ""); // tolerate a pasted API URL
  const r = await fetch(`${base}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: env("SUPABASE_SERVICE_ROLE_KEY"),
      // New sb_secret_ keys aren't JWTs and go on apikey only; legacy service_role JWTs also need the bearer header.
      ...(env("SUPABASE_SERVICE_ROLE_KEY").startsWith("eyJ") ? { authorization: `Bearer ${env("SUPABASE_SERVICE_ROLE_KEY")}` } : {}),
      "content-type": "application/json",
      ...(prefer ? { prefer } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await r.text();
  if (!r.ok) throw Object.assign(new Error(`Database error ${r.status}: ${text.slice(0, 200)}`), { status: 502 });
  return text ? JSON.parse(text) : null;
}

// Saves a row with extra tracking columns; if the database doesn't have them yet, saves it without.
export async function saveWith(path, method, body, extra) {
  const go = (b) => db(path, { method, body: b, prefer: "return=representation" });
  if (!extra || !Object.keys(extra).length) return go(body);
  try { return await go({ ...body, ...extra }); }
  catch (e) { if (!/PGRST204|42703|column/i.test(e.message)) throw e; return go(body); }
}

// Supabase Storage (private "offers" bucket) with the same server key.
export async function storage(path, { method = "GET", body, type, json } = {}) {
  const base = env("SUPABASE_URL").replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const k = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${base}/storage/v1/${path}`, {
    method,
    headers: { apikey: k, ...(k.startsWith("eyJ") ? { authorization: `Bearer ${k}` } : {}), ...(json ? { "content-type": "application/json" } : type ? { "content-type": type, "x-upsert": "false" } : {}) },
    body: json ? JSON.stringify(json) : body
  });
  const text = await r.text();
  if (!r.ok) throw Object.assign(new Error(`Storage error ${r.status}: ${text.slice(0, 200)}`), { status: 502 });
  return text ? JSON.parse(text) : null;
}

// Stops one address or one visitor from flooding a form (and our confirmation email from being used to spam someone).
export const visitor = (req) => crypto.createHash("sha256").update(String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() + env("APP_SECRET", false)).digest("hex").slice(0, 24);
export async function tooMany(table, email, perDay = 5) {
  const since = new Date(Date.now() - 864e5).toISOString();
  const [mine, all] = await Promise.all([db(`${table}?select=id&email=eq.${encodeURIComponent(email)}&created_at=gte.${since}&limit=${perDay + 1}`), db(`${table}?select=id&created_at=gte.${since}&limit=151`)]).catch(() => [[], []]);
  return mine.length >= perDay || all.length >= 150;
}

// Read-only link to a user's request page: /r/<id>.<token>
export const viewToken = (id) => sign("view:" + id);
export const viewUrl = (id) => `${siteUrl()}/r/${id}.${viewToken(id)}`;

// The same page with the key that lets its owner approve emails. Only ever sent to their inbox, so using it proves the address is theirs.
export const ownKey = (id) => sign("own:" + id);
export const ownUrl = (id) => `${viewUrl(id)}#k=${ownKey(id)}`;

// Short HMAC tokens tie a browser to the request it created (for Gmail connect and sender changes).
export const sign = (value) => crypto.createHmac("sha256", env("APP_SECRET")).update(String(value)).digest("base64url").slice(0, 32);
export const verify = (value, token) => {
  const a = Buffer.from(sign(value)), b = Buffer.from(String(token || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Refresh tokens are encrypted at rest with AES-256-GCM (TOKEN_KEY: 32 bytes, base64).
const key = () => {
  const k = Buffer.from(env("TOKEN_KEY"), "base64");
  if (k.length !== 32) throw Object.assign(new Error("TOKEN_KEY must be 32 bytes, base64-encoded"), { status: 500 });
  return k;
};
export function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
export function decrypt(blob) {
  const [iv, tag, enc] = String(blob).split(".").map((s) => Buffer.from(s, "base64url"));
  const d = crypto.createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

export const siteUrl = () => env("SITE_URL").replace(/\/$/, "");
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.send";

export function handle(fn) {
  return async (req, res) => {
    try { await fn(req, res); }
    catch (e) { send(res, e.status || 500, { error: e.status && e.status < 500 ? e.message : "Something went wrong on our side." }); if (!e.status || e.status >= 500) console.error(e); }
  };
}

// Operator check for /api/admin/* (x-admin-key header, constant-time compare).
export function isAdmin(req) {
  const key = String(process.env.ADMIN_KEY || "").trim();
  if (!key) return false;
  const k = Buffer.from(String(req.headers["x-admin-key"] || "").trim()), want = Buffer.from(key);
  return k.length === want.length && crypto.timingSafeEqual(k, want);
}

// Two Google apps. "ops" reads and sends for deals@ only: an Internal app in our own Workspace, which Google doesn't need to review.
// The main one is what shoppers see and only ever asks to send. Until the ops app is set up, both are the main one.
export const googleApp = (kind) => { const id = kind === "ops" && env("OPS_GOOGLE_CLIENT_ID", false), secret = kind === "ops" && env("OPS_GOOGLE_CLIENT_SECRET", false); return id && secret ? { kind: "ops", id, secret } : { kind: "main", id: env("GOOGLE_CLIENT_ID"), secret: env("GOOGLE_CLIENT_SECRET") }; };
