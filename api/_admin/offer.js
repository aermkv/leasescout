// POST /api/admin/offer — operator adds or updates a dealer conversation/offer on a request; the grade is computed here.
// Body: { id?, request_id, dealer, dealer_city?, car?, stage, offer?, note?, visible?, delete? }
import { handle, send, readJson, db, isAdmin, saveWith } from "../_lib.js";
import { findComps } from "../_comps.js";
import { findSales } from "../_sales.js";
import { gradeOffer, cleanOffer } from "../../assets/js/grade.js";

const STAGES = ["planned", "contacted", "replied", "quoted", "negotiating", "final", "passed"];
const VOICES = ["brief", "friendly", "business"];
// Random, but evened out: only the options used least so far on this request are in the draw.
export function assign(options, used, rnd = Math.random) {
  const n = options.map((o) => used.filter((u) => u === o).length), low = Math.min(...n), pool = options.filter((_, i) => n[i] === low);
  return pool[Math.floor(rnd() * pool.length)];
}
const time = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toISOString() : null; };
// When each thing happened. A date typed in wins; otherwise the first save at that stage counts.
export function stamps(stage, b, old, hasNumbers, now = new Date().toISOString()) {
  const at = STAGES.indexOf(stage), auto = { sent_at: at >= 1 && stage !== "passed", replied_at: at >= 2 && stage !== "passed", quoted_at: at >= 3 && stage !== "passed" && hasNumbers }, out = {};
  for (const k of Object.keys(auto)) out[k] = b[k] !== undefined && b[k] !== "" ? time(b[k]) : b[k] === "" && old && old[k] ? null : (old && old[k]) || (auto[k] ? now : null);
  return out;
}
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
  const [old] = b.id ? await db(`offers?id=eq.${b.id}&select=*`) : [null];
  const isQuote = (o) => !!o && (o.type === "buy" ? o.otd ?? o.selling : o.monthly) != null;   // the form prefills term and miles, so those alone don't count
  const extra = stamps(row.stage, b, old, isQuote(offer));
  if (isQuote(offer) && !(old && old.first_offer)) extra.first_offer = old && isQuote(old.offer) ? old.offer : offer;   // the opening offer, kept to show how far it moved
  if (!b.id) {
    const [[r], others, [gmail]] = await Promise.all([db(`requests?id=eq.${b.request_id}&select=sender,tone`), db(`offers?request_id=eq.${b.request_id}&select=*`), db(`gmail_grants?request_id=eq.${b.request_id}&revoked=eq.false&select=request_id`)]);
    const both = !!(r && r.sender === "gmail" && gmail), any = !r || !VOICES.includes(r.tone);
    extra.sender = both ? assign(["scout", "gmail"], others.map((o) => o.sender)) : "scout";
    extra.voice = any ? assign(VOICES, others.map((o) => o.voice)) : r.tone;
    extra.split = [both && "sender", any && "voice"].filter(Boolean).join(",");
  }
  const [saved] = b.id ? await saveWith(`offers?id=eq.${b.id}`, "PATCH", row, extra) : await saveWith("offers", "POST", { ...row, request_id: b.request_id }, extra);
  send(res, 200, { ok: true, row: saved });
});
