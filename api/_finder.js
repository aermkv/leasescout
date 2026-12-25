// Car finder lists: what the operator saves on a request, and what the person sees on their page.
// Stored in spec_requests.results as { note, published_at, list: [match] }. Nothing shows until it's published.
import crypto from "node:crypto";
import { cost, buildText, hasBuild, findCars, stillListed, hasSource } from "./_listings.js";
import { settle, unread, readPage, factory, openMusts } from "./_options.js";
import { show } from "./_guide.js";
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const int = (v, max = 1e7) => { const n = Math.round(Number(String(v == null ? "" : v).replace(/[^\d.]/g, ""))); return n > 0 && n < max ? n : null; };
const lines = (v, n = 12) => (Array.isArray(v) ? v : String(v || "").split(/[\n;]+/)).map((x) => str(x, 90)).filter(Boolean).slice(0, n);
export const MAX = 40;
const KEEP = ["vin", "carfax", "photo", "photos", "photoCount", "used", "cpo", "specs", "src", "seen", "page", "missing", "fact", "built"];   // from the listing source; the operator form never touches these

export function cleanMatch(b, old = {}) {
  const url = str(b.url, 600);
  return {
    id: old.id || crypto.randomBytes(6).toString("hex"), car: str(b.car, 120), price: int(b.price), miles: int(b.miles), color: str(b.color, 60),
    dealer: str(b.dealer, 120), city: str(b.city, 80), distance: int(b.distance, 5000), url: /^https?:\/\/[^\s"<>]+$/i.test(url) ? url : "",
    fit: ["near", "maybe"].includes(b.fit) ? b.fit : "yes", checked: lines(b.checked), unsure: lines(b.unsure), note: str(b.note, 400), otd: int(b.otd), gone: b.gone === true,
    ...Object.fromEntries(KEEP.filter((k) => old[k] !== undefined).map((k) => [k, old[k]])), ...(old.src ? { edited: true } : {}),
    ...(old.pick ? { pick: old.pick } : {}), ...(old.told ? { told: true } : {})
  };
}
export const book = (row) => { const r = row && row.results; return r && Array.isArray(r.list) ? r : { note: "", published_at: null, list: [] }; };

// Operator changes: one match added or edited, one removed, a whole list added, or the note. The person's own picks always survive.
export function change(row, b) {
  const r = book(row); let list = r.list.slice();
  if (b.match) {
    if (!str(b.match.car, 120)) return { error: "Add the car's name." };
    const i = list.findIndex((m) => m.id === b.match.id);
    if (i >= 0) list[i] = cleanMatch(b.match, list[i]); else list.push(cleanMatch(b.match));
  }
  if (b.match_delete) list = list.filter((m) => m.id !== b.match_delete);
  if (Array.isArray(b.matches)) {
    const add = b.matches.filter((m) => m && typeof m === "object" && str(m.car, 120)), have = new Set(list.map((m) => m.url).filter(Boolean));
    if (!add.length) return { error: "No cars found in that list." };
    for (const m of add) { const c = cleanMatch(m); if (c.url && have.has(c.url)) continue; have.add(c.url); list.push(c); }
  }
  if (list.length > MAX) return { error: `Keep it to ${MAX} cars.` };
  return { results: { ...r, list, ...(b.list_note !== undefined ? { note: str(b.list_note, 600) } : {}) } };
}
export const publish = (row, now = new Date().toISOString()) => ({ ...book(row), published_at: book(row).published_at || now, updated_at: now });

// The automatic search. Runs when the person first opens their page, then at most once a day while the request is fresh.
export function due(row, now = Date.now()) {
  const a = book(row).auto, age = now - new Date(row.created_at); if (!hasSource() || row.status === "closed" || age > 30 * 864e5) return false;
  if (!a || !a.at) return true; const since = now - new Date(a.at); return a.state === "running" ? since > 90e3 : since > (a.state === "failed" ? 15 * 60e3 : 20 * 3600e3);
}
export async function search(row, save, now = () => new Date().toISOString()) {
  const r = book(row); await save({ ...r, auto: { ...(r.auto || {}), at: now(), state: "running" } });
  let found, auto;
  try { found = await findCars(row); auto = { at: now(), state: "done", read: found.read, found: found.list.length }; }
  catch (e) { return save((fresh) => ({ ...fresh, auto: { ...(fresh.auto || {}), at: now(), state: "failed", error: String(e.message).slice(0, 240) } })); }
  return save((fresh) => merge(fresh, found.list, auto, row));
}
// Fresh listings update price and miles, but never undo a person's pick or an operator's edit. Cars that dropped out stay only if someone cared about them.
export function merge(r, found, auto, row = {}) {
  const by = new Map(found.map((m) => [m.vin, m])), list = [];
  for (const m of r.list) {
    const f = m.vin && by.get(m.vin);
    if (f) { by.delete(m.vin); list.push(m.edited ? { ...m, price: f.price || m.price, miles: f.miles || m.miles, gone: false, seen: auto.at } : settle({ ...m, ...f, gone: false, seen: auto.at }, row)); }
    else if (m.src !== "auto" || m.pick === "yes" || m.edited) list.push(m);
  }
  for (const f of by.values()) if (list.length < MAX) list.push({ id: crypto.randomBytes(6).toString("hex"), note: "", otd: null, gone: false, ...f, seen: auto.at });
  return { ...r, list, auto, ...(list.length ? { published_at: r.published_at || auto.at, updated_at: auto.at } : {}) };
}
// Reads the dealers' own pages for a batch of cars and folds in what they say. The page calls this until nothing is left.
export async function readSome(row, save, n = 10) {
  const list = unread(row, book(row).list).slice(0, n); if (!list.length) return row; const cache = new Map();
  const got = new Map(await Promise.all(list.map(async (m) => [m.id, await readPage(m, row, cache)])));
  return save((r) => ({ ...r, list: r.list.map((m) => got.has(m.id) && !m.edited && (!m.page || ((m.missing || []).length && !m.fact)) ? settle({ ...m, unsure: [...m.unsure, ...(m.missing || []).map((t) => t.split(":")[0])], page: got.get(m.id) }, row) : m) }));
}
// Factory records, when that's switched on: the best few unsettled cars per request, plus any the person marked Interested. Kept, so no car is paid for twice.
export const MAX_BUILDS = 12;
export const toBuild = (row, list) => { if (!hasBuild() || !(row.must || []).length) return []; const open = list.filter((m) => m.vin && m.src === "auto" && !m.built && !m.edited && !m.gone && (m.page || !m.url) && openMusts(m, row).length).sort((a, b) => (b.pick === "yes") - (a.pick === "yes") || cost(a) - cost(b)), left = MAX_BUILDS - list.filter((m) => m.built).length; return open.filter((m, i) => m.pick === "yes" || i < left); };
export async function buildSome(row, save, n = 6) {
  const list = toBuild(row, book(row).list).slice(0, n); if (!list.length) return row; const at = new Date().toISOString();
  const got = new Map(await Promise.all(list.map(async (m) => { try { return [m.id, factory(await buildText(m.vin), { ...row, year: +(m.car.match(/^\d{4}/) || [0])[0] })]; } catch { return [m.id, {}]; } })));
  return save((r) => ({ ...r, list: r.list.map((m) => got.has(m.id) ? settle({ ...m, built: at, ...(Object.keys(got.get(m.id)).length ? { fact: { ...got.get(m.id), ...m.fact } } : {}) }, row) : m) }));
}
// A guide arrived: apply it to every car already on the list.
export const regrade = (r, row) => ({ ...r, list: r.list.map((m) => m.src === "auto" && !m.edited ? settle(m, row) : m) });
export async function goneNow(list) { const out = []; for (const m of list.filter((x) => x.vin && x.pick === "yes" && !x.gone).slice(0, 5)) if ((await stillListed(m.vin)) === false) out.push(m.id); return out; }

// Only what the person needs: no email, private notes or drafts.
export function publicFinder(row) {
  const r = book(row), live = !!r.published_at;
  const FIT = ["yes", "maybe", "near"], a = r.auto || {};
  const p = (k) => row[k] ?? null, order = (a, b) => (a.gone - b.gone) || (FIT.indexOf(a.fit) - FIT.indexOf(b.fit)) || (b.checked.length - a.checked.length) || (cost(a) - cost(b));
  return { kind: "finder",
    request: { name: String(row.name || "").split(" ")[0], created_at: row.created_at, make: p("make"), model: p("model"), trim: p("trim"), condition: p("condition"), year_min: p("year_min"), year_max: p("year_max"), max_price: p("max_price"), max_miles: p("max_miles"),
      must: row.must || [], colors_out: row.colors_out || [], details: p("details"), prefs: p("prefs"), zip: p("zip"), radius: p("radius"), wants_quote: !!row.wants_quote, searching: row.status !== "new", closed: row.status === "closed" },
    note: live ? r.note || "" : "", published_at: live ? r.published_at : null, updated_at: live ? r.updated_at || r.published_at : null, due: due(row), auto: a.at ? { at: a.at, state: a.state, read: a.read || 0 } : null, source: hasSource(), unread: live ? unread(row, r.list).length : 0, guides: live ? show(row.guides || {}, row.must || []) : [], build: live ? toBuild(row, r.list).length : 0, learn: live ? row.learn || [] : [], learning: !!row.learning, list: live ? r.list.map(({ told, edited, src, page, fact, built, ...m }) => ({ ...m, live: src === "auto", fact: !!fact, read: page ? page.state === "read" : null, sticker: (page && page.sticker) || "" })).sort(order) : [] };
}
