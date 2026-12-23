// Writes functions/makerRules.js: the maker page's figures (src/app/admin/stockroom/makerView.ts) with the stockroom's
// settle-up rules they use, as one CommonJS file, because the Functions deploy uploads only functions/. `--check` fails
// when the committed copy is out of date (scripts/makerRules.test.ts runs the same check).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "functions/makerRules.js");
const HEADER = "// GENERATED from src/app/admin/stockroom/makerView.ts by scripts/build-maker-rules.mjs. Do not edit: change the source and run the script.\n";

export async function buildMakerRules() {
  // Vite's own bundler, so there is no second one to keep up to date.
  const { rolldown } = createRequire(createRequire(import.meta.url).resolve("vite"))("rolldown");
  const bundle = await rolldown({
    input: join(root, "src/app/admin/stockroom/makerView.ts"), platform: "node", logLevel: "silent",
    resolve: { alias: { "@stockroom": resolve(root, "../stockroom/src/lib") } },
  });
  const { output } = await bundle.generate({ format: "cjs", minify: false, comments: false });
  await bundle.close();
  // Region markers carry folder names; the copy must read the same on every computer.
  return HEADER + output[0].code.replace(/^\s*\/\/#(?:end)?region.*\n/gm, "").replace(/\r\n/g, "\n");
}

export async function makerRulesCurrent() {
  return readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") === (await buildMakerRules());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    if (!(await makerRulesCurrent())) { console.error("functions/makerRules.js is out of date. Run: node scripts/build-maker-rules.mjs"); process.exit(1); }
  } else {
    writeFileSync(OUT, await buildMakerRules());
    console.log("Wrote functions/makerRules.js.");
  }
}
