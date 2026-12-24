// The trust page (plan 14.2): every promise is kept somewhere in the repository, every company is named with what it
// handles, and the words stay plain.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { COMPANIES, PROMISES, RUNNING } from "./trust.js";
import { pageLanguage, renderTrust } from "./page.js";
import { COMPANIES_FR, PROMISES_FR, RUNNING_FR } from "./trustFr.js";

const root = new URL("..", import.meta.url);

test("every promise names a place in the repository that keeps it, and the words are still there", () => {
  assert.ok(PROMISES.length >= 6);
  for (const { id, proof } of [...PROMISES, ...RUNNING]) {
    const file = new URL(proof.file, root);
    assert.ok(existsSync(file), `${id}: ${proof.file} is gone`);
    assert.ok(readFileSync(file, "utf8").includes(proof.pattern), `${id}: "${proof.pattern}" is no longer in ${proof.file}`);
  }
  assert.equal(new Set([...PROMISES, ...RUNNING].map((p) => p.id)).size, PROMISES.length + RUNNING.length);
});

test("the page shows every promise, every company and a way to ask", () => {
  const page = renderTrust();
  for (const p of [...PROMISES, ...RUNNING]) assert.ok(page.includes(`id="${p.id}"`), p.id);
  assert.match(page, /How we keep shops running/);
  assert.match(page, /not a promise of money back|status page/);
  for (const c of COMPANIES) assert.ok(page.replace(/<[^>]+>/g, "").includes(c.name.replace(/&/g, "&amp;")), c.name);
  assert.match(page, /mailto:/);
  assert.doesNotMatch(page, /DRAFT|lawyer/);
});

test("every company says what it handles", () => {
  for (const c of COMPANIES) assert.ok(c.handles.length > 20, c.name);
});

test("plain words, short sentences, no rival's name", () => {
  const text = [...[...PROMISES, ...RUNNING].flatMap((p) => [p.title, p.words]), ...COMPANIES.map((c) => c.handles)].join(". ");
  assert.doesNotMatch(text, /(firestore|firebase|api|json|webhook|server|database)/i);
  assert.doesNotMatch(text + readFileSync(new URL("./index.html", import.meta.url), "utf8"), /\b(big ?cartel|shopify|squarespace|etsy|wix|woocommerce)\b/i);
  for (const sentence of text.split(/(?<=[.?!;])\s+/)) assert.ok(sentence.split(/\s+/).length <= 36, `"${sentence}" is too long`);
});

test("the French page says every promise and company the English one does", () => {
  assert.deepEqual(Object.keys(PROMISES_FR), PROMISES.map((p) => p.id));
  assert.deepEqual(Object.keys(RUNNING_FR), RUNNING.map((p) => p.id));
  assert.deepEqual(Object.keys(COMPANIES_FR), COMPANIES.map((c) => c.name));
  assert.equal(pageLanguage("?lang=fr"), "fr");
  assert.match(renderTrust("fr"), /Votre boutique est conservée surtout au Canada/);
  assert.doesNotMatch(renderTrust("fr"), /undefined/);
});
