// /api/admin/<action> — one function for every operator endpoint (Vercel's Hobby plan allows 12 functions).
import list from "../_admin/list.js";
import opsConnect from "../_admin/ops-connect.js";
import sendMail from "../_admin/send.js";
import update from "../_admin/update.js";
import offer from "../_admin/offer.js";
import notify from "../_admin/notify.js";
import file from "../_admin/file.js";
import agent, { tickRoute } from "../_admin/agent.js";

const ROUTES = { list, "ops-connect": opsConnect, send: sendMail, update, offer, notify, file, agent, tick: tickRoute };
export default function (req, res) {
  const action = new URL(req.url, "http://x").pathname.split("/").filter(Boolean).pop();
  const fn = ROUTES[action];
  if (!fn) { res.statusCode = 404; res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ error: "Not found" })); }
  return fn(req, res);
}
