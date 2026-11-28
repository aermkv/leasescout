// POST /api/sender — lets a user switch between Lease Scout sending and Gmail after submitting.
import { handle, send, readJson, db, verify, sign, siteUrl } from "./_lib.js";

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const { id, token, sender } = await readJson(req);
  if (!id || !verify(id, token)) return send(res, 403, { error: "Not allowed" });
  const s = sender === "gmail" ? "gmail" : "scout";
  await db(`requests?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: { sender: s } });
  send(res, 200, { ok: true, connectUrl: s === "gmail" ? `${siteUrl()}/api/google/start?rid=${id}&t=${sign(id)}` : "" });
});
