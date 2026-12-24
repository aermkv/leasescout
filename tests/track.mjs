// Tracking: the numbers are added up correctly, tests are left out, and nothing breaks before the database is updated. Run: npm test
import assert from "node:assert"; import { Readable } from "node:stream";
Object.assign(process.env, { SUPABASE_URL: "http://db.test", SUPABASE_SERVICE_ROLE_KEY: "x", APP_SECRET: "s", SITE_URL: "https://specscout.io", ADMIN_KEY: "k" });
const { stats, isTest, middle } = await import("../assets/js/stats.js"), { assign, stamps } = await import("../api/_admin/offer.js");
const { sign, saveWith } = await import("../api/_lib.js"), event = (await import("../api/event.js")).default;
let n = 0; const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };

eq([isTest({ name: "TEST Anton" }), isTest({ name: "Tester McGee" }), isTest({ name: "Ann", is_test: true }), isTest({ name: "Test", is_test: false })], [true, false, true, false]);
eq([middle([3, 1, null, 2]), middle([4, 1]), middle([])], [2, 2.5, null]);
// Random but even: after 30 dealers each voice has exactly 10
const used = []; for (let i = 0; i < 30; i++) used.push(assign(["a", "b", "c"], used)); eq(["a", "b", "c"].map((v) => used.filter((u) => u === v).length), [10, 10, 10]);
// Dates
eq(stamps("planned", {}, null, false, "N"), { sent_at: null, replied_at: null, quoted_at: null });
eq(stamps("quoted", {}, { sent_at: "S" }, true, "N"), { sent_at: "S", replied_at: "N", quoted_at: "N" });
eq(stamps("negotiating", {}, null, false, "N").quoted_at, null);
eq(stamps("replied", { sent_at: "2026-12-01T10:00:00Z" }, { sent_at: "S" }, false, "N").sent_at, "2026-12-01T10:00:00.000Z");
eq(stamps("passed", {}, { sent_at: "S", replied_at: null }, false, "N"), { sent_at: "S", replied_at: null, quoted_at: null });

const lease = (monthly) => ({ type: "lease", monthly, das: 0, term: 36, msrp: 50000 });
const quotes = [
  { name: "Ann", created_at: "2026-12-01T00:00:00Z", minutes: 40, offers: [
    { sender: "scout", voice: "brief", split: "sender,voice", sent_at: "2026-12-01T02:00:00Z", replied_at: "2026-12-01T06:00:00Z", quoted_at: "2026-12-02T00:00:00Z", first_offer: lease(799), offer: lease(589) },
    { sender: "gmail", voice: "friendly", split: "sender,voice", sent_at: "2026-12-01T02:00:00Z" },
    { sender: "scout", voice: "brief", split: "", sent_at: "2026-12-01T02:00:00Z", replied_at: "2026-12-01T03:00:00Z" },
    { sender: "scout", voice: "brief", split: "voice" }] },
  { name: "TEST", created_at: "2026-12-01T00:00:00Z", minutes: 999, offers: [{ sender: "scout", split: "sender", sent_at: "2026-12-01T02:00:00Z" }] }];
const grades = [
  { source: "ai-read", corrections: { read: ["msrp", "monthly", "das", "term"], ok: true, fixes: { das: { from: 1, to: 2 } }, added: ["mf"] } },
  { source: "ai-read", corrections: { read: ["msrp"] } }, { source: "ai-read", is_test: true, corrections: { read: ["msrp"], ok: true } }];
const funnel = [{ step: "start", src: "reddit", n: 8 }, { step: "start", src: "direct", n: 2 }, { step: "start:sent", src: "reddit", n: 3 }, { step: "visit", src: "reddit", n: 20 }];
const s = stats({ quotes, grades, funnel });
eq([s.service.requests, s.service.tests, s.service.dealers, s.service.minutes, s.service.quotesEach, s.service.firstQuote], [1, 1, 3, 40, 1, 24]);
eq(Math.round(s.service.leaseMove), 210);
eq([s.senders[0].sent, s.senders[0].replyPct, s.senders[0].replyHours, s.senders[1].sent, s.senders[1].replied], [1, 100, 4, 1, 0], "only randomly assigned dealers are compared");
eq([s.reading.reads, s.reading.checked, s.reading.fields, s.reading.fixes, s.reading.missed, s.reading.accuracy], [2, 1, 4, 1, 1, 75]);
eq([s.paths[0].rows[0].n, s.paths[0].rows[5].pct], [10, 30]); eq(s.sources[0], { src: "reddit", visits: 20, sent: 3, graded: 0 });
assert(!/NaN|Infinity/.test(JSON.stringify(stats({ quotes: [], grades: [], funnel: null }))));

