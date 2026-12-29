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
      .filter(([, value]) => /(?<![\w.-])(8|10|12|14|16|18|20|22|24|26|28)px/.test(value)).map(([rule]) => `${sheet}: ${rule.trim()}`);
  });
  assert.deepEqual(typed, [], "use var(--rp-corner-s, -m or -l) from adminThemes.css");
});

test("every corner name a style sheet reads is one that exists", () => {
  const known = [...readFileSync(root + "shared/admin-look/adminThemes.css", "utf8").matchAll(/(--rp-corner-[a-z0-9]+)\s*:/g)].map((m) => m[1]);
  const unknown = sheets.flatMap((sheet) => [...readFileSync(root + sheet, "utf8").matchAll(/var\((--rp-corner-[a-z0-9]+)/g)].filter((m) => !known.includes(m[1])).map((m) => `${sheet}: ${m[1]}`));
  assert.deepEqual(unknown, []);
});
