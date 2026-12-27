// /account — sign in with an emailed code, then every search you have with us.
const $ = (s) => document.querySelector(s), esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const S = { email: "", step: "load", me: "", list: [], msg: "", code: "" }, WORD = { new: "Getting started", reviewing: "Finding dealers", outreach: "Dealers contacted", comparing: "Comparing quotes", negotiating: "Negotiating", delivered: "Best offers ready", searching: "Searching", sent: "List ready", closed: "Ended" };
const post = async (b) => { const r = await fetch("/api/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Something went wrong. Try again in a minute."); return j; };
const day = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
function render(focus) {
  $("#out").hidden = !S.me;
  $("#app").innerHTML = S.step === "load" ? "" : S.me ? `<h1 class="h1">Your searches</h1><p class="dim">Signed in as ${esc(S.me)}</p><p class="err" role="alert">${esc(S.msg)}</p>
    ${S.list.length ? `<ul class="mine">${S.list.map((x) => `<li><div><span class="mono faint">${esc(x.kind)} · ${day(x.at)}</span><h2><a href="${esc(x.url)}">${esc(x.title)}</a></h2><p class="dim">${esc(WORD[x.status] || x.status)}${x.dealers ? ` · ${x.dealers} dealer${x.dealers > 1 ? "s" : ""}` : ""}${x.quotes ? ` · ${x.quotes} quote${x.quotes > 1 ? "s" : ""}` : ""}</p></div>
      <div class="row"><a class="btn ghost" href="${esc(x.url)}">Open <i class="arr" aria-hidden="true"></i></a>${x.status !== "closed" ? `<button type="button" class="link say" data-stop="${esc(x.id)}">End this search</button>` : ""}</div></li>`).join("")}</ul>` : `<p class="none">No searches yet.</p>`}<p><a class="btn" href="/start">Start a new search <i class="arr" aria-hidden="true"></i></a></p>`
    : S.step === "code" ? `<h1 class="h1">Check your email</h1><p class="lede">If ${esc(S.email)} has a search with us, a six-digit code is on its way. It works for 15 minutes.</p><form data-f="code"><div class="field"><label for="code">Code</label><input id="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" value="${esc(S.code)}"></div><p class="err" role="alert">${esc(S.msg)}</p><button class="btn">Sign in <i class="arr" aria-hidden="true"></i></button> <button type="button" class="link say" data-again>Use another email or send a new code</button></form>`
    : `<h1 class="h1">Your searches</h1><p class="lede">Enter the email you used. We'll send a code, so there's no password to remember.</p><form data-f="email"><div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" value="${esc(S.email)}"></div><p class="err" role="alert">${esc(S.msg)}</p><button class="btn">Email me a code <i class="arr" aria-hidden="true"></i></button></form><p class="dim">New here? You don't need an account first. <a class="link say" href="/start">Start a search</a></p>`;
  if (focus) $("#code, #email")?.focus();
}
document.addEventListener("submit", async (e) => {
  e.preventDefault(); const b = e.target.querySelector("button"); b.disabled = true; S.msg = "";
  try { if (e.target.dataset.f === "email") { S.email = $("#email").value.trim(); await post({ email: S.email }); S.step = "code"; } else { S.code = $("#code").value.trim(); const j = await post({ email: S.email, code: S.code }); S.me = j.email; S.list = j.searches; } } catch (err) { S.msg = err.message; } render(true);
});
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-again]")) { S.step = "email"; S.code = S.msg = ""; return render(true); }
  if (e.target.closest("#out")) { await post({ out: true }).catch(() => {}); Object.assign(S, { me: "", list: [], step: "email" }); return render(); }
  const s = e.target.closest("[data-stop]"); if (s && confirm("End this search? We'll stop contacting dealers for it.")) { try { S.list = (await post({ stop: s.dataset.stop })).searches; S.msg = ""; } catch (err) { S.msg = err.message; } render(); }
});
(async () => {
  try { const j = await (await fetch("/api/account")).json(); S.me = j.email || ""; S.list = j.searches || []; } catch { /* show the form */ }
  if (!S.me && location.hash.length > 10) try { const [em, c] = JSON.parse(atob(location.hash.slice(1).replace(/-/g, "+").replace(/_/g, "/"))); S.email = String(em); S.code = String(c); S.step = "code"; } catch { /* not a sign-in link */ }
  if (location.hash) history.replaceState(null, "", location.pathname); if (S.step === "load") S.step = "email"; render();
})();
