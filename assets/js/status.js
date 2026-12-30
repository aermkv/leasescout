// The user's request page: /r/<id>.<token> (or /r/demo for an example).
import { renderFinder, finderDemo } from "./shortlist.js";
import { gradeOffer, compsHtml, optionsHtml, rankValue, money, pct } from "./grade.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const day = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const STEPS = [
  ["Received", "We have your request."],
  ["Dealers chosen", "Dealers in your area with the car you want."],
  ["Emails approved", "Every dealer gets the same itemized ask."],
  ["Comparing & negotiating", "Quotes graded, and pushback drafted for you."],
  ["Best offers ready", "Pick one, or we keep pushing."]
];
const STAGE_TO_STEP = [0, 1, 2, 3, 3, 4, 4]; // new reviewing outreach comparing negotiating delivered closed
const OFFER_STAGE = { contacted: "Waiting", replied: "Replied", quoted: "Quoted", negotiating: "Negotiating", final: "Final offer", passed: "Passed" };

function demo() {
  const o = (x) => ({ ...x, grade: gradeOffer(x.offer) });
  const offers = [
    o({ id: "a", dealer: "Bayshore BMW", dealer_city: "Miami, FL", car: "2027 BMW X5 xDrive40i", stage: "negotiating", updated_at: "2026-12-19T15:00:00Z",
      note: "Sent them the $812/mo Q7 quote and asked them to beat it.",
      offer: { type: "lease", msrp: 72450, selling: 66900, term: 36, miles: 10000, monthly: 879, das: 879, mf: 0.00215, residual_pct: 57, acq_fee: 995, doc_fee: 999, addons: 0, tax_in_monthly: "yes" } }),
    o({ id: "b", dealer: "Coral Way Audi", dealer_city: "Coral Gables, FL", car: "2027 Audi Q7 45 TFSI Premium Plus", stage: "quoted", updated_at: "2026-12-19T13:00:00Z",
      offer: { type: "lease", msrp: 68200, selling: 63100, term: 36, miles: 10000, monthly: 812, das: 812, mf: 0.0018, residual_pct: 55, acq_fee: 1095, doc_fee: 899, addons: 0, tax_in_monthly: "yes" } }),
    o({ id: "c", dealer: "North Dade BMW", dealer_city: "Aventura, FL", car: "2027 BMW X5 xDrive40i", stage: "quoted", updated_at: "2026-12-18T21:00:00Z",
      note: "Added a $895 ceramic coating and a marked-up rate. The email below asks them to remove both.",
      offer: { type: "lease", msrp: 71900, selling: 69400, term: 36, miles: 10000, monthly: 949, das: 2500, mf: 0.0026, residual_pct: 57, acq_fee: 1295, doc_fee: 999, addons: 895, tax_in_monthly: "yes", addon_names: "Ceramic coating" } }),
    { id: "d", dealer: "Gulf Coast Audi", dealer_city: "Fort Lauderdale, FL", car: "2027 Audi Q7 45 TFSI Premium Plus", stage: "replied", note: "Asked you to come in. We asked for numbers by email instead.", updated_at: "2026-12-18T18:00:00Z" },
    { id: "e", dealer: "Palm Beach BMW", dealer_city: "West Palm Beach, FL", car: "2027 BMW X5 xDrive40i", stage: "contacted", updated_at: "2026-12-17T16:00:00Z" },
    { id: "f", dealer: "Biscayne Audi", dealer_city: "North Miami, FL", car: "2027 Audi Q7 45 TFSI Premium Plus", stage: "contacted", updated_at: "2026-12-17T16:00:00Z" }
  ];
  const ranked = offers.filter((x) => rankValue(x.grade) != null).sort((a, b) => rankValue(a.grade) - rankValue(b.grade));
  return {
    demo: true,
    request: { name: "Sam", created_at: "2026-12-16T14:00:00Z", stage: 4, deal_type: "lease", zip: "33141", radius_mi: 50, months: 36, miles: "10,000", due_at_signing: "$0",
      deal: { terms: [36, 39], promoted_term: true, credit: "Excellent (740+)", no_addons: true, incentives: ["I own this brand now"] }, sender: "scout",
      cars: [{ make: "BMW", model: "X5", trim: "xDrive40i", pkgs: ["Premium Package"], feats: ["Ventilated seats", "360° camera"] }, { make: "Audi", model: "Q7", trim: "45 TFSI Premium Plus", feats: ["Third row"] }],
      user_note: "Coral Way Audi's Q7 is in front at $812/mo with nothing down beyond the first payment. Bayshore BMW has those numbers and has been asked to beat them on the X5. One pushback email is waiting for your OK below." },
    offers, best: ranked[0] && ranked[0].id, own: true,
    mail: { auto: false, test: false, messages: [
      { id: "m1", offer_id: "c", direction: "out", kind: "press", status: "draft", dealer: "North Dade BMW", city: "Aventura, FL", to: "sales@northdadebmw.example", subject: "Re: 2027 BMW X5 lease quote", flags: [], body: "Hi,\nThanks for sending the numbers. I have a written quote on a comparable X5 at $879 a month with $879 due at signing. Could you take off the $895 ceramic coating and use the base money factor? If that gets you close, I'd like to keep talking.\nThanks,\nSam" },
      { id: "m2", offer_id: "d", direction: "out", kind: "first", status: "sent", at: "2026-12-17T15:00:00Z", subject: "2027 Audi Q7 lease quote", body: "Hi there,\nI'm comparing written lease quotes on the 2027 Audi Q7: 36 or 39 months, 10,000 miles a year, $0 due at signing. Please include the selling price, money factor and each fee.\nThank you,\nSam" },
      { id: "m3", offer_id: "d", direction: "in", kind: "dealer", status: "received", at: "2026-12-18T18:00:00Z", subject: "Re: 2027 Audi Q7 lease quote", body: "Hi Sam, best way to get our lowest price is to stop by. When can you come in?" },
      { id: "m4", offer_id: "d", direction: "out", kind: "reply", status: "sent", at: "2026-12-18T19:00:00Z", subject: "Re: 2027 Audi Q7 lease quote", body: "Happy to come in once the numbers are in writing. Could you send the selling price, money factor and fees by email?\nThanks,\nSam" }] }
  };
}

