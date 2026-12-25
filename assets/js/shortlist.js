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

function card(m) {
  const price = m.otd ? `<b>${money(m.otd)}</b><span>out the door, in writing</span>${m.price ? `<span class="faint">listed at ${money(m.price)}</span>` : ""}` : m.price ? `<b>${money(m.price)}</b><span>listed price, before tax and fees</span>` : `<b>Ask</b><span>no price listed</span>`;
  return `<li class="car${m.gone ? " gone" : ""}${m.pick === "no" ? " passed" : ""}"><div class="car-h"><div><h3>${esc(m.car)}</h3><p>${esc([m.color, m.miles != null ? num(m.miles) + " miles" : ""].filter(Boolean).join(" · "))}</p></div><div class="car-p">${price}</div></div>
    <p class="car-d">${esc([m.dealer, m.city].filter(Boolean).join(", "))}${m.distance != null ? ` · about ${num(m.distance)} miles away` : ""}</p>
    ${m.checked.length || m.unsure.length ? `<ul class="findings">${m.checked.map((t) => `<li class="good"><i aria-hidden="true">✓</i><span>${esc(t)}</span></li>`).join("")}${m.unsure.map((t) => `<li class="warn"><i aria-hidden="true">?</i><span>Not confirmed yet: ${esc(t)}</span></li>`).join("")}</ul>` : ""}
    ${m.note ? `<p class="car-n">${esc(m.note)}</p>` : ""}
    ${m.gone ? `<p class="mono faint">Sold or no longer listed</p>` : `<div class="row car-a"><button type="button" class="chip" data-pick="yes" data-id="${esc(m.id)}" aria-pressed="${m.pick === "yes"}">${m.pick === "yes" ? "✓ " : ""}Interested</button><button type="button" class="chip" data-pick="no" data-id="${esc(m.id)}" aria-pressed="${m.pick === "no"}">Not for me</button>
      ${m.url ? `<a class="link say" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer nofollow">Dealer's listing <i class="arr out" aria-hidden="true"></i></a>` : ""}</div>`}</li>`;
}
export function renderFinder(d, k) {
  D = d; key = k || key; const r = d.request, ready = !!d.published_at, live = d.list.filter((m) => !m.gone), name = `${r.make} ${r.model}`;
  const by = SORT[sort][1], list = by ? d.list.slice().sort((a, b) => (a.gone - b.gone) || by(a) - by(b)) : d.list;
  const yes = list.filter((m) => m.fit !== "near"), near = list.filter((m) => m.fit === "near"), n = live.filter((m) => m.fit !== "near").length;
  const head = !ready ? `We're looking for your ${name}.` : live.length ? (n ? `${n} match${n > 1 ? "es" : ""} for your ${name}.` : `${live.length} close match${live.length > 1 ? "es" : ""} for your ${name}.`) : `No ${name} matches yet.`;
  const step = ready ? 2 : r.searching ? 1 : 0;
  document.querySelector("#who").textContent = d.demo ? "Example list" : `${r.name ? r.name + "'s" : "Your"} car search`;
  document.title = `${ready ? "Your list" : "Your search"} — Spec Scout`;
  const sec = (t, sub, l) => l.length ? `<section class="sec"><div class="sec-h"><h2 class="h2">${t}</h2><p class="dim">${sub}</p></div><ul class="cars">${l.map(card).join("")}</ul></section>` : "";
  document.querySelector("#app").innerHTML = `
  ${d.demo ? `<p class="demo mono">Example page with made-up dealers and prices. Yours looks like this once we have a list.</p>` : ""}
  <section class="hero"><div class="mono faint">Car finder · ${ready ? "updated " + day(d.updated_at) : "since " + day(r.created_at)}</div><h1 class="h1">${esc(head)}</h1>
    ${ready ? "" : `<p class="lede">Your list will appear on this page, usually within a few days. We'll email you when it's ready.</p>`}</section>
  ${ready ? "" : `<ol class="track three" aria-label="Progress">${[["Received", "We have your request."], ["Searching", "Reading listings and checking options, photos and window stickers."], ["Your list", "Confirmed matches first, then near misses."]].map(([t, s], i) => `<li class="${i < step ? "done" : i === step ? "cur" : ""}"${i === step ? ' aria-current="step"' : ""}><span class="dot" aria-hidden="true"></span><b>${t}</b><span>${s}</span></li>`).join("")}</ol>`}
  ${d.note ? `<aside class="note-us"><div class="mono">From Spec Scout</div><p>${esc(d.note)}</p></aside>` : ""}
  ${d.list.length > 2 ? `<div class="chips sorts" role="group" aria-label="Sort by">${Object.entries(SORT).map(([v, [l]]) => `<button type="button" class="chip" data-sort="${v}" aria-pressed="${sort === v}">${l}</button>`).join("")}</div>` : ""}
  <p class="err" role="alert">${esc(msg)}</p>
  ${sec("Confirmed matches", `Everything you asked for that we could check.${r.wants_quote ? " Tap Interested and we'll go after the out-the-door price in writing." : " Tap Interested and we'll follow up on it."}`, yes)}
  ${sec("Near misses", "Close, with something you'd need to give up.", near)}
  <section class="sec"><div class="sec-h"><h2 class="h2">What you asked for</h2></div><dl class="ask">
    <div><dt>Car</dt><dd><b>${esc(wish(r))}</b>${[r.condition === "new" ? "New" : r.condition === "used" ? "Used or certified" : "New or used", r.max_price && "Up to " + money(r.max_price), r.max_miles && "Under " + num(r.max_miles) + " miles"].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("")}</dd></div>
    ${r.must.length || r.details ? `<div><dt>Must have</dt><dd>${esc([...r.must, r.details].filter(Boolean).join(" · "))}</dd></div>` : ""}
    ${r.colors_out.length ? `<div><dt>Not</dt><dd>${esc(r.colors_out.join(", "))}</dd></div>` : ""}
    <div><dt>Area</dt><dd>${esc(r.zip)} · ${r.radius === "Anywhere" ? "anywhere in the US" : "within " + esc(r.radius) + " miles"}</dd></div></dl></section>
  <footer class="foot"><p>${ready ? "Listings change quickly, so a car can sell before we update this page. " : ""}Want to change something? Reply to our email or write <a href="mailto:hello@specscout.io">hello@specscout.io</a>.</p>
    ${ready ? `<p><a class="link" href="/grade">Got a written offer on one of these? Grade it <i class="arr" aria-hidden="true"></i></a></p>` : ""}</footer>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-sort],[data-pick]"); if (!b || !D) return;
  if (b.dataset.sort) { sort = b.dataset.sort; return renderFinder(D); }
  const m = D.list.find((x) => x.id === b.dataset.id), was = m.pick || ""; m.pick = was === b.dataset.pick ? "" : b.dataset.pick; msg = ""; renderFinder(D);
  document.querySelector(`[data-pick="${b.dataset.pick}"][data-id="${m.id}"]`)?.focus({ preventScroll: true });
  if (D.demo) return;
  try { const r = await fetch("/api/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ k: key, match: m.id, pick: m.pick }) }); if (!r.ok) throw 0; }
  catch { m.pick = was; msg = "That didn't save. Try again in a minute."; renderFinder(D); }
});
