// GET /api/status?k=<id>.<token> — what the user sees on their request page (/r/<id>.<token>).
// Car finder requests use the same links; POST { k, match, pick } saves "Interested" or "Not for me" on one of their cars.
import { handle, send, readJson, db, viewToken, siteUrl, env } from "./_lib.js";
import { publicFinder, book, due, search, goneNow, readSome, regrade, buildSome } from "./_finder.js";
import { photos } from "./_listings.js";
import { factory, settle } from "./_options.js";
import { guides, learn } from "./_guide.js";
import { sendOps } from "./_mail.js";
import { rankValue } from "../assets/js/grade.js";
import crypto from "node:crypto";

const STAGES = ["new", "reviewing", "outreach", "comparing", "negotiating", "delivered", "closed"];
export default handle(async (req, res) => {
  if (req.method !== "GET" && req.method !== "POST") return send(res, 405, { error: "Use GET or POST" });
  const b = req.method === "POST" ? await readJson(req, 40000) : null;
  const k = String(b ? b.k || "" : new URL(req.url, "http://x").searchParams.get("k") || "");
  const m = k.match(/^([0-9a-f-]{36})\.([A-Za-z0-9_-]{32})$/);
  const ok = m && (() => { const a = Buffer.from(viewToken(m[1])), b = Buffer.from(m[2]); return a.length === b.length && crypto.timingSafeEqual(a, b); })();
  if (!ok) return send(res, 404, { error: "We couldn't find that request. Check the link in your confirmation email." });
  if (b) {
    const load = async () => (await db(`spec_requests?id=eq.${m[1]}&select=*`))[0], s = await load(); if (!s) return send(res, 404, { error: "Not found" });
    const save = async (v) => { const results = typeof v === "function" ? v(book(await load())) : v; await db(`spec_requests?id=eq.${m[1]}`, { method: "PATCH", body: { results } }); return { ...s, results }; };
    const page = async (row) => { const g = await guides(row); return publicFinder({ ...row, guides: g.have, learn: g.need, learning: g.busy }); };
    const known = async (row) => ({ ...row, guides: (await guides(row)).have });
    if (b.run) {
      if (!due(s)) return send(res, 200, await page(s));
      let out = await search(s, save); const gone = book(out).auto.state === "done" ? await goneNow(book(out).list.filter((x) => !(new Date(x.seen || 0) >= new Date(book(out).auto.at)))) : [];
      if (gone.length) out = await save((r) => ({ ...r, list: r.list.map((x) => gone.includes(x.id) ? { ...x, gone: true } : x) }));
      const kn = await known(out); if (Object.keys(kn.guides).length) out = await save((r) => regrade(r, kn));
      return send(res, 200, await page(out));
    }
    if (b.read) return send(res, 200, await page(await readSome(await known(s), save)));
    if (b.build) return send(res, 200, await page(await buildSome(await known(s), save)));
    if (b.learn) {   // research one model year nobody has asked about before, then apply it
      const g = await guides(s), y = g.need[0]; if (y) await learn(s, y);
      const fresh = await load(), kn = await known(fresh); return send(res, 200, await page(Object.keys(kn.guides).length ? await save((r) => regrade(r, kn)) : fresh));
    }
    if (b.factory !== undefined) {   // a factory record they looked up by VIN; only what it says about their must-haves is kept
      const t = String(b.factory).slice(0, 36000), c = book(s).list.find((x) => x.id === b.match); if (!c || !c.vin) return send(res, 404, { error: "That car isn't on the list any more." });
      if (!t.toUpperCase().includes(c.vin.slice(-7))) return send(res, 422, { error: "That doesn't include this car's VIN. Copy the whole results page, from the VIN down." });
      const kn = await known(s), fact = factory(t, { ...kn, year: +(c.car.match(/^\d{4}/) || [0])[0] }); if (!Object.keys(fact).length) return send(res, 422, { error: "None of your must-haves are in that. The seats are on the Vehicle tab and everything else is on the Options tab, so paste both." });
      return send(res, 200, await page(await save((r) => ({ ...r, list: r.list.map((x) => x.id === c.id ? settle({ ...x, fact: { ...x.fact, ...fact } }, kn) : x) }))));
    }
    if (b.photos) {   // the full photo set, fetched the first time someone opens that car, then kept
      const c = book(s).list.find((x) => x.id === b.match); if (!c || !c.vin || !book(s).published_at) return send(res, 404, { error: "No photos for that car." });
      if (c.photos) return send(res, 200, { photos: c.photos });
      const got = await photos(c.vin).catch(() => null); if (!got) return send(res, 502, { error: "Couldn't load the photos." });
      await save((r) => ({ ...r, list: r.list.map((x) => x.id === c.id ? { ...x, photos: got } : x) })); return send(res, 200, { photos: got });
    }
    const r = book(s), i = r.list.findIndex((x) => x.id === b.match);
    if (!r.published_at || i < 0) return send(res, 404, { error: "That car isn't on the list any more." });
    const pick = ["yes", "no"].includes(b.pick) ? b.pick : "", was = r.list[i].pick || "", told = r.list[i].told;
    const list = r.list.map((x, j) => j === i ? { ...x, pick, told: told || pick === "yes" } : x);
    if (pick !== was) await db(`spec_requests?id=eq.${m[1]}`, { method: "PATCH", body: { results: { ...r, list } } });
    const ops = env("OPS_REPLY_TO", false), c = r.list[i];
    if (pick === "yes" && !told && ops) await sendOps({ to: ops, replyTo: s.email, subject: `${s.name} is interested: ${c.car}`, text: `${s.name} <${s.email}>\n${c.car}${c.price ? " · $" + c.price.toLocaleString("en-US") : ""}\n${[c.dealer, c.city].filter(Boolean).join(", ")}\n${c.url}\n\nOut-the-door price wanted: ${s.wants_quote ? "yes" : "no"}\nOpen: ${siteUrl()}/admin/` });
    return send(res, 200, { ok: true });
  }
  const [r] = await db(`requests?id=eq.${m[1]}&select=id,created_at,status,name,zip,radius_mi,deal_type,deal,months,miles,due_at_signing,timing,sender,cars,user_note`);
  if (!r) { const [s] = await db(`spec_requests?id=eq.${m[1]}&select=*`); if (s) { const g = await guides(s); return send(res, 200, publicFinder({ ...s, guides: g.have, learn: g.need, learning: g.busy })); } }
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
