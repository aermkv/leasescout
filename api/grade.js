// POST /api/grade — the standalone deal grader's "get a human review" submit. The instant grade runs in the browser;
// this saves the offer (and an optional offer-sheet photo or PDF, up to ~3 MB) for the operator.
import crypto from "node:crypto";
import { handle, send, readJson, db, storage, env, siteUrl } from "./_lib.js";
import { sendOps } from "./_mail.js";
import { gradeOffer, cleanOffer, money } from "../assets/js/grade.js";

const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };
export default handle(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const b = await readJson(req, 4.4 * 1024 * 1024);
  if (b.website) return send(res, 200, { ok: true });                       // honeypot
  const email = str(b.email, 200).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: "Enter a valid email address." });
  if (!b.agree) return send(res, 400, { error: "Tick the box so we can review your offer." });
  const offer = cleanOffer(b.offer || {});
  const grade = gradeOffer(offer);
  const id = crypto.randomUUID();
  let file_path = null, file_name = null;
  if (b.file && b.file.data) {
    const ext = TYPES[b.file.type];
    if (!ext) return send(res, 400, { error: "Upload a photo (JPG, PNG, HEIC) or a PDF." });
    const buf = Buffer.from(String(b.file.data), "base64");
    if (buf.length > 3.2 * 1024 * 1024) return send(res, 413, { error: "That file is over 3 MB. Try a smaller photo or a screenshot." });
    file_path = `${id}/offer.${ext}`; file_name = str(b.file.name, 120) || `offer.${ext}`;
    await storage(`object/offers/${file_path}`, { method: "POST", body: buf, type: b.file.type });
  }
  if (!grade.grade && !file_path && !str(b.details, 10)) return send(res, 400, { error: "Add the offer's numbers, a photo of it, or paste it in." });
  const row = { id, name: str(b.name, 120), email, car: str(b.car, 120), dealer: str(b.dealer, 120), zip: str(b.zip, 5),
    offer, grade, details: str(b.details, 5000), file_path, file_name, source: str(b.source, 300), user_agent: str(b.ua, 300) };
  await db("grade_requests", { method: "POST", body: row });
  const ops = env("OPS_REPLY_TO", false);
  const line = grade.grade ? `${grade.grade} · ${grade.verdict}` : "Not graded yet (numbers missing)";
  await Promise.allSettled([
    ops && sendOps({ to: ops, replyTo: email, subject: `Grade request: ${row.car || "an offer"}${row.dealer ? " from " + row.dealer : ""} (${line})`,
      text: `${row.name || "Someone"} <${email}>\n${row.car} · ${row.dealer} · ${offer.type}\nInstant grade: ${line}\n${file_path ? "Offer sheet attached (open it on /admin)\n" : ""}${row.details ? "\nPasted:\n" + row.details.slice(0, 1500) + "\n" : ""}\nOpen: ${siteUrl()}/admin/` }),
    sendOps({ to: email, replyTo: ops || undefined, subject: "Your offer is in for review — Spec Scout",
      text: `Hi ${(row.name || "there").split(" ")[0]},\n\nThanks for sending your ${row.car || "car"} offer${row.dealer ? " from " + row.dealer : ""}.\n\n${grade.grade ? `Instant grade: ${grade.grade} (${grade.verdict}).${grade.metrics.effective ? " Effective cost " + money(grade.metrics.effective) + "/mo." : ""}${grade.metrics.otd ? " Out the door " + money(grade.metrics.otd) + "." : ""}\n\n` : ""}A person will look over ${file_path ? "the offer sheet and " : ""}the numbers and email you a reviewed grade, plus what to push back on, usually within a day.\n\nWant us to get competing quotes too? Start here: ${siteUrl()}/start\n\nSpec Scout` })
  ]);
  send(res, 201, { ok: true, id, grade });
});
