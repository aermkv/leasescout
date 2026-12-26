// GET /api/health — setup check: which settings are present (never their values) and whether the database answers.
import { handle, send, db } from "./_lib.js";

const KEYS = ["SITE_URL", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "APP_SECRET", "TOKEN_KEY", "ADMIN_KEY", "AUTODEV_API_KEY", "OPS_GOOGLE_CLIENT_ID", "OPS_GOOGLE_CLIENT_SECRET", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "OPS_REPLY_TO"];
export default handle(async (req, res) => {
  const set = Object.fromEntries(KEYS.map((k) => [k, !!process.env[k]]));
  let database = "skipped (Supabase settings missing)";
  if (set.SUPABASE_URL && set.SUPABASE_SERVICE_ROLE_KEY) {
    try { await db("spec_requests?select=id&limit=1"); database = "ok"; }
    catch (e) { database = String(e.message).replace(/sb_secret_\w+|eyJ[\w.-]+/g, "[key]").slice(0, 240); }
  }
  res.setHeader("Cache-Control", "no-store");
  send(res, 200, { set, database, keyType: process.env.SUPABASE_SERVICE_ROLE_KEY ? (process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith("sb_secret_") ? "secret" : process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith("eyJ") ? "legacy" : "unrecognized") : null });
});
