// The shop record's proof (legal protection plan part 4): the terms line, each change in plain words, both sections.
import { test } from "node:test";
import assert from "node:assert/strict";
import { changeWords, renderProof, termsFact } from "./ui/agreementUi.js";

const el = (tag, props = {}, ...children) => ({ tag, ...props, children });
const history = (lines) => ({ tag: "ul", lines });
const when = (at) => `@${at}`;

test("the terms line says where the shop stands on the words in force now", () => {
  assert.equal(termsFact(null), "");
  assert.equal(termsFact({ current: "2026-12-08", agreed: false, earlier: null }), "not agreed to 2026-12-08 yet");
  assert.equal(termsFact({ current: "2026-12-08", agreed: false, earlier: "2026-11-24" }), "agreed to older words (2026-11-24), not to 2026-12-08 yet");
  assert.equal(termsFact({ current: "2026-12-08", agreed: true, promised: true }), "agreed to 2026-12-08 · opening promise given");
});

test("each change reads in plain words", () => {
  assert.equal(changeWords({ kind: "policy", key: "returns", before: "30 days.", after: "14 days." }), "Returns policy changed: “30 days.” → “14 days.”");
  assert.equal(changeWords({ kind: "tax", before: { collect: true, rates: [1, 2] }, after: { collect: false, rates: [] } }), "Sales tax changed: 2 rates → collection off");
  assert.equal(changeWords({ kind: "price", key: "price", before: 20, after: 25, about: { title: "Salt Hours" } }), "Price of Salt Hours: 20 → 25");
  assert.equal(changeWords({ kind: "price", key: "variant:a", label: "Signed", before: 30, after: null, about: { title: "Salt Hours" } }), "Price of Signed of Salt Hours: 30 → none");
});

test("the record shows every agreement and change, and says so when there are none", () => {
  const parts = renderProof({ el, history, when,
    agreement: { entries: [{ version: "2026-12-08", at: "t1", by: "owner@example.com", from: "203.0.113.9", how: "admin" }], promise: { at: "t1", by: "owner@example.com" } },
    changes: [{ kind: "policy", key: "terms", before: "", after: "New", at: "t2" }] });
  assert.deepEqual(parts[1].lines, ["@t1 · 2026-12-08 in the shop's admin by owner@example.com from 203.0.113.9"]);
  assert.match(parts[2].textContent, /Opening promise/);
  assert.deepEqual(parts[4].lines, ["@t2 · Terms of sale changed: “(empty)” → “New”"]);
  const empty = renderProof({ el, history, when, agreement: { entries: [] }, changes: null });
  assert.equal(empty[1].textContent, "No agreement on record yet.");
  assert.equal(empty[3].textContent, "Shown once the shop is live.");
});

test("products from the weekly look come first, each with an It's fine button; none, no section", () => {
  const cleared = [];
  const parts = renderProof({ el, history, when, agreement: null, changes: [],
    bannedScan: { flags: [{ key: "p1:replica", title: "Bag", found: [{ group: "Fakes", words: ["replica"] }] }] },
    onClear: (key) => cleared.push(key) });
  assert.equal(parts[0].textContent, "Products to look at (1)");
  const row = parts[2];
  assert.deepEqual(row.children[0].children.map((part) => part.textContent), ["Bag", "Fakes: replica"]);
  row.children[1].onclick({ currentTarget: null });
  assert.deepEqual(cleared, ["p1:replica"]);
  assert.equal(renderProof({ el, history, when, agreement: null, changes: [], bannedScan: { flags: [] } })[0].textContent, "Terms agreements");
});
