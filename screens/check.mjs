// Fails when the code can draw a screen that isn't on the kept list: node screens/check.mjs <app> [<app> …]
// (`--write` adds them instead). Each app is checked by the CI job that already runs when its code changes.
import fs from "node:fs";
import { listFile, listText, loadApp } from "./run.mjs";

const names = process.argv.slice(2).filter((a) => !a.startsWith("--")), write = process.argv.includes("--write");
let bad = 0;
for (const name of names) {
  const now = await listText(await loadApp(name));
  if (write) { fs.writeFileSync(listFile(name), now); continue; }
  const kept = new Set(fs.readFileSync(listFile(name), "utf8").replace(/\r/g, "").split("\n"));
  const missing = now.split("\n").filter((l) => !kept.has(l));
  if (missing.length) { bad += missing.length; console.error(`${name}: not on the list (run: node screens/check.mjs ${name} --write)\n  ${missing.join("\n  ")}`); }
  else console.log(`${name}: every screen the code can draw is on the list`);
}
process.exit(bad ? 1 : 0);
