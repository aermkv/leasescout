// GET /api/comps?car=2027+BMW+X5+xDrive40i&type=lease&msrp=&term=&monthly=&selling= — recent offers on the same model, for the grader page.
import { handle, send } from "./_lib.js";
import { findComps } from "./_comps.js";

export default handle(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET" });
  const q = new URL(req.url, "http://x").searchParams, car = String(q.get("car") || "").slice(0, 120);
  if (car.trim().length < 4) return send(res, 200, { comps: null });
  const offer = {}; for (const k of ["msrp", "term", "monthly", "selling"]) if (q.get(k)) offer[k] = q.get(k);
  send(res, 200, { comps: await findComps(car, offer) });
});
