// GET /api/admin/file?path=… — a 10-minute download link for an uploaded offer sheet.
import { handle, send, isAdmin, storage, env } from "../_lib.js";
export default handle(async (req, res) => {
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  const path = String(new URL(req.url, "http://x").searchParams.get("path") || "");
  if (!/^[0-9a-f-]{36}\/[\w.-]{1,120}$/.test(path)) return send(res, 400, { error: "Bad path" });
  const j = await storage(`object/sign/offers/${path}`, { method: "POST", json: { expiresIn: 600 } });
  const base = env("SUPABASE_URL").replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  send(res, 200, { url: base + "/storage/v1" + j.signedURL });
});
