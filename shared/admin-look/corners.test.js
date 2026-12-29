import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// A redesign changes corner sizes in adminThemes.css. A size typed into a style sheet would stay behind.
const root = fileURLToPath(new URL("../..", import.meta.url));
const sheets = ["apps/shop/src/app/admin", "control-room", "join", "shared/admin-look"].flatMap((folder) =>
  readdirSync(root + folder, { recursive: true }).filter((f) => f.endsWith(".css") && !f.includes("node_modules")).map((f) => `${folder}/${f}`));

test("admin style sheets read corner sizes from the shared scale", () => {
  const typed = sheets.flatMap((sheet) => {
    const css = readFileSync(root + sheet, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/calc\([^;}]*/g, ""); // a calc offset is not a size
    return [...css.matchAll(/border(?:-[a-z]+){0,2}-radius\s*:\s*([^;}]+)/g)]
      .filter(([, value]) => /(?<![\w.-])(8|10|12|14|16|18|20|22)px/.test(value)).map(([rule]) => `${sheet}: ${rule.trim()}`);
  });
  assert.deepEqual(typed, [], "use var(--rp-corner-N) from adminThemes.css");
});
