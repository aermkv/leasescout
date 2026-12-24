// Remembers where this visit came from (campaign tag or referring site) and counts the steps reached.
// Lasts until the tab closes: no cookies, names or addresses. Skipped when the browser asks sites not to track.
(function () {
  var get = function (s, k) { try { return s.getItem(k) || ""; } catch (e) { return ""; } }, S = null, L = null;
  try { S = sessionStorage; L = localStorage; } catch (e) {}
  try {
    var q = new URLSearchParams(location.search), ref = document.referrer && new URL(document.referrer).hostname !== location.hostname ? new URL(document.referrer).hostname : "";
    var tag = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return (q.get(k) || "").replace(/[^\w.-]/g, "").slice(0, 40); }).filter(Boolean).join("/");
    if ((tag || ref) && !get(S, "specscout-src")) S.setItem("specscout-src", tag || ref);
  } catch (e) {}
  window.specscoutSource = function () { return get(S, "specscout-src") || "direct"; };
  window.specscoutTest = function () { return get(L, "specscout-test") === "1"; };   // set from /admin: this browser's visits are tests
  var off = navigator.globalPrivacyControl || navigator.doNotTrack === "1", sent = {}, v = get(S, "specscout-visit");
  if (!v && S) { v = Array.from(crypto.getRandomValues(new Uint8Array(10)), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); try { S.setItem("specscout-visit", v); } catch (e) { v = ""; } }
  window.specscoutEvent = function (step) {
    if (off || !v || sent[step]) return; sent[step] = 1;
    try { fetch("/api/event", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ v: v, step: step, src: specscoutSource(), test: specscoutTest() }) }).catch(function () {}); } catch (e) {}
  };
  var page = { "": "home", start: "start", grade: "grade", find: "find" }[location.pathname.replace(/^\/|\/$|\/index\.html$/g, "")];
  if (page) { specscoutEvent("visit"); specscoutEvent(page); }
})();
