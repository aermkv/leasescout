// Links, images and scripts on every page exist, and nothing private is in the public code. Run: npm test
import assert from "node:assert"; import fs from "node:fs"; import path from "node:path"; import { execSync } from "node:child_process";
const files = execSync("git ls-files", { encoding: "utf8" }).trim().split("\n"), has = new Set(files);
const known = new Set(["/_vercel/insights/script.js"]);
let n = 0;
for (const f of files.filter((x) => x.endsWith(".html"))) {
  const s = fs.readFileSync(f, "utf8");
  for (const [, u] of s.matchAll(/(?:href|src)="(\/[^"$]*)"/g)) {
    const p = u.split(/[?#]/)[0]; if (p === "/" || known.has(p) || /^\/(api|r)\//.test(p)) continue;
    const k = p.replace(/^\/|\/$/g, ""); n++;
    assert(has.has(k) || has.has(k + ".html") || has.has(k + "/index.html"), `${f}: nothing at ${u}`);
  }
  for (const [t] of s.matchAll(/<img\b[^>]*>/g)) assert(/\balt="/.test(t), `${f}: image without alt text: ${t.slice(0, 90)}`);
  if (!f.startsWith("404")) assert(/<title>[^<]+<\/title>/.test(s), `${f}: no title`);
}
for (const f of files.filter((x) => /\.(js|mjs)$/.test(x))) execSync(`node --check "${f}"`, { stdio: "pipe" });
for (const f of files.filter((x) => /\.(js|mjs|html|md|json|sql)$/.test(x))) assert(!/sk-ant-[a-z0-9]|sb_secret_[A-Za-z0-9]{8}|GOCSPX-[\w-]{10}/.test(fs.readFileSync(f, "utf8")), `${f}: looks like a secret`);
const fns = files.filter((x) => /^api\//.test(x) && x.endsWith(".js") && !x.split(path.posix.sep).some((p) => p.startsWith("_")));
assert(fns.length <= 12, `${fns.length} API functions; the free Vercel plan allows 12`);
console.log("ok", n, "links,", fns.length, "of 12 functions");
