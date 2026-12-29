// Every way to pay that the offer shows, worked out and compared. Arithmetic only; runs in the browser and on the server.
const num = (v) => { if (v === null || v === undefined || v === "" || v === false) return null; const n = Number(String(v).replace(/[^0-9.\-]/g, "")); return Number.isFinite(n) ? n : null; };
const money = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("en-US");
export const pay = (P, apr, n) => { const r = apr / 1200; return r ? P * r / (1 - (1 + r) ** -n) : P / n; };
export const principalOf = (m, apr, n) => { const r = apr / 1200; return r ? m * (1 - (1 + r) ** -n) / r : m * n; };
const owedAfter = (P, apr, n, k) => { const r = apr / 1200, m = pay(P, apr, n); return k >= n ? 0 : r ? P * (1 + r) ** k - m * ((1 + r) ** k - 1) / r : P - m * k; };
function rateOf(P, m, n) { if (!(P > 0) || m * n < P) return null; let a = 0, b = 60; for (let i = 0; i < 60; i++) { const c = (a + b) / 2; pay(P, c, n) > m ? (b = c) : (a = c); } return a < 59 ? Math.round(a * 100) / 100 : null; }
const FIELDS = ["term", "down", "monthly", "apr", "mf", "miles", "residual_pct", "residual_amt"];
export function cleanOptions(l) {
  return (Array.isArray(l) ? l : []).slice(0, 16).map((x) => { const o = { kind: x && x.kind === "lease" ? "lease" : "loan" }; for (const k of FIELDS) { const v = num(x && x[k]); if (v != null && v >= 0 && v < 1e6) o[k] = v; } return o; }).filter((o) => o.monthly > 0 && o.term > 0 && o.term <= 120);
}
// Which one the form starts on: the cheapest rate, then the longest at that rate, then the least money down.
export function pickOption(l, kind) {
  return l.filter((o) => o.kind === kind).sort((a, b) => kind === "loan" ? (a.apr ?? 99) - (b.apr ?? 99) || b.term - a.term || (a.down || 0) - (b.down || 0) : (a.down || 0) - (b.down || 0) || a.term - b.term)[0] || null;
}
export function analyze(o) {
  let list = cleanOptions(o.options); const lease = o.type !== "buy", m0 = num(o.monthly), t0 = num(o.term);
  // The numbers in the form count as an option too, so a plain offer gets the same treatment.
  if (m0 > 0 && t0 > 0 && !list.some((x) => x.kind === (lease ? "lease" : "loan") && x.term === t0 && Math.abs(x.monthly - m0) < 1)) list = [{ kind: lease ? "lease" : "loan", term: t0, monthly: m0, down: num(lease ? o.das : o.down) || 0, ...(num(o.apr) != null && !lease ? { apr: num(o.apr) } : {}), ...(num(o.miles) ? { miles: num(o.miles) } : {}) }, ...list];
  const otd = num(o.otd), trade = (num(o.trade_value) || 0) - (num(o.trade_payoff) || 0), stated = num(o.amount_financed), say = [], loans = [], leases = [];
  for (const x of list) {
    if (x.kind === "loan") {
      const down = x.down || 0, P = stated > 0 && list.filter((y) => y.kind === "loan").length === 1 ? stated : otd > 0 ? otd - down - trade : x.apr != null ? principalOf(x.monthly, x.apr, x.term) : null;
      const apr = x.apr ?? (P ? rateOf(P, x.monthly, x.term) : null), should = P && apr != null ? pay(P, apr, x.term) : null;
      loans.push({ ...x, down, apr, guessed: x.apr == null && apr != null, financed: P && Math.round(P), interest: P ? Math.round(x.monthly * x.term - P) : null, total: Math.round(x.monthly * x.term + down), gap: should && x.apr != null ? Math.round((x.monthly - should) * x.term) : 0 });
    } else { const down = x.down || 0, first = num(o.das) != null && x.monthly === m0 && o.first_in_das !== false && o.first_in_das !== "no" && !list.some((y) => y !== x && y.kind === "lease") && down >= x.monthly ? 1 : 0, total = x.monthly * (x.term - first) + down; leases.push({ ...x, down, total: Math.round(total), effective: Math.round(total / x.term) }); }
  }
  const known = loans.filter((x) => x.interest != null && x.interest >= 0), rates = known.filter((x) => x.apr != null);
  // Loans: what the longer term really costs, at the same money down.
  const downs = [...new Set(known.map((x) => x.down))].sort((a, b) => a - b), same = known.filter((x) => x.down === downs[0]).sort((a, b) => a.term - b.term);
  if (same.length > 1) {
    const s = same[0], l = same[same.length - 1], mid = same.length > 2 ? same[same.length - 2] : null;
    const c = mid || s; if (l.interest - c.interest > 200) say.push(["warn", `Going from ${c.term} to ${l.term} months lowers the payment by ${money(c.monthly - l.monthly)} but adds ${money(l.interest - c.interest)} in interest${l.apr > c.apr ? `, because the rate also goes from ${c.apr}% to ${l.apr}%` : ""}.`]);
  } else if (known.length === 1 && known[0].interest > 0) {
    const x = known[0]; say.push([x.apr > 9 ? "warn" : "info", `You'd pay ${money(x.interest)} in interest over ${x.term} months${x.apr != null ? ` at ${x.guessed ? "about " : ""}${x.apr}%` : ""}.${x.guessed ? " The rate isn't listed, so we worked it out from the payment." : ""}`]);
    if (x.apr > 3 && x.financed) say.push(["info", `A rate one point lower would save about ${money((pay(x.financed, x.apr, x.term) - pay(x.financed, x.apr - 1, x.term)) * x.term)}. A credit union quote is a quick way to find out.`]);
  }
  if (rates.length && rates.every((x) => x.apr <= 2.99)) say.push(["good", `${[...new Set(rates.map((x) => x.apr + "%"))].join(" and ")} ${new Set(rates.map((x) => x.apr)).size > 1 ? "are" : "is"} well below what banks usually charge. Ask what credit score it needs, and whether taking cash instead would lower the price.`]);
  const pair = known.filter((x) => x.term === (same[same.length - 1] || {}).term).sort((a, b) => a.down - b.down);
  if (pair.length > 1 && pair[0].interest > pair[pair.length - 1].interest) { const a = pair[0], b = pair[pair.length - 1], k = (b.down - a.down) / 1000; if (k > 0) say.push(["info", `On the loan, each extra $1,000 down saves only about ${money((a.interest - b.interest) / k)} in interest over ${a.term} months.${a.apr < 4 ? " At this rate, keeping the cash may suit you better." : ""}`]); }
  const off = loans.filter((x) => x.gap > Math.max(150, x.financed * 0.01));
  if (off.length) say.push(["bad", `${off.length === loans.length ? "The loan payments don't" : `The ${off.map((x) => `${x.term}-month`).filter((v, i, a) => a.indexOf(v) === i).join(" and ")} payment doesn't`} match the price and rate shown: about ${money(Math.max(...off.map((x) => x.gap)))} extra over the loan. Something may be packed in.`]);
  else if (otd > 0 && loans.filter((x) => x.apr != null && !x.guessed).length > 1) say.push(["good", `We recalculated all ${loans.length} loan payments. They match the balance and rates shown, so nothing is hidden in them.`]);
  // Leases: what money down buys, and what happens to it if the car is lost.
  const byDown = [...leases].sort((a, b) => a.down - b.down), sameL = byDown.filter((x) => x.term === (byDown[0] || {}).term && (x.miles || 0) === (byDown[0].miles || 0)); let zero = null;
  if (sameL.length > 1 && sameL[sameL.length - 1].down > sameL[0].down) {
    const a = sameL[0], b = sameL[sameL.length - 1], k = (b.down - a.down) / 1000, cut = (a.monthly - b.monthly) / k, save = (a.total - b.total) / k; zero = Math.round(a.monthly + cut * a.down / 1000);
    say.push(["info", `On the lease, each $1,000 down lowers the payment by about ${money(cut)} but saves only about ${money(Math.max(0, save))} in total over ${a.term} months.`]);
    if (a.down > 0) say.push(["info", `With nothing down, this lease would be about ${money(zero)}/mo. Ask for that number.`]);
  }
  const cash = byDown.length ? byDown[0].down - (o.first_in_das === false || o.first_in_das === "no" ? 0 : byDown[0].monthly) : 0;
  if (byDown.length && (byDown[byDown.length - 1].down >= 2000 && cash > 900)) say.push(["warn", `Money down on a lease is at risk. If the car is totaled or stolen, insurance and gap coverage pay the leasing company, and you normally don't get your ${sameL.length > 1 ? `${money(byDown[0].down)} to ${money(byDown[byDown.length - 1].down)}` : "down payment"} back. Put down as little as you can.`]);
  // Lease or loan? The car's value at the end decides, so say what value makes them even.
  let even = null; const L = byDown[0];
  if (L && known.length) {
    const B = known.filter((x) => x.term > L.term && x.apr != null && x.financed).sort((a, b) => Math.abs(a.down - L.down) - Math.abs(b.down - L.down) || a.interest - b.interest)[0];
    if (B) { const paid = B.down + B.monthly * L.term, owe = owedAfter(B.financed, B.apr, B.term, L.term), v = paid + owe - L.total, price = num(o.selling) || otd; even = Math.round(v / 100) * 100;
      if (v > 0) say.push(["info", `Lease or buy? Over ${L.term} months the lease costs ${money(L.total)} and you give the car back. With the ${B.term}-month loan you'd have paid ${money(paid)} and still owe ${money(owe)}. Buying wins if the car is then worth more than about ${money(even)}${price ? `, ${Math.round(even / price * 100)}% of today's price` : ""}. That's before repairs and lease-end fees.`]); }
  }
  return { loans, leases, say, zero, even, n: loans.length + leases.length };
}
