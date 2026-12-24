// Car finder lists: only published lists show, links are safe, and a person's picks survive every edit. Run: npm test
import assert from "node:assert"; import { Readable } from "node:stream";
Object.assign(process.env, { SUPABASE_URL: "http://db.test", SUPABASE_SERVICE_ROLE_KEY: "x", APP_SECRET: "s", SITE_URL: "https://specscout.io", ADMIN_KEY: "k" });
const { cleanMatch, change, publish, publicFinder } = await import("../api/_finder.js"), { viewToken } = await import("../api/_lib.js"), status = (await import("../api/status.js")).default, notify = (await import("../api/_admin/notify.js")).default;
let n = 0; const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
{ const m = cleanMatch({ car: "X5", price: "$45,900", miles: "32,100 mi", url: "javascript:alert(1)", checked: "A\nB", fit: "zzz" }); eq([m.url, m.price, m.miles, m.fit, m.checked], ["", 45900, 32100, "yes", ["A", "B"]]); }
const id = "22222222-2222-2222-2222-222222222222"; let row = { id, name: "Sam Rivera", email: "sam@example.com", make: "BMW", model: "X5", status: "searching", notes: "private", must: [], colors_out: [], zip: "33141", radius: "Anywhere", created_at: "2026-12-24T00:00:00Z", results: null };
row.results = change(row, { matches: [{ car: "A", price: 50000, url: "https://d.test/a" }, { car: "B", price: 40000, url: "https://d.test/b", fit: "near" }, { car: "again", url: "https://d.test/a" }, { nope: 1 }] }).results;
eq(row.results.list.map((m) => m.car), ["A", "B"], "same listing isn't added twice"); eq(change(row, { matches: [{}] }).error, "No cars found in that list."); eq(change(row, { match: { car: " " } }).error, "Add the car's name.");
{ const p = publicFinder(row); eq([p.list, p.published_at], [[], null], "drafts stay hidden"); assert(!/sam@|private|Rivera/.test(JSON.stringify(p))); }
globalThis.fetch = async (u, o = {}) => { u = String(u); if (!u.startsWith("http://db.test")) return { ok: false, status: 500, json: async () => ({}), text: async () => "{}" };
  let out = []; if (u.includes("spec_requests")) { if (o.method === "PATCH") Object.assign(row, JSON.parse(o.body)); out = [row]; } return { ok: true, status: 200, text: async () => JSON.stringify(out) }; };
const call = async (fn, method, url, body, headers = {}) => { const r = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), { method, url, headers }); let out = ""; const res = { setHeader() {}, end(x) { out = x; } }; await fn(r, res); return [res.statusCode, JSON.parse(out || "{}")]; };
const k = `${id}.${viewToken(id)}`, a = row.results.list[0].id;
eq((await call(status, "POST", "/api/status", { k, match: a, pick: "yes" }))[0], 404, "no picks on a draft"); eq((await call(status, "GET", "/api/status?k=" + id + "." + "x".repeat(32)))[0], 404);
{ const [c, j] = await call(notify, "POST", "/x", { table: "spec_requests", request_id: id }, { "x-admin-key": "k" }); eq([c, row.status, !!row.results.published_at], [502, "sent", true], "published even if the email fails"); assert(/their page/.test(j.error)); }
eq((await call(status, "GET", "/api/status?k=" + k))[1].list.map((m) => m.car), ["A", "B"], "confirmed first");
eq((await call(status, "POST", "/api/status", { k, match: a, pick: "yes" }))[0], 200); eq(row.results.list[0].pick, "yes");
row.results = change(row, { match: { ...row.results.list[0], price: 49000, pick: "no" } }).results; eq([row.results.list[0].price, row.results.list[0].pick], [49000, "yes"], "an edit keeps their pick");
row.results = change(row, { match: { ...row.results.list[0], gone: true } }).results; eq(publicFinder(row).list.map((m) => m.car), ["B", "A"], "sold cars go last"); assert(!("told" in publicFinder(row).list[1]));
row.results = change(row, { match_delete: a }).results; eq(row.results.list.length, 1); eq(publish(row).published_at, row.results.published_at);
console.log("ok", n, "finder checks");
