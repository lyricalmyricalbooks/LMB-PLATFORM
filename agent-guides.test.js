// One guide per place: CLAUDE.md holds the rules, with no AGENTS.md beside it (owner, 25 December 2026). Two full copies
// drifted apart before: one still described a retired design and an old sign-in rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

for (const folder of ["", "apps/shop/", "apps/stockroom/"]) {
  test(`${folder || "root "}CLAUDE.md is the only guide and stays short enough to load on every task`, () => {
    assert.ok(!existsSync(`${folder}AGENTS.md`), "put rules in CLAUDE.md");
    const size = readFileSync(`${folder}CLAUDE.md`, "utf8").length;
    assert.ok(size < 16_000, `${size} characters: move detail to an area guide or docs/`);
  });
}

test("Codex and Antigravity get the guide, and every AI tool opens a pull request after each change (owner, 1 January 2027)", () => {
  assert.ok(readFileSync(".codex/config.toml", "utf8").includes('project_doc_fallback_filenames = ["CLAUDE.md"]'));
  assert.doesNotMatch(readFileSync("apps/stockroom/.codex/config.toml", "utf8"), /^approval_policy = "never"/m, 'with "never", Codex cannot commit');
  assert.ok(readFileSync("GEMINI.md", "utf8").includes("@[CLAUDE.md](CLAUDE.md)"));
  assert.ok(readFileSync("CLAUDE.md", "utf8").includes("Every finished change gets a pull request, without being asked"));
});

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
