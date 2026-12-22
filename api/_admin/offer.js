// POST /api/admin/offer — operator adds or updates a dealer conversation/offer on a request; the grade is computed here.
// Body: { id?, request_id, dealer, dealer_city?, car?, stage, offer?, note?, visible?, delete? }
import { handle, send, readJson, db, isAdmin } from "../_lib.js";
import { findComps } from "../_comps.js";
import { findSales } from "../_sales.js";
import { gradeOffer, cleanOffer } from "../../assets/js/grade.js";

const STAGES = ["contacted", "replied", "quoted", "negotiating", "final", "passed"];
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
  const b = await readJson(req);
  const uuid = /^[0-9a-f-]{36}$/;
  if (b.id && !uuid.test(b.id)) return send(res, 400, { error: "Bad id" });
  if (b.delete && b.id) { await db(`offers?id=eq.${b.id}`, { method: "DELETE" }); return send(res, 200, { ok: true, deleted: b.id }); }
  if (!b.id && !uuid.test(b.request_id || "")) return send(res, 400, { error: "Bad request id" });
  if (!str(b.dealer, 120)) return send(res, 400, { error: "Add the dealer's name." });
  const offer = b.offer ? cleanOffer(b.offer) : null;
  const hasNumbers = offer && Object.keys(offer).some((k) => k !== "type" && k !== "first_in_das" && k !== "tax_in_monthly");
  const [found, sales] = hasNumbers ? await Promise.all([findComps(str(b.car, 120), offer, { skip: b.id }).catch(() => null), findSales(str(b.car, 120)).catch(() => null)]) : [];
  const comps = found || sales ? { ...(found || { list: [], discounts: [] }), sales } : null;
  const row = {
    dealer: str(b.dealer, 120), dealer_city: str(b.dealer_city, 80), car: str(b.car, 120),
    stage: STAGES.includes(b.stage) ? b.stage : "contacted", note: str(b.note, 1000), visible: b.visible !== false,
    offer: hasNumbers ? offer : null, grade: hasNumbers ? gradeOffer(offer, comps) : null, updated_at: new Date().toISOString()
  };
  const [saved] = b.id
    ? await db(`offers?id=eq.${b.id}`, { method: "PATCH", body: row, prefer: "return=representation" })
    : await db("offers", { method: "POST", body: { ...row, request_id: b.request_id }, prefer: "return=representation" });
  send(res, 200, { ok: true, row: saved });
});