// The endpoint, with a stand-in database
let calls = [], reply = () => [200, []]; globalThis.fetch = async (u, o) => { calls.push([o.method, String(u).split("/v1/")[1], o.body && JSON.parse(o.body)]); const [st, b] = reply(o, u); return { ok: st < 300, status: st, text: async () => JSON.stringify(b) }; };
const post = async (b, h = {}) => { calls = []; const r = Object.assign(Readable.from([Buffer.from(JSON.stringify(b))]), { method: "POST", headers: h }), res = { setHeader() {}, end() {} }; await event(r, res); return res.statusCode; };
const v = "a".repeat(20);
eq(await post({ v, step: "start", src: "x<script>" }), 204); eq(calls[0][2], { visit: v, step: "start", src: "xscript", is_test: false });
await post({ v, step: "nonsense" }); eq(calls.length, 0); await post({ v: "me@x.com", step: "start" }); eq(calls.length, 0); await post({ v, step: "start" }, { origin: "https://evil.test" }); eq(calls.length, 0);
const id = "11111111-1111-1111-1111-111111111111"; reply = (o) => [200, o.method === "GET" ? [{ offer: { type: "lease", msrp: 50000, apr: 5, monthly: 500 }, corrections: { read: ["msrp"] } }] : []];
await post({ read: id, token: "bad", fixes: { msrp: "1" } }); eq(calls.length, 0);
await post({ read: id, token: sign("read:" + id), ok: true, fixes: { msrp: "51,000", mf: "5", das: "1000", car: "secret", evil: "x" } });
{ const c = calls[1][2].corrections; delete c.at; eq(c, { read: ["msrp"], ok: true, fixes: { msrp: { from: 50000, to: 51000 } }, added: ["das"], final: { msrp: 51000, das: 1000 }, car: false }); }
reply = () => [200, [{ offer: { type: "lease", msrp: 50000 }, corrections: { ok: true } }]]; await post({ read: id, token: sign("read:" + id), fixes: { msrp: "1" } }); eq(calls.length, 1, "nothing changes after someone confirms");
// Which version of an upload is used as a comparison
const { settled, findComps } = await import("../api/_comps.js"), up = { type: "lease", msrp: 31000, monthly: 400, das: 336, term: 36, first_in_das: true };
eq(settled({ offer: up }), up); eq(settled({ offer: up, is_test: true }), null); eq(settled({ offer: up, corrections: { final: { monthly: 1 } } }), null); eq(settled({ offer: up, corrections: { ok: true, car: true } }), null);
eq(settled({ offer: up, corrections: { ok: true, final: { monthly: 337, first_in_das: false, das: null } } }), { type: "lease", msrp: 31000, monthly: 337, term: 36, first_in_das: false });
reply = (o, u) => [200, String(u).includes("grade_requests") ? [{ id: "g", car: "2027 Honda HR-V Sport AWD", ip_hash: "h", created_at: new Date().toISOString(), offer: up, corrections: { ok: true, final: { monthly: 337 } } }] : []];
eq((await findComps("2027 Honda HR-V EX-L", { msrp: 32000, term: 36 })).list.filter((c) => c.src === "graded").map((c) => c.monthly), [337], "the corrected payment is the one others see");
reply = () => [500, {}]; eq(await post({ v, step: "start" }), 204, "a database error never reaches the visitor");
// Before the SQL has been run, rows still save without the new columns
reply = (o) => (o.body.includes("is_test") ? [400, { code: "PGRST204", message: "Could not find the 'is_test' column" }] : [200, [{ id: 1 }]]);
eq(await saveWith("requests", "POST", { a: 1 }, { is_test: true }), [{ id: 1 }]);
reply = () => [409, { message: "duplicate" }]; await assert.rejects(saveWith("requests", "POST", { a: 1 }, { is_test: true }));
console.log("ok", n, "tracking checks");
