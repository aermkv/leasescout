// POST /api/spec — "find my exact car" request from the car finder (beta).
// Live listings are searched when they open their page (see _finder.js); nothing automatic is sent to dealers.
import { hasSource } from "./_listings.js";
import { sendOps } from "./_mail.js";
import { siteUrl, env, viewUrl } from "./_lib.js";
import { handle, send, readJson, saveWith, tooMany } from "./_lib.js";

const str = (v, n = 120) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const num = (v) => { const n = parseInt(String(v || "").replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : null; };
const list = (v, n) => (Array.isArray(v) ? v : String(v || "").split("|")).map((x) => str(x, 40)).filter(Boolean).slice(0, n);

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const b = await readJson(req);
  if (b.website) return send(res, 200, { ok: true }); // honeypot
  const email = str(b.email, 200).toLowerCase();
  if (!str(b.make) || !str(b.model)) return send(res, 400, { error: "Pick a make and model." });
  if (!/^\d{5}$/.test(b.zip || "")) return send(res, 400, { error: "Enter a five-digit ZIP code." });
  if (!str(b.name)) return send(res, 400, { error: "Add your first name." });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: "Enter an email we can send matches to." });
  if (await tooMany("spec_requests", email)) return send(res, 429, { error: "That's a lot of searches in one day. Email hello@specscout.io to add more." });
  const row = {
    status: "new", name: str(b.name, 80), email, condition: ["new", "used", "either"].includes(b.condition) ? b.condition : "either",
    make: str(b.make, 40), model: str(b.model, 60), trim: str(b.trim, 60),
    year_min: num(b.yearMin), year_max: num(b.yearMax), max_price: num(b.maxPrice), max_miles: num(b.maxMiles),
    must: list(b.feats, 12), colors_out: list(b.out, 8), details: str(b.details, 1000),
    prefs: b.condition === "new" ? null : { cpo_only: !!b.cpo, history: list(b.history, 6) },
    zip: b.zip, radius: str(b.radius, 12) || "Anywhere", wants_quote: !!b.wantsQuote,
    source: str(b.source, 120), user_agent: str(req.headers["user-agent"], 300)
  };
  const [r] = await saveWith("spec_requests", "POST", row, b.test === true ? { is_test: true } : null);
  const car = [row.make, row.model, row.trim].filter(Boolean).join(" "), ops = env("OPS_REPLY_TO", false);
  await Promise.allSettled([
    ops && sendOps({ to: ops, replyTo: row.email, subject: `New finder request: ${car} (${row.condition}, ${row.zip})`,
      text: `${row.name} <${row.email}>\n${car} · ${row.condition}${row.year_min || row.year_max ? " · " + (row.year_min || "any") + "–" + (row.year_max || "any") : ""}\nMust: ${row.must.join(", ") || "—"}\nDetails: ${row.details || "—"}\nOut-the-door prices: ${row.wants_quote ? "yes" : "no"}\n\nOpen: ${siteUrl()}/admin/` }),
    sendOps({ to: row.email, replyTo: ops || undefined, subject: `We're looking for your ${row.make} ${row.model} — Spec Scout`,
      text: `Hi ${row.name.split(" ")[0]},\n\n${hasSource() ? `Your ${row.make} ${row.model} page is ready. It shows the cars listed right now, and we keep checking the options on each one:\n\n${r && r.id ? viewUrl(r.id) : siteUrl()}\n\nMark the ones you like and we'll follow up with those dealers.${row.wants_quote ? " We'll ask for the out-the-door price in writing, itemized." : ""}\n\nReply to this email to change anything.\n\nSpec Scout\n${siteUrl()}` : `We're searching dealer listings for your ${car}${row.details ? " (" + row.details.slice(0, 140) + ")" : ""}.\n\nYour list will be on your own page, usually within a few days: confirmed matches first, each with what we checked. We'll email you when it's ready.\n\n${r && r.id ? viewUrl(r.id) : siteUrl()}${row.wants_quote ? "\n\nFor the best matches, we'll also ask each dealer for the out-the-door price in writing, itemized." : ""}\n\nReply to this email to change anything.\n\nSpec Scout\n${siteUrl()}`}` })
  ]);
  send(res, 200, { ok: true, id: r && r.id, view: r && r.id ? viewUrl(r.id) : "" });
});
