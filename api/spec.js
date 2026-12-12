// POST /api/spec — "find my exact car" request from the car finder (beta).
// We search listings by hand/with AI and email matches; nothing automatic is sent to dealers.
import { handle, send, readJson, db } from "./_lib.js";

const str = (v, n = 120) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const num = (v) => { const n = parseInt(String(v || "").replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : null; };
const list = (v, n) => (Array.isArray(v) ? v : String(v || "").split("|")).map((x) => str(x, 40)).filter(Boolean).slice(0, n);

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const b = await readJson(req);
  if (b.website) return send(res, 200, { ok: true }); // honeypot
  const email = str(b.email, 200);
  if (!str(b.make) || !str(b.model)) return send(res, 400, { error: "Pick a make and model." });
  if (!/^\d{5}$/.test(b.zip || "")) return send(res, 400, { error: "Enter a five-digit ZIP code." });
  if (!str(b.name)) return send(res, 400, { error: "Add your first name." });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: "Enter an email we can send matches to." });
  const row = {
    status: "new", name: str(b.name, 80), email, condition: ["new", "used", "either"].includes(b.condition) ? b.condition : "either",
    make: str(b.make, 40), model: str(b.model, 60), trim: str(b.trim, 60),
    year_min: num(b.yearMin), year_max: num(b.yearMax), max_price: num(b.maxPrice), max_miles: num(b.maxMiles),
    must: list(b.feats, 12), colors_out: list(b.out, 8), details: str(b.details, 1000),
    zip: b.zip, radius: str(b.radius, 12) || "Anywhere", wants_quote: !!b.wantsQuote,
    source: str(b.source, 120), user_agent: str(req.headers["user-agent"], 300)
  };
  const [r] = await db("spec_requests", { method: "POST", body: row, prefer: "return=representation" });
  send(res, 200, { ok: true, id: r && r.id });
});
