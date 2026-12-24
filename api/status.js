// GET /api/status?k=<id>.<token> — what the user sees on their request page (/r/<id>.<token>).
import { handle, send, db, viewToken } from "./_lib.js";
import { rankValue } from "../assets/js/grade.js";
import crypto from "node:crypto";

const STAGES = ["new", "reviewing", "outreach", "comparing", "negotiating", "delivered", "closed"];
export default handle(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET" });
  const k = String(new URL(req.url, "http://x").searchParams.get("k") || "");
  const m = k.match(/^([0-9a-f-]{36})\.([A-Za-z0-9_-]{32})$/);
  const ok = m && (() => { const a = Buffer.from(viewToken(m[1])), b = Buffer.from(m[2]); return a.length === b.length && crypto.timingSafeEqual(a, b); })();
  if (!ok) return send(res, 404, { error: "We couldn't find that request. Check the link in your confirmation email." });
  const [r] = await db(`requests?id=eq.${m[1]}&select=id,created_at,status,name,zip,radius_mi,deal_type,deal,months,miles,due_at_signing,timing,sender,cars,user_note`);
  if (!r) return send(res, 404, { error: "We couldn't find that request." });
  const offers = await db(`offers?request_id=eq.${m[1]}&visible=is.true&stage=neq.planned&select=id,created_at,updated_at,dealer,dealer_city,car,stage,offer,grade,note&order=created_at.asc`);
  const ranked = offers.filter((o) => rankValue(o.grade) != null && o.stage !== "passed").sort((a, b) => rankValue(a.grade) - rankValue(b.grade));
  const pick = (o, keys) => Object.fromEntries(keys.map((x) => [x, o[x]]));
  send(res, 200, {
    request: { ...pick(r, ["created_at", "zip", "radius_mi", "deal_type", "deal", "months", "miles", "due_at_signing", "timing", "sender", "cars", "user_note"]),
      name: String(r.name || "").split(" ")[0], stage: Math.max(0, STAGES.indexOf(r.status)) },
    offers: offers.map((o) => pick(o, ["id", "updated_at", "dealer", "dealer_city", "car", "stage", "offer", "grade", "note"])), best: ranked[0] ? ranked[0].id : null
  });
});
