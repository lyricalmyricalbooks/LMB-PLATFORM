// One guide per place: AGENTS.md holds the rules (every AI tool reads it) and CLAUDE.md only loads it. Two full copies
// drifted apart before: one still described a retired design and an old sign-in rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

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
