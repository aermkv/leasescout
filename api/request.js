// POST /api/request — saves an intake submission. Returns { id, token, connectUrl? }.
import { sendOps } from "./_mail.js";
import { GMAIL_ON } from "../assets/js/flags.js";
import { handle, send, readJson, saveWith, sign, siteUrl, env, viewUrl, ownUrl, tooMany, visitor } from "./_lib.js";

const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const oneOf = (v, list, d) => (list.includes(v) ? v : d);

export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const b = await readJson(req);
  if (b.website) return send(res, 201, { id: "", token: "", connectUrl: "", view: "" }); // honeypot

  const cars = Array.isArray(b.cars) ? b.cars.slice(0, 5).map((c) => ({
    make: str(c.make, 40), model: str(c.model, 60), other: str(c.other, 60), trim: c.trim === "__other" ? "" : str(c.trim, 80), drive: str(c.drive, 40),
    feats: Array.isArray(c.feats) ? c.feats.slice(0, 20).map((f) => str(f, 60)) : [],
    out: Array.isArray(c.out) ? c.out.slice(0, 12).map((f) => str(f, 30)) : [],
    pkgs: Array.isArray(c.pkgs) ? c.pkgs.slice(0, 12).map((f) => str(f, 60)) : [],
    year: str(String(c.year || ""), 4), year_min: str(String(c.yearMin || ""), 4), max_miles: str(String(c.maxMiles || ""), 7),
    vin: /^[A-HJ-NPR-Z0-9]{17}$/i.test(c.vin || "") ? c.vin.toUpperCase() : "",
    listing: c.listing && typeof c.listing === "object" ? {
      price: str(String(c.listing.price || ""), 12), dealer: str(c.listing.dealer, 120), city: str(c.listing.city, 80),
      url: /^https?:\/\//.test(c.listing.url || "") ? str(c.listing.url, 500) : "", dist: str(String(c.listing.dist || ""), 8)
    } : null
  })).filter((c) => c.make && c.model) : [];
  const email = str(b.email, 200).toLowerCase();
  const errors = [];
  if (!cars.length) errors.push("Add at least one car.");
  if (!/^\d{5}$/.test(str(b.zip, 5))) errors.push("Enter a five-digit ZIP code.");
  if (!str(b.name, 120)) errors.push("Add your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push("Enter a valid email address.");
  if (!(b.agreeSend && b.agreeAi && b.agreeData)) errors.push("Consent is required.");
  if (errors.length) return send(res, 400, { error: errors.join(" ") });

  if (await tooMany("requests", email, 3)) return send(res, 429, { error: "That's a few requests in one day. Email hello@specscout.io and we'll add to the one you have." });

  const sender = GMAIL_ON || b.test === true ? oneOf(b.sender, ["scout", "gmail"], "scout") : "scout";
  const type = oneOf(b.type, ["lease", "buy"], "lease");
  const common = { credit: str(b.credit, 30), incentives: (Array.isArray(b.incent) ? b.incent : []).slice(0, 8).map((x) => str(x, 40)), no_addons: b.noAddons !== false };
  const deal0 = type === "buy"
    ? { condition: "new", pay: oneOf(b.pay, ["Cash", "Dealer financing", "My own loan"], "Cash"),
        term_months: b.pay === "Dealer financing" ? parseInt(b.term, 10) || null : null, down: b.pay === "Cash" ? "" : str(b.cashDown, 20),
        trade_in: b.trade === "Yes", trade_car: b.trade === "Yes" ? str(b.tradeCar, 120) : "", trade_owed: b.trade === "Yes" ? str(b.tradeOwed, 20) : "",
        preapproved_apr: b.pay !== "Cash" && /^\d{1,2}(\.\d{1,2})?$/.test(b.apr || "") ? Number(b.apr) : null }
    : { months: parseInt(b.months, 10) || 36,
        terms: (Array.isArray(b.terms) ? b.terms : []).concat(/^\d{2}$/.test(b.termOther || "") ? [b.termOther] : []).map((x) => parseInt(x, 10)).filter((x) => x >= 12 && x <= 60).filter((x, i, a) => a.indexOf(x) === i).sort((x, y) => x - y).slice(0, 8),
        promoted_term: b.promo !== false, miles: str(b.miles, 10), due_at_signing: str(b.down, 20) };
  const deal = { ...deal0, ...common };
  const row = {
    status: "new", deal_type: type, deal,
    name: str(b.name, 120), email, phone: str(b.phone, 40), updates_by: oneOf(b.updates, ["Email", "Text"], "Email"),
    zip: str(b.zip, 5), radius_mi: b.radius === "Anywhere" ? 0 : parseInt(b.radius, 10) || 50,   // 0 = anywhere in the US
    months: type === "lease" ? parseInt(b.months, 10) || 36 : parseInt(b.term, 10) || 0,
    miles: type === "lease" ? str(b.miles, 10) : "", due_at_signing: type === "lease" ? str(b.down, 20) : str(b.cashDown, 20), timing: str(b.timing, 40),
    sender, tone: oneOf(b.tone, ["vary", "brief", "friendly", "business"], "vary"),
    cars, consent: { send: true, ai: true, data: true, forms: b.agreeForms === true, at: new Date().toISOString(), visitor: visitor(req) },
    source: str(b.source, 300), user_agent: str(b.ua, 300)
  };
  const [saved] = await saveWith("requests", "POST", row, b.test === true ? { is_test: true } : null);
  const token = sign(saved.id);
  const connectUrl = sender === "gmail" ? `${siteUrl()}/api/google/start?rid=${saved.id}&t=${token}` : "";
  const carsTxt = cars.map((c) => [c.make, c.model === "Other" ? c.other : c.model, c.trim].filter(Boolean).join(" ")).join(", ");
  const ops = env("OPS_REPLY_TO", false);
  await Promise.allSettled([
    ops && sendOps({ to: ops, replyTo: row.email, subject: `New ${type} request: ${carsTxt} (${row.zip})`,
      text: `${row.name} <${row.email}>${row.phone ? " · " + row.phone : ""}\n${type === "buy" ? "Buy" : "Lease"} · ${carsTxt}\nZIP ${row.zip} · ${row.radius_mi ? "within " + row.radius_mi + " mi" : "anywhere"} · ${row.timing}\nSender: ${sender}\n\nOpen: ${siteUrl()}/admin/` }),
    sendOps({ to: row.email, replyTo: ops || undefined, subject: "We got your request — Spec Scout",
      text: `Hi ${row.name.split(" ")[0]},\n\nThanks for trying Spec Scout. We have your ${type} request for the ${carsTxt}.\n\nWhat happens next:\n1. We find dealers near ${row.zip} with your cars in stock.\n2. We write an email to each one asking for an itemized quote on the same terms. You approve them, or let us send everything from then on.\n3. We grade each quote as it comes in, line them up side by side, and write the pushback.\n\nYour page (approve emails, read replies, compare offers):\n${ownUrl(saved.id)}\n\nWe'll email you when the first ones are ready, usually within 15 minutes. That link lets you approve emails, so keep it to yourself. To see all your searches, sign in with this email address at ${siteUrl()}/account. There's no password.\n\nNothing is signed or committed without you. Reply to this email with any questions or changes.\n\nSpec Scout\n${siteUrl()}` })
  ]);
  send(res, 201, { id: saved.id, token, connectUrl, view: viewUrl(saved.id) });
});
