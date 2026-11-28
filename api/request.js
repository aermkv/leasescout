// POST /api/request — saves an intake submission. Returns { id, token, connectUrl? }.
import { handle, send, readJson, db, sign, siteUrl } from "./_lib.js";

const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const oneOf = (v, list, d) => (list.includes(v) ? v : d);

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const b = await readJson(req);

  const cars = Array.isArray(b.cars) ? b.cars.slice(0, 5).map((c) => ({
    make: str(c.make, 40), model: str(c.model, 60), other: str(c.other, 60), trim: str(c.trim, 80), drive: str(c.drive, 40),
    feats: Array.isArray(c.feats) ? c.feats.slice(0, 20).map((f) => str(f, 60)) : [],
    out: Array.isArray(c.out) ? c.out.slice(0, 12).map((f) => str(f, 30)) : []
  })).filter((c) => c.make && c.model) : [];
  const email = str(b.email, 200).toLowerCase();
  const errors = [];
  if (!cars.length) errors.push("Add at least one car.");
  if (!/^\d{5}$/.test(str(b.zip, 5))) errors.push("Enter a five-digit ZIP code.");
  if (!str(b.name, 120)) errors.push("Add your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push("Enter a valid email address.");
  if (!(b.agreeSend && b.agreeAi && b.agreeData)) errors.push("Consent is required.");
  if (errors.length) return send(res, 400, { error: errors.join(" ") });

  const sender = oneOf(b.sender, ["scout", "gmail"], "scout");
  const row = {
    status: "new",
    name: str(b.name, 120), email, phone: str(b.phone, 40), updates_by: oneOf(b.updates, ["Email", "Text"], "Email"),
    zip: str(b.zip, 5), radius_mi: parseInt(b.radius, 10) || 25,
    months: parseInt(b.months, 10) || 36, miles: str(b.miles, 10), due_at_signing: str(b.down, 20), timing: str(b.timing, 40),
    sender, tone: oneOf(b.tone, ["vary", "brief", "friendly", "business"], "vary"),
    cars, consent: { send: true, ai: true, data: true, at: new Date().toISOString() },
    source: str(b.source, 300), user_agent: str(b.ua, 300)
  };
  const [saved] = await db("requests", { method: "POST", body: row, prefer: "return=representation" });
  const token = sign(saved.id);
  const connectUrl = sender === "gmail" ? `${siteUrl()}/api/google/start?rid=${saved.id}&t=${token}` : "";
  send(res, 201, { id: saved.id, token, connectUrl });
});