// The owner's key arrives in the emailed link (#k=…). It stays in this browser and isn't left in the address bar.
let KEY = "", OWN = "", DATA = null, said = ""; const typed = {}, picks = {}, shown = {};
// Two groups. "Check first" (an address that isn't at the dealer's own domain, or wording our checks flagged) stays off until the shopper switches it on.
const wording = (x) => (x.flags || []).filter((f) => !/search result/.test(f)), check = (x) => x.addr === "other" || wording(x).length > 0;
const rank = (x) => (check(x) ? 2 : ["domain", "name"].includes(x.addr) ? 1 : 0);
const drafts = (d) => (d.mail ? d.mail.messages.filter((x) => x.status === "draft").sort((a, b) => rank(a) - rank(b)) : []), on = (x) => picks[x.id] ?? !check(x);
const sendLabel = (d) => { const l = drafts(d), n = l.filter(on).length; return n ? `Send ${n === l.length && n > 1 ? "all " : ""}${n} email${n > 1 ? "s" : ""}` : "None switched on"; };
const KIND = { first: "First email", nudge: "Follow-up", reply: "Reply", press: "Asking for a better deal", fix: "Correction", dealer: "Dealer", shopper: "You", bounce: "Bounced" };
function ownKey(id) {
  const h = (location.hash.match(/k=([\w-]{32})/) || [])[1]; try { if (h) localStorage.setItem("ss-own-" + id, h); OWN = h || localStorage.getItem("ss-own-" + id) || ""; } catch { OWN = h || ""; }
  if (h) history.replaceState(null, "", location.pathname + location.search);
}
async function act(body, done) {
  if (DATA.demo) { said = "This is an example, so nothing is sent."; return render(DATA); }
  said = body.redo ? "Rewriting. This can take a minute…" : "Working…"; render(DATA);
  try {
    const r = await fetch("/api/status", { method: "POST", headers: { "content-type": "application/json", "x-own": OWN }, body: JSON.stringify({ k: KEY, ...body }) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "That didn't work. Try again in a minute.");
    said = done(j); await load();
  } catch (e) { said = e.message; render(DATA); }
}
const sentLine = (j) => { const l = j.results || [], ok = l.filter((x) => x.ok).length, bad = l.find((x) => !x.ok); return `${ok ? `${ok} email${ok > 1 ? "s" : ""} sent.` : ""}${bad ? ` ${l.length - ok} not sent: ${bad.error}.` : ""}`.trim() || "Nothing to send."; };
const where = (x) => (x.page ? ` <a href="${esc(x.page)}" target="_blank" rel="noopener noreferrer">See where we found it</a>` : "");
const group = (name, n, text, list) => (n ? `<div class="grp"><h3>${name} <span>${n}</span></h3><p class="dim">${text}</p>${list.map(card).join("")}</div>` : "");
// What the dealer said, right above the answer to it.
// The analysis, in a few plain lines, then what they actually wrote.
const readOf = (x) => { const o = DATA.offers.find((y) => y.id === x.offer_id), a = o && o.read; return a && (a.noticed.length || a.plan) ? `<div class="read"><p class="mono faint">What we noticed</p>${a.noticed.length ? `<ul>${a.noticed.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}${a.plan ? `<p><b>So:</b> ${esc(a.plan)}</p>` : ""}</div>` : ""; };
const papersFor = (x) => { const o = DATA.offers.find((y) => y.id === x.offer_id); return o && o.files && o.files.length ? papers({ ...o, stickers: [] }) : ""; };
const ONLY = /only you can answer: ?/, qs = (x) => (x.flags || []).filter((f) => ONLY.test(f)).map((f) => f.split(ONLY)[1]);
const theirs = (x) => { const m = DATA.mail.messages.filter((y) => y.offer_id === x.offer_id && y.direction === "in" && y.body).pop(); return m ? `<div class="msg in"><p class="mono faint">${esc(x.dealer || "Dealer")} · ${day(m.at)}</p><p>${esc(m.body)}</p></div>` : ""; };
const card = (x) => { const l = drafts(DATA); return `<div class="dm${on(x) ? "" : " off"}" data-m="${x.id}"><label class="sw"><span class="mono">${on(x) ? "Send" : "Off"}</span><input type="checkbox" role="switch" data-pick ${on(x) ? "checked" : ""} aria-label="Send the email to ${esc(x.dealer || "this dealer")}"><i aria-hidden="true"></i></label>
      <details class="why" ${shown[x.id] ?? (l.length === 1 || (["reply", "press"].includes(x.kind) && l.filter((y) => ["reply", "press"].includes(y.kind)).length === 1) || wording(x).length || typed[x.id] != null) ? "open" : ""}><summary><b>${esc(x.dealer || "Dealer")}</b><span class="dim">${esc([KIND[x.kind] || "Email", x.city].filter(Boolean).join(" · "))}</span>${x.to ? `<span class="to">${esc(x.to)}</span>` : ""}${x.addr === "other" ? `<span class="warnline">This address may be shared by a group of dealers or belong to someone else. Make sure it's right.${where(x)}</span>` : x.addr === "domain" ? `<span class="okline">Address is at the dealer's own domain.${where(x)}</span>` : x.addr === "name" ? `<span class="okline">Address matches the dealer's name.${where(x)}</span>` : x.addr === "site" ? `<span class="okline">Address confirmed on the dealer's site</span>` : ""}</summary>
      <div class="draft">${theirs(x)}${papersFor(x)}${readOf(x)}${qs(x).map((q, i) => `<div class="redo q"><label class="mono faint" for="q-${x.id}-${i}">They asked: ${esc(q)}</label><div><input id="q-${x.id}-${i}" type="text" maxlength="200" data-q="${esc(q)}" placeholder="Your answer"><button type="button" class="btn small ghost" data-go="answer">Add my answer</button></div></div>`).join("")}${wording(x).filter((f) => !ONLY.test(f)).map((f) => `<p class="warnline">Check first: ${esc(f)}${/[.?!]$/.test(f) ? "" : "."}</p>`).join("")}${x.error ? `<p class="warnline">Didn't send: ${esc(x.error)}</p>` : ""}
        <label class="mono faint" for="t-${x.id}">${esc(x.subject)}</label><textarea id="t-${x.id}" maxlength="3000">${esc(typed[x.id] ?? x.body)}</textarea>
        ${x.kind !== "first" ? `<div class="redo"><label class="mono faint" for="n-${x.id}">Not right? Say what to change</label><div><input id="n-${x.id}" type="text" maxlength="500" placeholder="Answer about colors, ask for the closest trim"><button type="button" class="btn small ghost" data-go="redo">Rewrite</button></div></div>` : ""}
        <button type="button" class="link" data-go="drop">Delete this draft</button></div></details></div>`; };
// A dealer said the trim isn't sold any more: one decision, then everyone is asked for the right car.
const fixForm = (car, now, id) => `<div class="fix" data-fix="${esc(car)}"><label class="mono faint" for="${id}">Ask dealers for</label><div><input id="${id}" type="text" maxlength="90" value="${esc(now)}"><button type="button" class="btn small" data-go="fix">Update and draft corrections</button></div></div>`;
const fixbar = (d) => (d.fix ? `<section class="sec notice"><h2 class="h3">${esc(d.fix.dealer || "A dealer")} says that car has changed</h2><p class="dim">You asked for the ${esc(d.fix.car)}. It looks like that version isn't sold new any more. Is this what we should ask everyone for?</p>${fixForm(d.fix.car, d.fix.now, "fix-now")}<button type="button" class="link" data-go="keep">Keep asking for the original</button></section>` : "");
// Dealers with no address we can find: their own form, with everything ready to paste.
const copyRow = (label, v) => (v ? `<div class="cp"><span class="mono faint">${label}</span><span>${esc(v)}</span><button type="button" class="link" data-copy="${esc(v)}" aria-label="Copy ${label.toLowerCase()}">Copy</button></div>` : "");
const formbox = (d) => { const all = d.forms || [], l = all.filter((f) => !f.looking), n = l.length; if (!n) return "";
  return `<section class="sec forms" id="forms"><details class="more" data-bulk="forms" ${shown.forms ? "open" : ""}><summary><b>Want more quotes?</b> <span class="dim">${n} more dealer${n > 1 ? "s" : ""} can only be reached through ${n > 1 ? "their websites" : "its website"}. Optional.</span></summary>${d.forms_ok ? `<p class="dim">You asked us to fill these in for you. During the beta we do that by hand, so you can also send one yourself to speed it up. <button type="button" class="link" data-go="formsoff">Don't fill them in for me</button></p>` : `<p class="dim">We can fill these in for you, or you can send them yourself in about a minute each. Their answer comes back here, and we take it from there.</p><p class="dim fine">If we do it, we use your name, ZIP code and a Spec Scout email, and agree to each dealer's and carmaker's form terms for you, including consent to marketing calls and texts. We never enter your phone number.</p><p><button type="button" class="btn small" data-go="formson">I agree. Fill them in for me</button></p>`}
    ${l.map((f) => `<details class="why fm" data-form="${f.id}" ${shown[f.id] ? "open" : ""}><summary><b>${esc(f.dealer)}</b><span class="dim">${esc([f.city, f.exact && [f.color, f.price && "$" + f.price.toLocaleString("en-US")].filter(Boolean).join(", ")].filter(Boolean).join(" · "))}</span></summary><div class="fmin">
      <p><a class="btn small" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${f.exact ? "Open a matching car" : "Open their website"} <i class="arr" aria-hidden="true"></i></a></p>
      <p class="dim fine">${f.exact ? "Look for “Check availability” or “Get a quote”." : "Look for “Contact us” or “Get a quote”."} Choose email as the way to reach you, and leave the phone number blank if they let you.</p>
      ${copyRow("First name", f.first)}${copyRow("Last name", f.last)}${copyRow("Email", f.email)}${copyRow("ZIP", f.zip)}${copyRow("Message", f.note)}
      <p class="dim fine">Use that exact email address, so the reply finds your page. If their form won't take it, use deals@specscout.io. No room for a message? Send it anyway, and we'll follow up with the full request once they answer. Some forms ask you to agree to marketing calls or texts. That's your call, and you can skip any dealer.</p>
      <button type="button" class="btn small ghost" data-go="form">I sent it</button></div></details>`).join("")}</details></section>`; };
function mailbox(d) {
  const m = d.mail;
  if (!m) return d.waiting ? `<aside class="note-us"><div class="mono">Waiting for approval</div><p>${d.waiting} email${d.waiting > 1 ? "s are" : " is"} ready to go to dealers. To approve, open the link we emailed you or <a class="link" href="/account">sign in</a>.</p></aside>` : "";
  const l = drafts(d); if (m.closed) return "";
  const safe = l.filter((x) => !check(x)), talk = l.filter((x) => ["reply", "press"].includes(x.kind)), odd = l.filter((x) => check(x) && !talk.includes(x)), need = talk.find((x) => qs(x).length), rest = ["fix", "first", "nudge"].map((k) => [k, safe.filter((x) => x.kind === k)]).filter(([, g]) => g.length), n = l.length;
  if (!n && m.auto) return `<section class="sec mail" id="mail"><p class="autoline">${said ? `<span class="say" role="status">${esc(said)}</span> ` : ""}Replies go out by themselves. Anything unusual waits here for you. <button type="button" class="link" data-go="auto" aria-pressed="true">Ask me first again</button></p></section>`;
  if (!n) return `<section class="sec mail" id="mail"><h2 class="h2">Nothing to do right now</h2><p class="dim">${said ? `<span class="say" role="status">${esc(said)}</span> ` : ""}${d.offers.length ? "When a dealer answers, we write your reply and email you." : "We're finding dealers with your car. It usually takes about 15 minutes, and we'll email you."}</p></section>`;
  const title = need ? `${esc(need.dealer || "A dealer")} has a question for you` : talk.length === 1 ? `Your reply to ${esc(talk[0].dealer || "the dealer")} is ready` : talk.length ? `${talk.length} replies are ready` : `${n} email${n > 1 ? "s are" : " is"} ready`, more = n - talk.length;
  // Emails that all say the same thing are one line, not one card each.
  const bulk = ([k, g]) => g.length === 1 ? card(g[0]) : `<details class="why bulk" data-bulk="${k}" ${shown[k] ? "open" : ""}><summary><b>${{ fix: `A correction to ${g.length} dealers`, first: `The first email to ${g.length} dealers`, nudge: `A follow-up to ${g.length} quiet dealers` }[k]}</b><span class="dim">${k === "fix" ? (d.fixed ? `The ${esc(d.fixed.car)} isn't sold new any more, so these ask for the ${esc(d.fixed.now)}.` : "These ask for the car you changed to.") : k === "first" ? "Everyone gets the same itemized request." : "They haven't answered in two days."}</span></summary><div class="bulkin">${g.map(card).join("")}</div></details>`;
  return `<section class="sec mail next" id="mail"><div class="sec-h"><p class="mono step">Your next step</p><h2 class="h2">${title}</h2>
    <p class="dim">${need ? "Add your answer and we'll put it in the reply, or switch the reply on to send it as it is." : talk.length ? `Read it, change anything you like, and send.${more ? ` ${more} more email${more > 1 ? "s go" : " goes"} with it.` : ""}` : "Have a look, then send."} Dealers see your name, not your email or phone number.</p></div>
    ${m.test ? `<p class="note">This is a test request, so nothing here reaches a dealer.${d.request.sender === "gmail" ? " Emails go from your Gmail to your own address instead." : ""}</p>` : ""}
    ${talk.map(card).join("")}${rest.map(bulk).join("")}
    ${odd.length ? group("Check first", odd.length, "These won't be sent unless you switch them on.", odd) : ""}
    <div class="row mailbar"><button type="button" class="btn" data-go="send" ${l.some(on) ? "" : "disabled"}><span>${sendLabel(d)}</span> <i class="arr" aria-hidden="true"></i></button></div>
    <p class="say" role="status">${esc(said)}</p>
    ${m.auto ? `<p class="dim fine">Other replies go out by themselves. <button type="button" class="link" data-go="auto" aria-pressed="true">Ask me first again</button></p>` : `<details class="hands"><summary>Rather have us send replies for you?</summary><p class="dim fine">We'll send what's ready now and later replies without asking. Anything unusual still waits for you. It never accepts a price, pays a deposit or books a visit, and you can switch it off any time.</p><button type="button" class="btn small ghost" data-go="auto" aria-pressed="false">Send replies for me</button></details>`}</section>`;
}
// Every word both ways, under each dealer.
const thread = (d, o) => { const l = d.mail ? d.mail.messages.filter((x) => x.offer_id === o.id && ["sent", "received"].includes(x.status)) : []; return l.length ? `<details class="thread"><summary>Read the conversation · ${l.length}</summary>${l.map((x) => `<div class="msg ${x.direction}"><p class="mono faint">${x.direction === "in" ? esc(o.dealer) : "You, via Spec Scout"} · ${day(x.at)}</p><p>${esc(x.body)}</p></div>`).join("")}</details>` : ""; };

async function load() {
  const k = decodeURIComponent(location.pathname.replace(/^\/r\/?/, "").replace(/\/$/, "")) || new URLSearchParams(location.search).get("k") || "";
  KEY = k; if (!k || k === "demo") return render(demo()); ownKey(k.split(".")[0]);
  if (k === "finder-demo") return renderFinder(finderDemo(), k);
  try {
    const r = await fetch("/api/status?k=" + encodeURIComponent(k), { headers: OWN ? { "x-own": OWN } : {} });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Couldn't load this request.");
    j.kind === "finder" ? renderFinder(j, k) : render(j);
  } catch (e) {
    $("#app").innerHTML = `<div class="hero"><h1 class="h1">Hmm.</h1><p class="lede">${esc(e.message)}</p><p class="dim">Still stuck? Email <a href="mailto:hello@specscout.io">hello@specscout.io</a>.</p></div>`;
  }
}

const carNow = (c) => c.now || carName(c);
const carName = (c) => [c.year, c.make, c.model === "Other" ? c.other : c.model, c.trim].filter(Boolean).join(" ");
const isBuy = (d) => d.request.deal_type === "buy";

const real = (d) => d.offers.filter((o) => !o.alt), reached = (d) => real(d).filter((o) => !o.bounced).length, answered = (d) => real(d).filter((o) => ["replied", "quoted", "negotiating", "final"].includes(o.stage) || (o.stage === "passed" && !o.bounced && o.note)).length;
function headline(d, quoted) {
  const st = STAGE_TO_STEP[d.request.stage] || 0;
  const best = d.offers.find((o) => o.id === d.best);
  if (best) {
    const v = rankValue(best.grade);
    if (quoted.length === 1) return `Your first offer: ${money(v)}${isBuy(d) ? " out the door" : "/mo"}.`;
    return `${quoted.length} offer${quoted.length > 1 ? "s" : ""} in. Best so far: ${money(v)}${isBuy(d) ? " out the door" : "/mo"}.`;
  }
  if (!d.offers.length && d.waiting) return `${d.waiting} dealer email${d.waiting > 1 ? "s are" : " is"} ready.`;
  if (d.offers.length) { const n = reached(d), k = answered(d); return `${n} dealer${n === 1 ? "" : "s"} contacted. ${k ? `${k} replied, no quotes yet` : "No replies yet"}.`; }
  return st <= 1 ? "We're finding dealers with your car." : "Your emails are ready.";
}

function gradeBadge(g, big) {
  if (!g || !g.grade) return `<span class="gbadge none${big ? " big" : ""}" title="Not enough numbers to grade">—</span>`;
  return `<span class="gbadge g${g.grade}${big ? " big" : ""}" title="${esc(g.verdict)} (${g.score}/100)">${g.grade}</span>`;
}

function compareTable(d, quoted) {
  const buy = isBuy(d), top = quoted.length > 1 ? d.best : null;
  const O = (o) => o.offer || {}, ask = d.request, n = (v) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
  // A blank means the dealer didn't say, which isn't the same as zero.
  const NA = `<span class="dim">Not given yet</span>`, val = (v, f = money) => (v != null ? f(v) : NA);
  const extras = (o) => O(o).addons ? `<span class="flag">${money(O(o).addons)}</span>` : O(o).addons === 0 ? "None" : `<span class="dim">None mentioned</span>`;
  const off = (yes, text) => (yes ? `<small class="flag">You asked for ${text}</small>` : ""), taxed = (o) => (O(o).tax_in_monthly && O(o).tax_in_monthly !== "no") || Number(O(o).tax_amt) > 0;
  // One payment at signing is normal on a $0-down lease, so only flag more than that.
  const dueOver = (o) => /\d/.test(ask.due_at_signing || "") && n(O(o).das) > n(ask.due_at_signing) + n(O(o).monthly) * 1.02;
  const rows = buy ? [
    ["Out the door", (o) => `<b class="big">${money(o.grade.metrics.otd)}</b>`],
    ["MSRP", (o) => val(O(o).msrp)],
    ["Selling price", (o) => O(o).selling != null ? `${money(O(o).selling)}${o.grade.metrics.discount != null ? `<small>${o.grade.metrics.discount}% off</small>` : ""}` : NA],
    ["Taxes, fees & extras", (o) => o.grade.metrics.overPrice != null ? money(o.grade.metrics.overPrice) : "—"],
    ["Dealer add-ons", extras],
    ["APR", (o) => O(o).apr != null ? O(o).apr + "%" : NA],
    ["Est. monthly", (o) => o.grade.metrics.payment ? money(o.grade.metrics.payment) + (O(o).term ? `<small>${O(o).term} mo</small>` : "") : "—"]
  ] : [
    ["Effective / mo", (o) => `<b class="big">${money(o.grade.metrics.effective)}</b><small>${n(O(o).das) ? "includes money due at signing" : "nothing due at signing"}</small><small>${o.grade.metrics.beforeTax ? `tax included; ${money(o.grade.metrics.beforeTax)} before tax` : taxed(o) ? "tax included" : "tax not confirmed"}</small>`],
    ["Monthly", (o) => money(O(o).monthly)],
    ["Due at signing", (o) => val(O(o).das) + off(dueOver(o), esc(ask.due_at_signing))],
    ["Term · miles", (o) => `${O(o).term || "—"} mo${O(o).miles ? " · " + Number(O(o).miles).toLocaleString() : ""}${off(O(o).miles && n(ask.miles) > n(O(o).miles), `${esc(ask.miles)} miles`)}`],
    ["% of MSRP / mo", (o) => o.grade.metrics.onePct != null ? o.grade.metrics.onePct + "%" : "—"],
    ["MSRP", (o) => val(O(o).msrp)],
    ["Selling price", (o) => O(o).selling != null ? `${money(O(o).selling)}${o.grade.metrics.discount != null ? `<small>${o.grade.metrics.discount}% off</small>` : ""}` : NA],
    ["Money factor", (o) => o.grade.metrics.mf != null ? `${o.grade.metrics.mf.toFixed(5)}<small>≈ ${o.grade.metrics.apr}% APR</small>` : NA],
    ["Residual", (o) => o.grade.metrics.residualPct != null ? o.grade.metrics.residualPct + "%" : NA],
    ["Dealer add-ons", extras]
  ];
  const cols = quoted.map((o) => `<th scope="col" class="${o.id === top ? "best" : ""}">
      ${o.id === top ? `<span class="tag">Best so far</span>` : `<span class="tag ghost">${OFFER_STAGE[o.stage] || ""}</span>`}
      <div class="ohead">${gradeBadge(o.grade, true)}<div><b>${esc(o.dealer)}</b><span>${esc(o.car || "")}</span></div></div></th>`).join("");
  return `<div class="cmp-wrap" tabindex="0" aria-label="Offers compared"><table class="cmp">
    <thead><tr><th class="rowh" scope="col"><span class="mono faint">${quoted.length > 1 ? "Ranked by " : ""}${buy ? "out-the-door price" : "effective monthly"}</span></th>${cols}</tr></thead>
    <tbody>${rows.map(([k, f]) => `<tr><th scope="row" class="rowh">${k}</th>${quoted.map((o) => `<td class="${o.id === top ? "best" : ""}">${f(o)}</td>`).join("")}</tr>`).join("")}
    <tr><th scope="row" class="rowh">Grade</th>${quoted.map((o) => `<td class="${o.id === top ? "best" : ""}"><b>${esc(o.grade.verdict)}</b><small>${o.grade.score}/100</small></td>`).join("")}</tr></tbody>
  </table></div>`;
}

function why(o) {
  const g = o.grade; if (!g) return "";
  const icon = { good: "✓", warn: "!", bad: "✕", info: "·" };
  return `<details class="why"><summary>${gradeBadge(g)}<span><b>${esc(o.dealer)}</b> · ${esc(o.car || "")}</span><span class="mono faint">Why this grade</span></summary>
    <ul class="findings">${g.findings.map(([lv, t]) => `<li class="${lv}"><i aria-hidden="true">${icon[lv]}</i><span>${esc(t)}</span></li>`).join("")}</ul>
    ${optionsHtml(g)}
    ${compsHtml(g)}
    ${g.asks.length ? `<div class="asks"><div class="mono">What we're pushing for</div><ul>${g.asks.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
    ${o.note ? `<p class="onote">${esc(o.note)}</p>` : ""}</details>`;
}

// What the dealer attached: open the originals, and the window sticker in words.
const FILE = { window_sticker: "Window sticker", price_sheet: "Price sheet", photo: "Photo", other: "Attachment" };
const papers = (o) => { const f = o.files || [], s = o.stickers || []; if (!f.length && !s.length) return ""; const out = [...new Set((DATA.request.cars || []).flatMap((c) => c.out || []))], no = (x) => out.find((c) => String(x || "").toLowerCase().includes(c.toLowerCase()));
  return `<div class="papers">${f.length ? `<div class="row">${f.map((x) => `<button type="button" class="btn small ghost" data-file="${esc(o.id)}.${x.n}">${esc([FILE[x.kind] || "Attachment", x.car && (x.car.match(/^\d{4}/) || [x.car])[0]].filter(Boolean).join(" · "))}</button>`).join("")}</div>` : ""}
    ${s.map((x) => `<details class="why"><summary><b>${esc(x.car)}</b><span class="dim">${esc([x.exterior, x.interior && x.interior + " inside", x.msrp && money(x.msrp)].filter(Boolean).join(" · "))}</span>${no(x.exterior) ? `<span class="warnline">You ruled out ${esc(no(x.exterior).toLowerCase())}.</span>` : ""}</summary>${x.options.length ? `<ul>${x.options.map((v) => `<li>${esc(v)}</li>`).join("")}</ul>` : `<p class="dim">No options listed.</p>`}${x.vin ? `<p class="dim fine">VIN ${esc(x.vin)}</p>` : ""}</details>`).join("")}</div>`; };
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-file]"); if (!b) return; const t = b.textContent, w = window.open("", "_blank"); b.textContent = "Opening…";   // the tab opens on the tap itself, or phones block it
  try { const r = await fetch(`/api/status?k=${encodeURIComponent(KEY)}&file=${b.dataset.file}`, { headers: OWN ? { "x-own": OWN } : {} }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Couldn't open it."); const u = URL.createObjectURL(await r.blob()); if (w) w.location = u; else location.href = u; b.textContent = t; }
  catch (x) { if (w) w.close(); b.textContent = x.message; setTimeout(() => { b.textContent = t; }, 4000); }
});
// A single quote doesn't need a table. The price, what's good, what to watch, and everything else one tap away.
function soloOffer(d, o) {
  const x = o.offer || {}, g = o.grade, buy = isBuy(d), n = (v) => Number(v) || 0, f = [...g.findings.filter(([k]) => k === "bad" || k === "warn").slice(0, 2), ...g.findings.filter(([k]) => k === "good").slice(0, 2)], icon = { good: "✓", warn: "!", bad: "✕" };
  const facts = buy ? [x.selling != null && `${money(x.selling)} for the car`, x.apr != null && `${x.apr}% APR`, g.metrics.payment && `about ${money(g.metrics.payment)}/mo`] : [`${money(n(x.das))} due at signing`, `${x.term} months`, x.miles && `${n(x.miles).toLocaleString("en-US")} miles a year`, (n(x.tax_amt) > 0 || (x.tax_in_monthly && x.tax_in_monthly !== "no")) && "tax included"];
  return `<div class="offer1"><div class="ohead">${gradeBadge(g, true)}<div><b>${esc(o.dealer)}</b><span>${esc(o.car || "")}</span></div></div>
    <p class="price">${buy ? `${money(g.metrics.otd)} <small>out the door</small>` : `${money(x.monthly)} <small>a month</small>`}</p><p class="dim">${facts.filter(Boolean).join(" · ")}</p>
    <ul class="findings">${f.map(([lv, t]) => `<li class="${lv}"><i aria-hidden="true">${icon[lv]}</i><span>${esc(t)}</span></li>`).join("")}</ul>
    ${papers(o)}
    <details class="more" data-bulk="solo" ${shown.solo ? "open" : ""}><summary><b>See every number</b></summary>${compareTable(d, [o])}<div class="whys">${why(o)}</div></details></div>`;
}
function render(d) {
  DATA = d;
  const r = d.request, st = STAGE_TO_STEP[r.stage] || 0, buy = isBuy(d);
  const quoted = d.offers.filter((o) => o.grade && o.grade.grade && o.stage !== "passed").sort((a, b) => (rankValue(a.grade) ?? 1e9) - (rankValue(b.grade) ?? 1e9));
  const deal = r.deal || {};
  const terms = buy ? [deal.pay, deal.term_months && deal.term_months + " months", deal.down && deal.down + " down", deal.trade_in && "trade-in"].filter(Boolean).join(" · ")
    : `${(deal.terms && deal.terms.length ? deal.terms.join(" or ") : r.months) + " months"}${deal.promoted_term ? " (plus the dealer's promoted term)" : ""} · ${r.miles} mi/yr · ${r.due_at_signing || "$0"} at signing`;
  $("#who").textContent = d.demo ? "Example request" : `${r.name ? r.name + "'s" : "Your"} request`;
  $("#app").innerHTML = `
  ${d.demo ? `<p class="demo mono">Example page with made-up dealers and numbers. Yours looks like this once quotes come in.</p>` : ""}
  <section class="hero">
    <div class="mono faint">${buy ? "Buy" : "Lease"} · ${esc((r.cars || []).map(carNow).join(" vs. "))} · since ${day(r.created_at)}</div>
    <h1 class="h1">${esc(headline(d, quoted))}</h1>${d.offers.length && answered(d) ? `<p class="lede">${answered(d)} of ${reached(d)} dealers ${answered(d) === 1 ? "has" : "have"} answered.</p>` : ""}
  </section>
  <ol class="track slim" aria-label="Progress" data-step="Step ${st + 1} of ${STEPS.length}">${STEPS.map(([t, s], i) => `<li class="${i < st ? "done" : i === st ? "cur" : ""}"${i === st ? ' aria-current="step"' : ""}><span class="dot" aria-hidden="true"></span><b>${t}</b><span>${s}</span></li>`).join("")}</ol>
  ${r.user_note ? `<aside class="note-us"><div class="mono">From Spec Scout</div><p>${esc(r.user_note)}</p></aside>` : ""}
  ${fixbar(d)}${mailbox(d)}
  ${quoted.length === 1 ? `<section class="sec"><div class="sec-h"><h2 class="h2">Your first offer</h2></div>${soloOffer(d, quoted[0])}</section>` : quoted.length ? `<section class="sec"><div class="sec-h"><h2 class="h2">Offers, side by side</h2><p class="dim">Every quote is graded on the same math: the real cost, the discount, the rate and every fee.</p></div>
    ${compareTable(d, quoted)}${quoted.filter((o) => papers(o)).map((o) => `<div class="sent"><p class="mono faint">What ${esc(o.dealer)} sent</p>${papers(o)}</div>`).join("")}<div class="whys">${quoted.map(why).join("")}</div></section>` : ""}
  <section class="sec"><div class="sec-h"><h2 class="h2">Dealers</h2><p class="dim">${d.offers.length ? `${reached(d)} contacted, ${answered(d)} answered.${d.offers.some((o) => o.bounced) ? ` ${d.offers.filter((o) => o.bounced).length} more bounced.` : ""}${!answered(d) ? " Many dealers take a day or two. If one stays quiet for two days, a follow-up is drafted for you." : ""}` : "Every dealer you email, with the full conversation."}</p></div>
    ${d.offers.length ? (() => { const row = (o) => `<li><span class="pill ${o.stage}">${o.bounced ? "Bounced" : OFFER_STAGE[o.stage] || o.stage}</span><span class="dn"><b>${esc(o.dealer)}</b><span>${esc([o.dealer_city, o.car].filter(Boolean).join(" · "))}</span>${o.note && !(o.grade && o.grade.grade) ? `<span class="onote">${esc(o.note)}</span>` : ""}${thread(d, o)}</span>${o.grade && o.grade.grade ? gradeBadge(o.grade) : `<span></span>`}</li>`, all = real(d), quiet = all.filter((o) => o.stage === "contacted" && !o.bounced), others = all.filter((o) => !quiet.includes(o)); if (quiet.length < 3) return `<ul class="dealers">${all.map(row).join("")}</ul>`;
      return `${others.length ? `<ul class="dealers">${others.map(row).join("")}</ul>` : ""}<details class="more" data-bulk="quiet" ${shown.quiet ? "open" : ""}><summary><b>Waiting on ${quiet.length}</b> <span class="dim">${esc(quiet.map((o) => o.dealer).join(", "))}</span></summary><ul class="dealers">${quiet.map(row).join("")}</ul></details>`; })() : `<p class="empty">${d.waiting ? "Dealers appear here once you send." : "No dealers yet."}</p>`}</section>
  ${formbox(d)}
  <section class="sec"><div class="sec-h"><h2 class="h2">What you asked for</h2></div>
    <dl class="ask">
      ${(r.cars || []).map((c, i) => `<div><dt>${esc(c.make)}</dt><dd><b>${esc(carName(c))}</b>${[c.now && "Now asking for: " + c.now, c.pkgs && c.pkgs.length && "Packages: " + c.pkgs.join(", "), c.feats && c.feats.length && "Must have: " + c.feats.join(", "), c.out && c.out.length && "Not " + c.out.join(", ")].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("")}${d.own && KEY !== "demo" ? `<details class="chg"><summary>Change this car</summary><p class="dim fine">For a trim that isn't sold any more, or a better way to put it. Dealers who haven't answered get a short correction, and you approve it first.</p>${fixForm(carName(c), c.now || carName(c), "fix-" + i)}</details>` : ""}</dd></div>`).join("")}
      <div><dt>${buy ? "Payment" : "Terms"}</dt><dd>${esc(terms)}</dd></div>
      <div><dt>Area</dt><dd>${esc(r.zip)} · ${r.radius_mi ? "within " + r.radius_mi + " miles" : "anywhere in the US"}</dd></div>
      ${deal.credit || deal.incentives?.length || deal.no_addons ? `<div><dt>Extras</dt><dd>${esc([deal.credit && "Credit: " + deal.credit, ...(deal.incentives || []), deal.no_addons && "No dealer add-ons"].filter(Boolean).join(" · "))}</dd></div>` : ""}
    </dl></section>
  <footer class="foot"><p>Questions or changes? Reply to any of our emails, or write <a href="mailto:hello@specscout.io">hello@specscout.io</a>. Nothing is signed or committed without you.</p>
    <p><a class="link" href="/grade">Have a written offer from somewhere else? Grade it <i class="arr" aria-hidden="true"></i></a></p></footer>`;
}
document.addEventListener("click", async (e) => { const b = e.target.closest("[data-copy]"); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch { getSelection().selectAllChildren(b.previousElementSibling); b.textContent = "Selected"; } setTimeout(() => { b.textContent = "Copy"; }, 1800); });
document.addEventListener("input", (e) => { const m = e.target.closest("[data-m]"); if (m && e.target.matches("textarea")) typed[m.dataset.m] = e.target.value; });
document.addEventListener("toggle", (e) => { const m = e.target.closest?.("[data-m]"); if (m && e.target.matches("details.why")) shown[m.dataset.m] = e.target.open; if (e.target.matches?.("[data-form]")) shown[e.target.dataset.form] = e.target.open; if (e.target.matches?.("[data-bulk]")) shown[e.target.dataset.bulk] = e.target.open; }, true);
document.addEventListener("change", (e) => {
  if (!e.target.matches("[data-pick]")) return; const m = e.target.closest("[data-m]"), y = e.target.checked, b = document.querySelector("[data-go=send]");
  picks[m.dataset.m] = y; m.classList.toggle("off", !y); m.querySelector(".sw .mono").textContent = y ? "Send" : "Off"; b.disabled = !drafts(DATA).some(on); b.firstElementChild.textContent = sendLabel(DATA);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]"); if (!b || /…$/.test(said)) return; const go = b.dataset.go, box = b.closest("[data-m]"), id = box && box.dataset.m, l = ((DATA.mail || {}).messages || []).filter((x) => x.status === "draft"), item = (x) => ({ id: x.id, ...(typed[x.id] != null ? { body: typed[x.id] } : {}) });
  if (go === "send") act({ approve: l.filter(on).map(item) }, sentLine);
  if (go === "fix") { const f = b.closest("[data-fix]"), now = f.querySelector("input").value.trim(); if (now.length < 4) return f.querySelector("input").focus(); return act({ fix: { car: f.dataset.fix, now } }, (j) => j.drafts ? `Updated. ${j.drafts} email${j.drafts > 1 ? "s" : ""} now ask${j.drafts > 1 ? "" : "s"} for the right car. Read and send below.` : "Updated. Every new email asks for that car."); }
  if (go === "keep") return act({ fix: { keep: true } }, () => "OK. We'll keep asking for the original.");
  if (go === "form") return act({ form: b.closest("[data-form]").dataset.form }, () => "Noted. When they answer, the conversation picks up here.");
  if (go === "redo") { const note = box.querySelector(".redo input").value.trim(); if (!note) { box.querySelector(".redo input").focus(); return; } shown[id] = true; act({ redo: id, note }, () => { delete typed[id]; delete picks[id]; return "Rewritten. Give it a read."; }); return; }
  if (go === "answer") { const f = b.closest(".q").querySelector("input"), a = f.value.trim(); if (!a) return f.focus(); shown[id] = true; return act({ redo: id, note: `Answer their question "${f.dataset.q}" with: ${a}`, answer: { q: f.dataset.q, a } }, () => { delete typed[id]; delete picks[id]; return "Added. We'll remember that for the other dealers too."; }); }
  if (go === "formson" || go === "formsoff") { shown.forms = true; return act({ forms: go === "formson" }, () => ""); }
  if (go === "drop") act({ drop: id }, () => "Deleted. It won't be sent.");
  if (go === "auto") act({ auto: !DATA.mail.auto }, (j) => j.auto ? `On.${j.sent ? ` ${j.sent} sent just now.` : ""} You can switch it off here any time.` : "Off. We'll ask before each email.");
});
load();
