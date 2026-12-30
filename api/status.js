// GET /api/status?k=<id>.<token> — what the user sees on their request page (/r/<id>.<token>).
// Car finder requests use the same links; POST { k, match, pick } saves "Interested" or "Not for me" on one of their cars.
import { handle, send, readJson, db, viewToken, ownKey, siteUrl, env } from "./_lib.js";
import { whoIs } from "./account.js";
import { approve, autoSend, setConsent, withSign, trust, redo, correct, formSent, formFor, needsForm, paper } from "./_agent.js";
import { forShopper, latest } from "./_learn.js";
import { isTest } from "../assets/js/stats.js";
import { publicFinder, book, due, search, goneNow, readSome, regrade, buildSome } from "./_finder.js";
import { photos } from "./_listings.js";
import { factory, settle } from "./_options.js";
import { guides, learn } from "./_guide.js";
import { sendOps } from "./_mail.js";
import { gradeOffer, rankValue } from "../assets/js/grade.js";
import crypto from "node:crypto";

const eqs = (x, y) => { const a = Buffer.from(String(x || "")), b = Buffer.from(String(y || "")); return a.length === b.length && crypto.timingSafeEqual(a, b); };
// The person whose request it is: they have the key we emailed them, or they're signed in with that address.
const isOwner = (req, r) => eqs(req.headers["x-own"], ownKey(r.id)) || (!!r.email && whoIs(req) === String(r.email).toLowerCase());
const STAGES = ["new", "reviewing", "outreach", "comparing", "negotiating", "delivered", "closed"];
export default handle(async (req, res) => {
  if (req.method !== "GET" && req.method !== "POST") return send(res, 405, { error: "Use GET or POST" });
  const b = req.method === "POST" ? await readJson(req, 40000) : null;
  const k = String(b ? b.k || "" : new URL(req.url, "http://x").searchParams.get("k") || "");
  const m = k.match(/^([0-9a-f-]{36})\.([A-Za-z0-9_-]{32})$/);
  const ok = m && (() => { const a = Buffer.from(viewToken(m[1])), b = Buffer.from(m[2]); return a.length === b.length && crypto.timingSafeEqual(a, b); })();
  if (!ok) return send(res, 404, { error: "We couldn't find that request. Check the link in your confirmation email." });
  if (b && (b.approve || b.drop || b.redo || b.form || b.fix || typeof b.auto === "boolean" || typeof b.forms === "boolean")) {   // approving emails: the owner only
    if (!/^application\/json/i.test(String(req.headers["content-type"] || ""))) return send(res, 415, { error: "Use JSON" });
    const [r] = await db(`requests?id=eq.${m[1]}&select=*`); if (!r) return send(res, 404, { error: "We couldn't find that request." });
    if (!isOwner(req, r)) return send(res, 403, { error: "Open the link we emailed you, or sign in, to approve emails." });
    const mine = await db(`agent_messages?request_id=eq.${r.id}&direction=eq.out&status=eq.draft&select=id,body`);
    if (typeof b.forms === "boolean") { const c = await setConsent(r.id, { forms: b.forms, forms_ok_at: new Date().toISOString() }); return send(res, 200, { forms: c.forms }); }
    if (b.form) { const x = await formSent(r, String(b.form)); return send(res, x.error ? 400 : 200, x); }
    if (b.fix) { if (b.fix.keep) { await db(`requests?id=eq.${r.id}`, { method: "PATCH", body: { agent: { ...(r.agent || {}), fix: { ...((r.agent || {}).fix || {}), done: true } } } }); return send(res, 200, { ok: true, drafts: 0 }); } const x = await correct(r, String(b.fix.car || ""), String(b.fix.now || "")); return send(res, x.error ? 400 : 200, x); }
    if (b.redo) { if (!mine.some((x) => x.id === b.redo)) return send(res, 404, { error: "We couldn't find that email." }); const x = await redo(b.redo, String(b.note || "").trim().slice(0, 500), b.answer && typeof b.answer === "object" ? { q: String(b.answer.q || ""), a: String(b.answer.a || "").trim() } : null); return send(res, x.error ? 400 : 200, x); }
    if (b.drop) { if (mine.some((x) => x.id === b.drop)) await db(`agent_messages?id=eq.${b.drop}&status=eq.draft`, { method: "PATCH", body: { status: "discarded" } }); return send(res, 200, { ok: true }); }
    if (typeof b.auto === "boolean") { const consent = await setConsent(r.id, { auto: b.auto, auto_at: new Date().toISOString() }); return send(res, 200, { auto: b.auto, sent: b.auto ? await autoSend({ ...r, consent }) : 0 }); }
    const items = [];
    for (const x of (Array.isArray(b.approve) ? b.approve : []).slice(0, 30)) {
      const d = mine.find((y) => x && y.id === x.id); if (!d) continue; const text = typeof x.body === "string" ? x.body.trim() : "";
      if (text && text !== d.body) { if (text.length > 3000) return send(res, 422, { error: "Keep it under 3,000 characters." }); if (/https?:\/\/|www\./i.test(text)) return send(res, 422, { error: "Leave links out. Dealers' filters often block them." }); }
      items.push({ id: d.id, ...(text ? { body: text } : {}) });
    }
    return send(res, 200, { results: await approve(items) });
  }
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
  const [r] = await db(`requests?id=eq.${m[1]}&select=id,created_at,status,name,zip,radius_mi,deal_type,deal,months,miles,due_at_signing,timing,sender,cars,user_note,email,consent,is_test,agent`);
  if (!r) { const [s] = await db(`spec_requests?id=eq.${m[1]}&select=*`); if (s) { const g = await guides(s); return send(res, 200, publicFinder({ ...s, guides: g.have, learn: g.need, learning: g.busy })); } }
  if (!r) return send(res, 404, { error: "We couldn't find that request." });
  const want = (new URL(req.url, "http://x").searchParams.get("file") || "").match(/^([0-9a-f-]{36})\.(\d{1,2})$/);
  if (want) {   // a window sticker or price sheet the dealer attached: only the person whose request it is
    if (!isOwner(req, r)) return send(res, 403, { error: "Open the link we emailed you, or sign in, to see this." });
    const [o] = await db(`offers?id=eq.${want[1]}&request_id=eq.${r.id}&select=agent`), f = o && await paper(o, Number(want[2])).catch((e) => { console.error("paper", e.message); return null; });
    if (!f) return send(res, 404, { error: "We couldn't open that file." }); if (f.data.length > 4.3e6) return send(res, 413, { error: "That file is too big to open here. Email hello@specscout.io and we'll send it." });
    res.statusCode = 200; res.setHeader("content-type", f.type); res.setHeader("content-disposition", `inline; filename="${f.name.replace(/[^\w. -]/g, "_")}"`); res.setHeader("x-content-type-options", "nosniff"); res.setHeader("cache-control", "private, no-store"); return res.end(f.data);
  }
  const offers = await db(`offers?request_id=eq.${m[1]}&visible=is.true&stage=neq.planned&select=id,created_at,updated_at,dealer,dealer_city,car,stage,offer,grade,note,agent&order=created_at.asc`);
  // Graded fresh on every visit, so a grader fix reaches quotes that came in earlier. The comparison offers saved with the grade are kept.
  for (const o of offers) if (o.offer && o.grade && o.grade.grade) { try { const g = o.grade; o.grade = gradeOffer(o.offer, g.comps || g.sales || g.market ? { list: g.comps || [], discounts: [], sales: g.sales, market: g.market } : null); } catch (e) { console.error("regrade", e.message); } }
  // A dealer who priced two cars has two offers to compare.
  const extra = offers.filter((o) => o.stage !== "passed").flatMap((o) => ((o.agent || {}).alts || []).map((a, i) => { let grade = a.grade; try { grade = gradeOffer(a.offer, null); } catch { /* keep the saved one */ } return { id: `${o.id}:${i + 1}`, updated_at: o.updated_at, dealer: o.dealer, dealer_city: o.dealer_city, stage: o.stage, note: null, car: a.car, offer: a.offer, grade, alt: true }; }));
  const ranked = [...offers, ...extra].filter((o) => rankValue(o.grade) != null && o.stage !== "passed").sort((a, b) => rankValue(a.grade) - rankValue(b.grade));
  const pick = (o, keys) => Object.fromEntries(keys.map((x) => [x, o[x]]));
  const own = isOwner(req, r), msgs = await db(`agent_messages?request_id=eq.${m[1]}&status=neq.discarded&select=id,offer_id,created_at,sent_at,direction,kind,status,to_addr,subject,body,flags,error&order=created_at.asc&limit=300`).catch(() => []), waiting = msgs.filter((x) => x.status === "draft").length;
  const names = own ? await db(`offers?request_id=eq.${m[1]}&select=*`) : [];
  send(res, 200, {
    own, waiting, ...(own ? { forms_ok: !!(r.consent || {}).forms, forms: isTest(r) || r.status === "closed" ? [] : names.filter(needsForm).map((o) => formFor(r, o)), fix: (r.agent || {}).fix && !r.agent.fix.done && r.agent.fix.now ? r.agent.fix : null, fixed: (r.agent || {}).fix && r.agent.fix.done && r.agent.fix.self ? r.agent.fix : null, mail: { auto: !!(r.consent || {}).auto, test: isTest(r), closed: r.status === "closed", messages: msgs.map((x) => { const o = names.find((y) => y.id === x.offer_id) || {}; return { ...pick(x, ["id", "offer_id", "direction", "kind", "status", "subject", "body", "flags", "error"]), ...(x.status === "draft" ? { body: withSign(x.body, x.kind) } : {}), at: x.sent_at || x.created_at, dealer: o.dealer, city: o.dealer_city, car: o.car, to: x.direction === "out" ? x.to_addr : "", page: o.email_page, addr: x.direction === "out" && x.kind === "first" ? trust(o, x) : "" }; }) } } : {}),
    request: { ...pick(r, ["created_at", "zip", "radius_mi", "deal_type", "deal", "months", "miles", "due_at_signing", "timing", "sender", "cars", "user_note"]),
      name: String(r.name || "").split(" ")[0], stage: Math.max(0, STAGES.indexOf(r.status)) },
    offers: [...offers.map((o) => pick(o, ["id", "updated_at", "dealer", "dealer_city", "car", "stage", "offer", "grade", "note"])).map((o, i) => ({ ...o, bounced: !!(offers[i].agent || {}).bounced, stickers: (offers[i].agent || {}).stickers || [], ...(own ? { read: forShopper(latest(offers[i])), files: ((offers[i].agent || {}).files || []).map((f, n) => ({ n, name: f.name, kind: f.kind, car: f.car, pdf: f.t === "application/pdf" })).filter((f) => f.pdf || f.kind !== "other") } : {}) })), ...extra], best: ranked[0] ? ranked[0].id : null
  });
});
