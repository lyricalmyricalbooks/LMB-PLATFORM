// Copies the pickers from this folder (the one source) into the shop's admin and the control room, or checks the copies.
//   node shared/pickers/sync.mjs          write the copies
//   node shared/pickers/sync.mjs --check  fail if a copy differs (pickers.test.js runs this)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
export const COPIES = [
  { from: "pickers.js", to: ["apps/shop/src/app/admin/pickers/pickers.js", "control-room/look/pickers.js"] },
  { from: "pickers.d.ts", to: ["apps/shop/src/app/admin/pickers/pickers.d.ts"] },
];
const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
export const expected = (from) => `// GENERATED from shared/pickers/${from} by shared/pickers/sync.mjs. Edit the source, never this copy.\n${read(resolve(here, from))}`;
export const stale = () => COPIES.flatMap(({ from, to }) => to.filter((t) => !existsSync(resolve(root, t)) || read(resolve(root, t)) !== expected(from)));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const bad = stale();
    if (bad.length) { console.error(`Out of date (run node shared/pickers/sync.mjs): ${bad.join(", ")}`); process.exit(1); }
  } else for (const { from, to } of COPIES) for (const t of to) { mkdirSync(dirname(resolve(root, t)), { recursive: true }); writeFileSync(resolve(root, t), expected(from)); }
}
