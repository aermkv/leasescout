// The car finder half of a request page (/r/<id>.<token>, or /r/finder-demo): the list of cars we found, browsed here instead of in email.
import { money } from "./grade.js";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const day = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const num = (n) => Number(n).toLocaleString("en-US");
const SORT = { fit: ["Best match", null], price: ["Price", (m) => m.otd || m.price || 1e9], miles: ["Miles", (m) => m.miles ?? 1e9], near: ["Distance", (m) => m.distance ?? 1e9] };
let D = null, key = "", sort = "fit", msg = "";

export function finderDemo() {
  const m = (id, x) => ({ id, checked: [], unsure: [], note: "", fit: "yes", ...x });
  return { kind: "finder", demo: true, published_at: "2026-12-19T15:00:00Z", updated_at: "2026-12-20T15:00:00Z", note: "Three cars match everything you asked for. The grey one in Fort Myers is the lowest all-in price, and its dealer has already confirmed it in writing.",
    request: { name: "Sam", created_at: "2026-12-17T14:00:00Z", make: "BMW", model: "X7", trim: "xDrive40i", condition: "used", year_min: 2020, year_max: 2022, must: ["Heated seats"], colors_out: ["White"], details: "Driving Assistance Professional, 2nd-row bench", prefs: { history: ["Clean title", "No accidents"] }, zip: "33141", radius: "Anywhere", wants_quote: true, searching: true },
    list: [
      m("a", { car: "2021 BMW X7 xDrive40i", color: "Arctic Grey", price: 46900, otd: 51240, miles: 41200, dealer: "Gulf Motors", city: "Fort Myers, FL", distance: 150, checked: ["Driving Assistance Professional, on the window sticker", "2nd-row bench, in the photos", "Heated seats, in the option list", "Clean title, no accidents reported"] }),
      m("b", { car: "2022 BMW X7 xDrive40i", color: "Carbon Black", price: 49500, miles: 33800, dealer: "Bayshore Pre-Owned", city: "Tampa, FL", distance: 270, checked: ["Driving Assistance Professional, on the window sticker", "2nd-row bench, in the photos"], unsure: ["Accident history: report requested"] }),
      m("c", { car: "2020 BMW X7 xDrive40i", color: "Phytonic Blue", price: 43750, miles: 52600, dealer: "Garden State Autos", city: "Paramus, NJ", distance: 1290, checked: ["Driving Assistance Professional, in the option list", "2nd-row bench, in the photos"], note: "Shipping to Miami usually adds to the price. We've asked the dealer for a delivered quote." }),
      m("d", { car: "2021 BMW X7 xDrive40i", color: "Black Sapphire", price: 44900, miles: 38900, dealer: "Orlando Auto Haus", city: "Orlando, FL", distance: 235, fit: "near", checked: ["Driving Assistance Professional, on the window sticker"], note: "Has captain's chairs instead of the bench." })
    ] };
}
const wish = (r) => [r.year_min || r.year_max ? (r.year_min && r.year_max && r.year_min !== r.year_max ? `${r.year_min}–${r.year_max}` : r.year_min && r.year_max ? r.year_min : r.year_min ? `${r.year_min} or newer` : `${r.year_max} or older`) : "", r.make, r.model, r.trim].filter(Boolean).join(" ");

