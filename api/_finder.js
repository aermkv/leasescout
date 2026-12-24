// Car finder lists: what the operator saves on a request, and what the person sees on their page.
// Stored in spec_requests.results as { note, published_at, list: [match] }. Nothing shows until it's published.
import crypto from "node:crypto";
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const int = (v, max = 1e7) => { const n = Math.round(Number(String(v == null ? "" : v).replace(/[^\d.]/g, ""))); return n > 0 && n < max ? n : null; };
const lines = (v, n = 12) => (Array.isArray(v) ? v : String(v || "").split(/[\n;]+/)).map((x) => str(x, 90)).filter(Boolean).slice(0, n);
export const MAX = 40;

export function cleanMatch(b, old = {}) {
  const url = str(b.url, 600);
  return {
    id: old.id || crypto.randomBytes(6).toString("hex"), car: str(b.car, 120), price: int(b.price), miles: int(b.miles), color: str(b.color, 60),
    dealer: str(b.dealer, 120), city: str(b.city, 80), distance: int(b.distance, 5000), url: /^https?:\/\/[^\s"<>]+$/i.test(url) ? url : "",
    fit: b.fit === "near" ? "near" : "yes", checked: lines(b.checked), unsure: lines(b.unsure), note: str(b.note, 400), otd: int(b.otd), gone: b.gone === true,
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

// Only what the person needs: no email, private notes or drafts.
export function publicFinder(row) {
  const r = book(row), live = !!r.published_at;
  const p = (k) => row[k] ?? null, order = (a, b) => (a.gone - b.gone) || ((a.fit === "near") - (b.fit === "near")) || ((a.otd || a.price || 1e9) - (b.otd || b.price || 1e9));
  return { kind: "finder",
    request: { name: String(row.name || "").split(" ")[0], created_at: row.created_at, make: p("make"), model: p("model"), trim: p("trim"), condition: p("condition"), year_min: p("year_min"), year_max: p("year_max"), max_price: p("max_price"), max_miles: p("max_miles"),
      must: row.must || [], colors_out: row.colors_out || [], details: p("details"), prefs: p("prefs"), zip: p("zip"), radius: p("radius"), wants_quote: !!row.wants_quote, searching: row.status !== "new", closed: row.status === "closed" },
    note: live ? r.note || "" : "", published_at: live ? r.published_at : null, updated_at: live ? r.updated_at || r.published_at : null, list: live ? r.list.map(({ told, ...m }) => m).sort(order) : [] };
}
