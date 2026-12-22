// One guide per place: AGENTS.md holds the rules (every AI tool reads it) and CLAUDE.md only loads it. Two full copies
// drifted apart before: one still described a retired design and an old sign-in rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

for (const folder of ["", "apps/shop/", "apps/stockroom/"]) {
  test(`${folder || "root "}CLAUDE.md only loads AGENTS.md`, () => {
    const wrapper = readFileSync(`${folder}CLAUDE.md`, "utf8");
    assert.match(wrapper, /^@AGENTS\.md$/m);
    assert.ok(wrapper.length < 3000, "put rules in AGENTS.md");
  });
  test(`${folder || "root "}AGENTS.md stays short enough to load on every task`, () => {
    const size = readFileSync(`${folder}AGENTS.md`, "utf8").length;
    assert.ok(size < 26_000, `${size} characters: move detail to an area guide or docs/`);
  });
}

// Threads used to append to the same notes files and clashed on every merge, so each new note is its own dated file.
const notes = "apps/shop/docs/agent-notes";
const areas = ["admin", "studio", "site", "functions"];
test("new notes and decisions are dated files, in a known area", () => {
  const folders = readdirSync(notes, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  for (const folder of folders) assert.ok(areas.includes(folder), `${notes}/${folder}: use one of ${areas.join(", ")}`);
  for (const folder of [...folders.map((name) => `${notes}/${name}`), "docs/decisions"]) {
    if (!existsSync(folder)) continue;
    for (const file of readdirSync(folder)) {
      assert.match(file, /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/, `${folder}/${file}: name it YYYY-MM-DD-topic.md`);
    }
  }
});