const priceBox = (m) => m.otd ? `<b>${money(m.otd)}</b><span>out the door, in writing</span>${m.price ? `<span class="faint">listed at ${money(m.price)}</span>` : ""}` : m.price ? `<b>${money(m.price)}</b><span>listed price, before tax and fees</span>` : `<b>Ask</b><span>no price listed</span>`;
const kindOf = (m) => m.used === undefined ? "" : m.cpo ? "Certified" : m.used ? "Used" : "New";
const facts = (m) => esc([kindOf(m), m.color, m.miles != null ? num(m.miles) + " miles" : ""].filter(Boolean).join(" · "));
const where = (m) => `${esc([m.dealer, m.city].filter(Boolean).join(", "))}${m.distance != null ? ` · about ${num(m.distance)} miles away` : ""}`;
const pic = (u, alt, x = "") => `<img src="${esc(u)}" alt="${esc(alt)}" referrerpolicy="no-referrer" decoding="async" ${x}>`;
const checks = (m) => m.checked.length || m.unsure.length || (m.missing || []).length ? `<ul class="findings">${m.checked.map((t) => `<li class="good"><i aria-hidden="true">✓</i><span>${esc(t)}</span></li>`).join("")}${(m.missing || []).map((t) => `<li class="bad"><i aria-hidden="true">✕</i><span>${esc(t)}</span></li>`).join("")}${m.unsure.map((t) => `<li class="warn"><i aria-hidden="true">?</i><span>Not confirmed yet: ${esc(t)}</span></li>`).join("")}</ul>` : "";
const picks = (m) => ["yes", "no"].map((v) => `<button type="button" class="chip" data-pick="${v}" data-id="${esc(m.id)}" aria-pressed="${m.pick === v}">${v === "yes" ? (m.pick === "yes" ? "✓ " : "") + "Interested" : "Not for me"}</button>`).join("");
const badge = () => D.list.some((m) => m.live) ? `<a class="by" href="https://auto.dev" target="_blank" rel="noopener">Powered by Auto.dev</a>` : "";

