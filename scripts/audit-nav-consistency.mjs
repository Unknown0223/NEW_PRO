// Wave 0.1: nav-config.ts dagi barcha href <-> real page.tsx mavjudligi
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = "d:/SALEC — копия";
const src = readFileSync(join(root, "frontend/components/dashboard/nav-config.ts"), "utf8");

const hrefs = [...src.matchAll(/href:\s*"([^"]+)"/g)].map((m) => m[1]).filter((h) => h !== "#");
const uniq = [...new Set(hrefs)];
const dash = join(root, "frontend/app/(dashboard)");

const missing = [];
let okCount = 0;
for (const h of uniq) {
  const path = h.split("?")[0].split("#")[0].replace(/^\//, "");
  if (!path) {
    okCount++;
    continue;
  }
  if (existsSync(join(dash, path, "page.tsx"))) okCount++;
  else missing.push(h);
}

console.log(`Nav href (unique, # dan tashqari): ${uniq.length}`);
console.log(`Mavjud: ${okCount} · Yo'q (missing): ${missing.length}`);
if (missing.length) {
  console.log("\n--- NAV'DA BOR, SAHIFA YO'Q ---");
  for (const m of missing) console.log(" -", m);
}

// Teskari: orphan sahifalar (page.tsx bor, nav'da bandi yo'q)
const navPaths = new Set(
  uniq.map((h) => h.split("?")[0].split("#")[0].replace(/^\//, "")).filter(Boolean)
);
function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name === "page.tsx") {
      let rel = full.slice(dash.length + 1).replace(/\\/g, "/").replace(/\/page\.tsx$/, "");
      rel = rel.replace(/^\(dashboard\)\//, "");
      out.push(rel);
    }
  }
  return out;
}
const allPages = walk(dash, []);
const orphans = allPages.filter((p) => {
  for (const n of navPaths) if (p === n || p.startsWith(n + "/")) return false;
  return !p.split("/")[0].startsWith("["); // [id] kabi dinamik qatlam emas
});
console.log(`\nBarcha (dashboard) sahifalar: ${allPages.length}`);
console.log(`Orphan (nav'da bandi yo'q): ${orphans.length} ta`);
for (const o of orphans.sort()) console.log(" ?", o);