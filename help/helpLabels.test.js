// Every button, page and switch an answer names is really in the admin (Julian, 24 December 2026: help must match the
// pages as they are now). It reads the admin's own words, so renaming a button fails here until its answer says the new name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ARTICLES } from "./articles.js";

const ADMIN = fileURLToPath(new URL("../apps/shop/src/", import.meta.url));
const source = readdirSync(ADMIN, { recursive: true })
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|pageHelpContent|[/\\]guides[/\\]|walkthrough|adminFixture|[/\\]updates[/\\]/.test(f))
  .map((f) => readFileSync(ADMIN + f, "utf8").replace(/\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/.*$/gm, "")).join("\n").replace(/&amp;/g, "&").replace(/&apos;|’|\\"/g, "'").toLowerCase();
/** Shown in the source as whole words: `Add book`, "Add product" or >Add product<. */
const shown = (label) => {
  const l = label.toLowerCase();
  const at = [l, l.replace(/\bbooks\b/g, "products"), l.replace(/\bbook\b/g, "product")];
  return at.some((x) => new RegExp(`(?:["'\`>}+•]|\\} |> |^\\s*|, )${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "m").test(source));
};
const VERB = /\b(?:[Pp]ress|[Tt]urn on|[Cc]hoose|[Tt]ick|[Oo]pen|[Ff]ind|[Uu]nder|[Pp]ick|[Uu]se|then|has|set|and) ((?:I'll |I |[A-Z])[^.?!:;]*)/g;
const NOT_LABELS = /^(Contact|M|You|Undo|Canada|Quebec|Europe|English|Google|Instagram|Facebook|Colophon|British|Sales Tax|One|The|Each|It|In|S$|QR|FAQ)\b/;

/** The names a line gives: after "Press", "Open" and the like, a run of words that starts with a capital. */
export function labelsIn(line) {
  const out = [];
  for (const m of line.matchAll(VERB)) {
    const run = m[1].replace(/ › .*/, "").trim();
    if (NOT_LABELS.test(run)) continue;
    const cuts = [run];
    for (const c of run.matchAll(/,| (?:and|to|at|beside|under|in|for|on|gives|before|after|when|if|once|with|so|is|or|it|uses|lets|takes|fills|first|again|then|the|each|do|from|says|here)\b/g)) cuts.unshift(run.slice(0, c.index));
    out.push([...new Set(cuts)]);
  }
  return out;
}

test("every button and page an answer names is in the admin", () => {
  const missing = [];
  let checked = 0;
  for (const a of ARTICLES) for (const line of [...a.answer, ...(a.steps || []), ...(a.goods?.steps || [])]) for (const cuts of labelsIn(line)) {
    checked += 1;
    if (!cuts.some(shown)) missing.push(`${a.id}: "${cuts.at(-1)}"`);
  }
  assert.deepEqual(missing, []);
  assert.ok(checked > 120, `checked ${checked}`);
});

test("steps are short, and every answer is", () => {
  for (const a of ARTICLES) {
    assert.ok((a.steps || []).length <= 8, `${a.id}: more than eight steps`);
    const words = [...a.answer, ...(a.steps || [])].join(" ").split(/\s+/).length;
    assert.ok(words <= 170, `${a.id}: ${words} words`);
  }
});
