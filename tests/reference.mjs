// Grades real, publicly posted offers and compares with what experienced leasers said. Run: node tests/reference.mjs
import fs from "node:fs"; import { gradeOffer } from "../assets/js/grade.js";
const deals = JSON.parse(fs.readFileSync(new URL("./reference-deals.json", import.meta.url)));
const ok = { strong: "AB", fair: "BC", weak: "CDF" }; const T = {};
for (const d of deals) { const g = gradeOffer({ type: "lease", ...d.o }); const m = d.view === "none" ? null : ok[d.view].includes(g.grade); const set = d.holdout ? "blind" : "tuned";
  if (m !== null) { T[set] = T[set] || [0, 0]; T[set][1]++; T[set][0] += m; }
  console.log(m === null ? " . " : m ? "ok " : "OFF", set, d.view.padEnd(6), g.grade, String(g.score).padStart(3), g.incomplete ? "inc" : "   ", String(g.metrics.onePct).padEnd(5), String(g.metrics.discount ?? "-").padEnd(5), d.car); }
console.log(Object.entries(T).map(([k, [a, b]]) => `${k}: ${a}/${b}`).join("  "));
