// GET /api/comps?car=…&sales=1 — recorded sale prices (plug-in cars; slower, so it's a separate call).
// GET /api/comps?car=2027+BMW+X5+xDrive40i&type=lease&msrp=&term=&monthly=&selling= — recent offers on the same model, for the grader page.
import { handle, send } from "./_lib.js";
import { findComps } from "./_comps.js";
import { findSales } from "./_sales.js";
import { findMarket } from "./_market.js";

export default handle(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET" });
  const q = new URL(req.url, "http://x").searchParams, car = String(q.get("car") || "").slice(0, 120);
  if (car.trim().length < 4) return send(res, 200, { comps: null });
  if (q.get("sales")) return send(res, 200, { sales: await findSales(car).catch((e) => { console.error("sales", e.message); return null; }) });
  const offer = {}; for (const k of ["msrp", "term", "monthly", "selling"]) if (q.get(k)) offer[k] = q.get(k);
  const [comps, market] = await Promise.all([findComps(car, offer), findMarket(car, { used: q.get("used") === "yes", odometer: q.get("odometer") }).catch((e) => { console.error("market", e.message); return null; })]);
  send(res, 200, { comps, market });
});
