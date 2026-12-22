// Grades real, publicly posted offers and compares with what experienced leasers said. Run: node tests/reference.mjs
import fs from "node:fs"; import { gradeOffer } from "../assets/js/grade.js";
const deals = JSON.parse(fs.readFileSync(new URL("./reference-deals.json", import.meta.url)));
const ok = { strong: "AB", fair: "BC", weak: "CDF" }; let hit = 0;
for (const d of deals) { const g = gradeOffer({ type: "lease", ...d.o }); const m = ok[d.view].includes(g.grade); hit += m;
  console.log(m ? "ok " : "OFF", d.view.padEnd(6), g.grade, String(g.score).padStart(3), g.incomplete ? "inc" : "   ", String(g.metrics.onePct).padEnd(5), String(g.metrics.discount ?? "-").padEnd(5), d.car); }
console.log(`${hit}/${deals.length} agree`);
