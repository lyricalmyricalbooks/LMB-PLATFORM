// The day, one card at a time: which cards there are, what is ticked, and what the button says.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDeck, endLine, goWords, namesOf, optionsOf, restsAfterNote } from "./day.js";

const step = (id, more = {}) => ({ do: id, title: id, words: "", ...more });
const shop = (more = {}) => ({ key: "shop:moth", shopId: "moth", name: "Moth Press", parts: [], tickets: [], action: {}, ...more });

test("a shop's problem is one card, and each question that isn't about it gets its own", () => {
  const parts = [{ title: "Website down", note: { subject: "s" }, steps: [step("address-free", { main: true })] }];
  const tickets = [{ id: "a" }, { id: "b" }];
  assert.deepEqual(buildDeck({ items: [shop({ parts, tickets, about: true })] }).map((c) => c.key), ["shop:moth", "question:b"]);
  assert.deepEqual(buildDeck({ items: [shop({ parts, tickets, about: false })] }).map((c) => c.key), ["shop:moth", "question:a", "question:b"]);
});

test("something with only its own page opens there, and websites come last", () => {
  const items = [
    { key: "recovery", parts: [], action: { href: "recovery" } },
    shop({ parts: [{ title: "Hidden from Google", steps: [step("go", { args: { page: "search" } })] }] }),
    { key: "ticket:q1", parts: [], action: {} },
  ];
  const deck = buildDeck({ items, starters: [{ id: "ritual" }] });
  assert.deepEqual(deck.map((c) => c.kind), ["open", "open", "question", "websites"]);
  assert.equal(deck[0].href, "recovery");
  assert.equal(deck[1].step.do, "go");
  assert.equal(deck[2].ticketId, "q1");
  assert.deepEqual(buildDeck({}), []);
});

test("the obvious step is ticked; a check is ticked only when there is nothing better; a hard step still asks", () => {
  const both = optionsOf(shop({ parts: [{ title: "Down", steps: [step("address-free", { main: true, ask: "Sure?" }), step("address-check", { args: { domain: "x.example" } })] }, { title: "Couldn’t pay", steps: [step("remind", { main: true, ask: "Send it?" }), step("address-check", { args: { domain: "x.example" } })] }] }));
  assert.deepEqual(both.map((o) => [o.step.do, o.on, o.asks, o.about]), [["address-free", true, "", ""], ["address-check", false, "", ""], ["remind", true, "Send it?", "Couldn’t pay"]]);
  assert.equal(optionsOf(shop({ parts: [{ title: "Behind", steps: [step("check-shop")] }] }))[0].on, true);
  assert.equal(optionsOf(shop({ parts: [{ title: "Behind", note: {}, steps: [step("check-shop")] }] }))[0].on, false);
});

test("the button says what it will do", () => {
  assert.equal(goWords({ steps: 1, note: true }), "Do both, then next");
  assert.equal(goWords({ steps: 2, note: true, last: true }), "Do all 3, then finish");
  assert.equal(goWords({ note: true }), "Send it, then next");
  assert.equal(goWords({ steps: 1 }), "Do it, then next");
  assert.equal(goWords({}), "Next");
});

test("the end line, and names in a row", () => {
  assert.equal(endLine({ done: 7, later: 2, minutes: 11 }), "Seven done, two for later. It took 11 minutes.");
  assert.equal(endLine({ done: 0, later: 1, minutes: 0 }), "One for later. It took a minute.");
  assert.equal(endLine({ done: 0, later: 0, minutes: 3 }), "Nothing needs you right now.");
  assert.equal(namesOf(["A", "B", "A"]), "A and B");
  assert.equal(namesOf(["A", "B", "C", "D"]), "A, B and 2 more");
});

test("only a note about a shop that still opens rests for a week", () => {
  const parts = [{ title: "Behind", steps: [] }];
  assert.equal(restsAfterNote(shop({ parts }), 0), true);
  assert.equal(restsAfterNote(shop({ parts, off: true }), 0), false);
  assert.equal(restsAfterNote(shop({ parts }), 1), false);
});