function card(m) {
  const page = !!m.vin, small = m.unsure.length > 2 ? { ...m, unsure: [m.unsure.join(" · ")] } : m;
  return `<li class="car${m.gone ? " gone" : ""}${m.pick === "no" ? " passed" : ""}">${page ? `<a class="car-img" href="#${esc(m.id)}" tabindex="-1" aria-hidden="true">${m.photo ? pic(m.photo, "", 'loading="lazy"') : ""}<span>${m.photoCount ? `${m.photoCount} photo${m.photoCount > 1 ? "s" : ""}` : "No photos yet"}</span></a>` : ""}
    <div class="car-h"><div><h3>${page ? `<a href="#${esc(m.id)}">${esc(m.car)}</a>` : esc(m.car)}</h3><p>${facts(m)}</p></div><div class="car-p">${priceBox(m)}</div></div>
    <p class="car-d">${where(m)}</p>
    ${checks(small)}
    ${m.note ? `<p class="car-n">${esc(m.note)}</p>` : ""}
    ${m.gone ? `<p class="mono faint">Sold or no longer listed</p>` : `<div class="row car-a">${picks(m)}
      ${page ? `<a class="link say" href="#${esc(m.id)}">Photos and specs <i class="arr" aria-hidden="true"></i></a>` : ""}${m.url ? `<a class="link say" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer nofollow">Dealer's listing <i class="arr out" aria-hidden="true"></i></a>` : ""}</div>`}</li>`;
}
// BMW's own build record settles options for good. The free lookup is for people, not programs, so the shopper does that step.
function factoryBox(m) {
  if (!/^(BMW|Mini)$/i.test(D.request.make) || m.gone || D.demo || !m.unsure.some((u) => !/see the Carfax|^(Clean title|No accidents|One owner)/i.test(u))) return "";
  return `<details class="fact" ${m.factErr ? "open" : ""}><summary>Settle it with BMW's factory record</summary><ol><li><button type="button" class="link say" data-copy="${esc(m.vin)}">Copy the VIN</button></li><li><a class="link say" href="https://bimmer.work/" target="_blank" rel="noopener noreferrer">Look it up on bimmer.work <i class="arr out" aria-hidden="true"></i></a><span>Free, no account.</span></li><li><label for="fact">Copy the Vehicle tab and the Options tab, and paste both here</label><textarea id="fact" rows="4">${esc(m.factText || "")}</textarea></li></ol><p class="err" role="alert">${esc(m.factErr || "")}</p><button type="button" class="btn ghost" data-fact="${esc(m.id)}">Check it</button></details>`;
}
// One car on its own page: photos, what the VIN says, history links and what we've checked.
let shot = 0; const asked = new Set();
function carPage(m) {
  const set = m.photos && m.photos.length ? m.photos : m.photo ? [m.photo] : []; shot = Math.min(shot, Math.max(0, set.length - 1));
  const out = (u, t) => `<a class="link say" href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${t} <i class="arr out" aria-hidden="true"></i></a>`;
  document.title = `${m.car} — Spec Scout`;
  document.querySelector("#app").innerHTML = `<p class="backrow"><a class="link" href="#"><i class="arr rev" aria-hidden="true"></i> All cars</a></p>
  <article class="one"><div class="one-l">
      <div class="gal">${set.length ? `<div class="gal-m">${pic(set[shot], `${m.car}, photo ${shot + 1} of ${set.length}`, 'id="shot"')}${set.length > 1 ? `<button type="button" data-step="-1" aria-label="Previous photo"><i class="arr rev" aria-hidden="true"></i></button><button type="button" data-step="1" aria-label="Next photo"><i class="arr" aria-hidden="true"></i></button><span class="mono" aria-live="polite">${shot + 1} / ${set.length}</span>` : ""}</div>
        ${set.length > 1 ? `<div class="gal-t">${set.map((u, i) => `<button type="button" data-shot="${i}" aria-label="Photo ${i + 1}" ${i === shot ? 'aria-current="true"' : ""}>${pic(u, "", 'loading="lazy"')}</button>`).join("")}</div>` : ""}` : `<div class="gal-m none"><p class="dim">The dealer hasn't posted photos yet.</p></div>`}</div></div>
    <div class="one-r"><div><h1 class="h2">${esc(m.car)}</h1><p class="dim">${facts(m)}</p></div><div class="car-p">${priceBox(m)}</div><p class="car-d">${where(m)}</p>
      ${m.gone ? `<p class="mono faint">Sold or no longer listed</p>` : `<div class="row car-a">${picks(m)}</div>`}<p class="err" role="alert">${esc(msg)}</p>
      ${m.note ? `<p class="car-n">${esc(m.note)}</p>` : ""}
      ${m.url ? `<p>${out(m.url, "Dealer's listing")}</p>` : ""}${m.sticker ? `<p>${out(m.sticker, "Window sticker")}</p>` : ""}</div>
    <section><h2 class="h3">Your must-haves</h2>${checks(m) || `<p class="dim">You didn't list any.</p>`}${factoryBox(m)}</section>
    <section><h2 class="h3">Specs</h2><dl class="spec"><div><dt>VIN</dt><dd class="vin">${esc(m.vin)}</dd></div>${Object.entries(m.specs || {}).map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl><p class="faint sm">From the VIN and the dealer's listing.</p></section>
    ${m.used ? `<section><h2 class="h3">History</h2><ul class="hist">
      <li>${m.carfax ? out(m.carfax, "Carfax report") : `<b>Carfax report</b>`}<span>${m.carfax ? "Accidents, owners and service records, through the dealer's listing. Many include the original window sticker, which settles the options." : "Not linked on this listing. Tap Interested and we'll ask the dealer for it, with the service records."}</span></li>
      <li>${out("https://www.nhtsa.gov/recalls?vin=" + encodeURIComponent(m.vin), "Open recalls")}<span>Free government lookup.</span></li>
      <li>${out("https://www.nicb.org/vincheck", "Theft and total-loss check")}<span>Free from the National Insurance Crime Bureau. Paste the VIN above.</span></li></ul></section>` : ""}
  </article><footer class="foot"><p>Listings change quickly. Confirm the price and options with the dealer before you pay anything.</p>${badge()}</footer>`;
  if (!m.photos && m.photoCount !== 0 && !D.demo && !asked.has(m.id)) { asked.add(m.id); post({ photos: true, match: m.id }).then((j) => { m.photos = j.photos; if (here() === m) carPage(m); }).catch(() => {}); }
}
const here = () => D && D.list.find((m) => m.vin && m.id === location.hash.slice(1));
const post = async (b) => { const r = await fetch("/api/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ k: key, ...b }) }); if (!r.ok) throw new Error(r.status); return r.json(); };
// Opening the page starts the search when one is due; a second tab just waits for it.
let looking = false, tries = 0, reading = 0;
async function readAll() {   // then the dealers' own pages, a batch at a time, for the options a VIN can't show
  if (D.demo || reading) return; if (!D.unread) return learnAll(); reading = D.unread;
  try { for (let i = 0; i < 6 && D.unread; i++) { const was = D.unread; D = await post({ read: true }); if (D.unread) renderFinder(D); if (D.unread >= was) break; } } catch {}
  reading = 0; renderFinder(D); learnAll();
}
let studying = 0;
async function learnAll() {   // then how the carmaker packaged those model years; each one is researched once, for everyone
  if (D.demo || studying || !((D.learn || []).length || D.build)) return;
  for (let i = 0; i < 4 && D.learn.length; i++) { studying = D.learn[0]; const was = D.learn.length; renderFinder(D); try { D = await post({ learn: true }); } catch { break; } if (D.learn.length >= was) break; }
  studying = 0;
  try { for (let i = 0; i < 4 && D.build; i++) { const was = D.build; D = await post({ build: true }); renderFinder(D); if (D.build >= was) break; } } catch {}
  renderFinder(D);
}
// What to look for: which packages carried their must-haves, under the carmaker's own names.
function guideBox(d) {
  const G = d.guides || []; if (!G.length) return ""; const site = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "source"; } };
  const bare = (t) => String(t || "").replace(/\s*\([^)]*\)\s*$/, ""), cite = (s) => (s || []).filter((u, i, a) => a.findIndex((x) => site(x) === site(u)) === i).slice(0, 3).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(site(u))}</a>`).join(", "), r = d.request;
  return `<section class="sec"><div class="sec-h"><h2 class="h2">What to look for</h2><p class="dim">How ${esc(r.make)} sold your must-haves on the ${esc(r.model)}. Dealers often leave these names out or get them wrong.</p></div>${G.map((g) => `<div class="gd"><h3 class="h3">${g.year} ${esc(r.make)} ${esc(r.model)}</h3><dl>${g.items.map((i) => `<div><dt>${esc(i.feature)}</dt><dd>${i.ways.map((w) => `<p><b>${esc(bare(w.name))}</b>${w.code ? ` <span class="mono">${esc(w.code)}</span>` : ""}${w.price ? ` · ${money(w.price)} new` : ""}${w.how === "standard" ? " · standard" : w.how === "option" ? " · on its own" : ""}${w.called && w.called !== w.name ? `<br>Look for "${esc(w.called)}"` : ""}<br><small>${w.sure ? "" : "One source only, so we don't rely on it: "}${cite(w.sources)}</small></p>`).join("")}</dd></div>`).join("")}${g.seats.length ? `<div><dt>Seat materials</dt><dd>${g.seats.map((s) => `<p><b>${esc(s.name)}</b> · ${s.leather ? "real leather" : "not leather"}</p>`).join("")}</dd></div>` : ""}</dl>${g.watch.length ? `<ul class="findings">${g.watch.map((w) => `<li class="warn"><i aria-hidden="true">!</i><span>${esc(w.text)} <small>${cite(w.sources)}</small></span></li>`).join("")}</ul>` : ""}</div>`).join("")}</section>`;
}
async function look() {
  if (D.demo || looking) return;
  if (D.due) { looking = true; renderFinder(D); try { D = await post({ run: true }); } catch { D.due = false; D.auto = { state: "failed", at: new Date().toISOString() }; } looking = false; renderFinder(D); readAll(); }
  else if (D.unread || (D.learn || []).length || D.build) readAll();
  else if (D.auto && D.auto.state === "running" && tries++ < 12) setTimeout(async () => { try { D = await (await fetch("/api/status?k=" + encodeURIComponent(key))).json(); } catch {} renderFinder(D); look(); }, 5000);
}
export function renderFinder(d, k) {
  const first = !D; D = d; key = k || key; if (first) setTimeout(look); const one = here(); if (one) { document.querySelector("#who").textContent = "Car search"; return carPage(one); }
  const busy = looking || (d.auto && d.auto.state === "running"), tried = d.auto && d.auto.state === "done", r = d.request, ready = !!d.published_at, live = d.list.filter((m) => !m.gone), name = `${r.make} ${r.model}`;
  const by = SORT[sort][1], list = by ? d.list.slice().sort((a, b) => (a.gone - b.gone) || by(a) - by(b)) : d.list;
  const yes = list.filter((m) => m.fit === "yes"), maybe = list.filter((m) => m.fit === "maybe"), near = list.filter((m) => m.fit === "near"), n = live.filter((m) => m.fit !== "near").length;
  const head = !ready ? busy ? `Finding your ${name}.` : tried ? `No ${name} fits yet.` : `We're looking for your ${name}.` : live.length ? (yes.some((m) => !m.gone) && maybe.length ? `${yes.filter((m) => !m.gone).length} with everything you asked for.` : n ? `${n} ${maybe.length && !yes.length ? "possible " : ""}match${n > 1 ? "es" : ""} for your ${name}.` : `${live.length} close match${live.length > 1 ? "es" : ""} for your ${name}.`) : `No ${name} matches yet.`;
  const step = ready ? 2 : r.searching || busy ? 1 : 0;
  document.querySelector("#who").textContent = d.demo ? "Example list" : `${r.name ? r.name + "'s" : "Your"} car search`;
  document.title = `${ready ? "Your list" : "Your search"} — Spec Scout`;
  const sec = (t, sub, l) => l.length ? `<section class="sec"><div class="sec-h"><h2 class="h2">${t}</h2><p class="dim">${sub}</p></div><ul class="cars">${l.map(card).join("")}</ul></section>` : "";
  document.querySelector("#app").innerHTML = `
  ${d.demo ? `<p class="demo mono">Example page with made-up dealers and prices. Yours looks like this once we have a list.</p>` : ""}
  <section class="hero"><div class="mono faint">Car finder · ${ready ? "updated " + day(d.updated_at) : "since " + day(r.created_at)}</div><h1 class="h1">${esc(head)}</h1>
    ${ready ? "" : `<p class="lede">${busy ? "Reading dealer listings and decoding each VIN. This takes under a minute, so keep this page open." : tried ? `We read ${d.auto.read} listings and none fit everything you ruled in and out. We'll look again every day you open this page. A wider area, price or year range would help most.` : d.auto && d.auto.state === "failed" ? "The listing search didn't answer. Reload in a few minutes and it runs again." : "Your list will appear on this page. We'll email you when it's ready."}</p>`}</section>
  ${ready ? "" : `<ol class="track three" aria-label="Progress">${[["Received", "We have your request."], ["Searching", "Reading listings and checking options, photos and window stickers."], ["Your list", "Confirmed matches first, then near misses."]].map(([t, s], i) => `<li class="${i < step ? "done" : i === step ? "cur" : ""}"${i === step ? ' aria-current="step"' : ""}><span class="dot" aria-hidden="true"></span><b>${t}</b><span>${s}</span></li>`).join("")}</ol>`}
  ${d.note ? `<aside class="note-us"><div class="mono">From Spec Scout</div><p>${esc(d.note)}</p></aside>` : ""}
  ${d.list.length > 2 ? `<div class="chips sorts" role="group" aria-label="Sort by">${Object.entries(SORT).map(([v, [l]]) => `<button type="button" class="chip" data-sort="${v}" aria-pressed="${sort === v}">${l}</button>`).join("")}</div>` : ""}
  ${busy ? `<div class="scan" role="status"><span class="mono">${ready ? "Checking for new listings" : "Searching"}</span><i></i></div>` : ""}
  ${studying ? `<div class="scan" role="status"><span class="mono">Researching ${studying} ${esc(name)} packages · first time, about two minutes</span><i></i></div>` : ""}
  ${reading ? `<div class="scan" role="status"><span class="mono">Reading dealer pages for your must-haves · ${reading - d.unread} of ${reading}</span><i></i></div>` : ""}
  <p class="err" role="alert">${esc(msg)}</p>
  ${sec("Confirmed matches", `Your must-haves are confirmed${list.some((m) => m.live) ? ". For used cars, read the Carfax before you go further" : " where we could check them"}.${r.wants_quote ? " Tap Interested and we'll go after the out-the-door price in writing." : " Tap Interested and we'll follow up on it."}`, yes)}
  ${sec("Possible matches", `Listed for sale now. The dealer's page doesn't settle every must-have on these. Tap Interested and we'll check${r.wants_quote ? " and ask for the out-the-door price in writing" : ""}.`, maybe)}
  ${sec("Near misses", "Close, with something you'd need to give up.", near)}
  ${guideBox(d)}
  <section class="sec"><div class="sec-h"><h2 class="h2">What you asked for</h2></div><dl class="ask">
    <div><dt>Car</dt><dd><b>${esc(wish(r))}</b>${[r.condition === "new" ? "New" : r.condition === "used" ? "Used or certified" : "New or used", r.max_price && "Up to " + money(r.max_price), r.max_miles && "Under " + num(r.max_miles) + " miles"].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("")}</dd></div>
    ${r.must.length || r.details ? `<div><dt>Must have</dt><dd>${esc([...r.must, r.details].filter(Boolean).join(" · "))}</dd></div>` : ""}
    ${r.colors_out.length ? `<div><dt>Not</dt><dd>${esc(r.colors_out.join(", "))}</dd></div>` : ""}
    <div><dt>Area</dt><dd>${esc(r.zip)} · ${r.radius === "Anywhere" ? "anywhere in the US" : "within " + esc(r.radius) + " miles"}</dd></div></dl></section>
  <footer class="foot"><p>${ready ? "Listings change quickly, so a car can sell before we update this page. " : ""}Want to change something? Reply to our email or write <a href="mailto:hello@specscout.io">hello@specscout.io</a>.</p>
    ${ready ? `<p><a class="link" href="/grade">Got a written offer on one of these? Grade it <i class="arr" aria-hidden="true"></i></a></p>` : ""}${badge()}</footer>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copy],[data-fact],[data-sort],[data-pick],[data-step],[data-shot]"); if (!b || !D) return;
  if (b.dataset.copy) { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "VIN copied"; } catch { b.textContent = b.dataset.copy; } return; }
  if (b.dataset.fact) {
    const m = here(), t = document.querySelector("#fact").value.trim(); if (!t) return document.querySelector("#fact").focus(); b.disabled = true; b.textContent = "Checking";
    const r = await fetch("/api/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ k: key, match: m.id, factory: t.slice(0, 30000) }) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {};
    if (r && r.ok) renderFinder(j); else { m.factText = t; m.factErr = j.error || "That didn't go through. Try again in a minute."; renderFinder(D); } return;
  }
  if (b.dataset.step || b.dataset.shot) { const m = here(), n = (m.photos || []).length || 1; shot = b.dataset.shot ? +b.dataset.shot : (shot + +b.dataset.step + n) % n; const at = document.querySelector(".gal-t")?.scrollLeft || 0; carPage(m); const t = document.querySelector(".gal-t"); if (t) { t.scrollLeft = at; const c = t.children[shot]; if (c.offsetLeft < t.scrollLeft || c.offsetLeft + c.offsetWidth > t.scrollLeft + t.clientWidth) t.scrollLeft = c.offsetLeft - t.clientWidth / 2; } document.querySelector(b.dataset.shot ? `[data-shot="${shot}"]` : `[data-step="${b.dataset.step}"]`)?.focus({ preventScroll: true }); return; }
  if (b.dataset.sort) { sort = b.dataset.sort; return renderFinder(D); }
  const m = D.list.find((x) => x.id === b.dataset.id), was = m.pick || ""; m.pick = was === b.dataset.pick ? "" : b.dataset.pick; msg = ""; renderFinder(D);
  document.querySelector(`[data-pick="${b.dataset.pick}"][data-id="${m.id}"]`)?.focus({ preventScroll: true });
  if (D.demo) return;
  try { await post({ match: m.id, pick: m.pick }); }
  catch { m.pick = was; msg = "That didn't save. Try again in a minute."; renderFinder(D); }
});
let listY = 0;
window.addEventListener("hashchange", (e) => { if (!D) return; msg = ""; const to = here(); if (to) { if (!/#./.test(e.oldURL)) listY = window.__y || 0; shot = 0; } renderFinder(D); window.scrollTo({ top: to ? 0 : listY, behavior: "instant" }); });
window.addEventListener("scroll", () => { if (!here()) window.__y = scrollY; }, { passive: true });
// A photo that won't load leaves a plain tile instead of a broken picture.
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") { e.target.closest(".gal-t button")?.remove(); e.target.style.visibility = "hidden"; } }, true);
