// Remembers where this visit came from (campaign tag or referring site) so a request can say which post it came from.
// Session only, no cookies, no ids. Read with window.specscoutSource().
(function () {
  try {
    var q = new URLSearchParams(location.search), ref = document.referrer && new URL(document.referrer).hostname !== location.hostname ? new URL(document.referrer).hostname : "";
    var tag = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return (q.get(k) || "").replace(/[^\w.-]/g, "").slice(0, 40); }).filter(Boolean).join("/");
    if ((tag || ref) && !sessionStorage.getItem("specscout-src")) sessionStorage.setItem("specscout-src", tag || ref);
  } catch (e) {}
  window.specscoutSource = function () { try { return sessionStorage.getItem("specscout-src") || "direct"; } catch (e) { return ""; } };
})();
