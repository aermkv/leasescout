// The first email a dealer gets. The form's preview and the server both use this, so what the shopper sees is what goes out.
const carName = (c) => [c.make, c.model === "Other" ? c.other : c.model].filter(Boolean).join(" ");
const andList = (a, w) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " " + w + " " + a[a.length - 1];
export const carText = (c) => (c.year ? c.year + " " : "") + carName(c) + (c.trim && c.trim !== "__other" ? " " + c.trim : "");
// Only on the first email to a dealer.
export const SIGN = "I'm the buyer. Spec Scout helps me collect and compare written quotes.";
// x: { type, car, tone, name, zip, pay, term, cashDown, apr, trade, tradeCar, tradeOwed, terms[], promo, miles, down, incent[], noAddons }
export function firstEmail(x) {
  const car = x.car ? x.car.now || carText(x.car) : "UX 300h Premium", stock = x.car && x.car.vin ? ` (VIN ${x.car.vin})` : "", n = x.name, t = x.tone; let base;
  if (x.type === "buy") {
    const how = x.pay === "Cash" ? "paying cash" : x.pay === "My own loan" ? "with my own financing" : `financing over ${x.term} months with ${x.cashDown} down`;
    const tr = x.trade ? " I also have a trade-in" + (x.tradeCar ? ": " + x.tradeCar : "") + "." : "";
    base = t === "brief" ? `Hi there,\nBest out-the-door price on the ${car}${stock}, ${how}? Itemized, please.${tr}\n${n}`
      : t === "business" ? `Hi there,\nI'm comparing written out-the-door quotes on the ${car}${stock}, ${how}${x.zip ? ", ZIP " + x.zip : ""}. Please itemize the selling price, each fee and tax${x.pay === "Dealer financing" ? ", plus the APR" : ""}.${tr}\nThank you,\n${n}`
      : `Hi there, hope your week's going well.\nI'm looking at the ${car}${stock} and getting a few written quotes before I decide. Could you send your best out-the-door price, ${how}? Itemized would be great.${tr}\nThanks,\n${n}`;
  } else {
    const l = x.terms || [], mo = l.length ? andList(l, "and") + "-month" : "", promo = x.promo && l.length ? ", plus your best promoted term if it's different" : "", terms = mo ? `${mo}, ${x.miles}-mile` : `${x.miles}-mile`;
    base = t === "brief" ? `Hi there,\nBest ${l.length ? l.join("/") + " mo" : "promoted-term"} / ${String(x.miles).replace(",000", "k")} lease on the ${car}${stock}, ${x.down} due at signing${promo}? Itemized in the email, please.\n${n}`
      : t === "business" ? `Hi there,\nI'm comparing written lease quotes on the ${car}${stock}: ${l.length ? andList(l, "or") + " months" : "your best promoted term"}, ${x.miles} miles a year, ${x.down} due at signing${x.zip ? ", ZIP " + x.zip : ""}${promo}. Please include the selling price, money factor and each fee.\nThank you,\n${n}`
      : `Hi there, hope your week's going well.\nI'm looking at the ${car}${stock} and getting a few written quotes before I decide. Could you put together your best ${terms} lease with ${x.down} due at signing${promo}? Itemized would be great.\nThanks,\n${n}`;
  }
  const lines = base.split("\n"), ex = [], inc = x.incent || [], c = x.car || {}, must = [...(c.feats || []), ...(c.pkgs || [])];
  if (must.length) ex.push(`It needs to have ${andList(must, "and")}.`); if ((c.out || []).length) ex.push(`Any color except ${andList(c.out.map((v) => v.toLowerCase()), "or")}.`);
  if (x.type === "buy" && x.pay !== "Cash" && /\d/.test(x.apr || "")) ex.push(x.pay === "My own loan" ? `I'm pre-approved at ${x.apr}% APR.` : `I'm pre-approved at ${x.apr}% APR, so please beat that if you can.`);
  if (inc.length) ex.push(`I may qualify for ${inc.map((i) => ({ "Military / veteran": "military", "Recent college grad": "recent-grad", "First responder": "first-responder", "I own this brand now": "loyalty", "I own another brand": "conquest", "Costco / USAA / AAA member": "member" }[i] || i)).join(", ").replace(/, ([^,]*)$/, " and $1")} incentives; please include any that apply.`);
  if (x.type === "buy" && x.trade) ex.push(`Please price the trade separately${x.tradeOwed ? ` (about ${x.tradeOwed} owed)` : ""}.`);
  if (x.noAddons) ex.push("No add-ons or market adjustment, please.");
  if (ex.length && lines.length > 2) lines[1] += " " + ex.join(" ");
  return lines.join("\n");
}
// The same fields, from a saved request.
export function fromRequest(r, car, tone) {
  const d = r.deal || {};
  return { type: r.deal_type, car, tone, name: String(r.name || "").trim().split(/\s+/)[0], zip: r.zip, pay: d.pay, term: d.term_months, cashDown: d.down || "$0", apr: d.preapproved_apr ? String(d.preapproved_apr) : "", trade: !!d.trade_in, tradeCar: d.trade_car, tradeOwed: d.trade_owed,
    terms: (d.terms && d.terms.length ? d.terms : d.promoted_term ? [] : [r.months]).map(String), promo: d.promoted_term !== false, miles: r.miles, down: r.due_at_signing || "$0", incent: d.incentives || [], noAddons: d.no_addons !== false };
}
