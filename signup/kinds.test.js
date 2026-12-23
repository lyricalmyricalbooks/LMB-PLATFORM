import { test } from "node:test";
import assert from "node:assert/strict";
import { BOOK_SELLS, PRODUCT_GROUPS, SERVICE_SELLS } from "./form.js";
import { KINDS, SECOND, answersFor, kindList, kindsOf, offerOf, validKinds } from "./kinds.js";
import { offerAnswer } from "../setup/later-steps.js";
import { SETUP_FIELDS } from "./pressRecord.js";

const known = (o) => o.map((x) => x.id);

test("every tile sets up something the shop knows, and the list ends in Something else", () => {
  for (const k of [...KINDS, ...Object.values(SECOND)]) {
    for (const g of k.groups ?? []) assert.ok(known(PRODUCT_GROUPS.options).includes(g), k.id);
    if (k.service) assert.ok(known(SERVICE_SELLS).includes(k.service), k.id);
  }
  assert.equal(KINDS.at(-1).label, "Something else");
});

test("only books turn the book tools on", () => {
  assert.ok(BOOK_SELLS.includes(answersFor(["clothing", "books"]).sells));
  for (const pick of [["clothing"], ["home"], ["food"], ["furniture"], ["prints"], ["other"], []]) assert.ok(!BOOK_SELLS.includes(answersFor(pick).sells), String(pick));
});

test("things, times, or both", () => {
  assert.equal(answersFor(["beauty"]).sellsProducts, false);
  assert.equal(answersFor(["beauty", "food"]).sellsProducts, true);
  assert.equal(answersFor(["beauty", "food"]).leadSide, "");
  assert.equal(answersFor(["beauty", "food", "clothing"]).leadSide, "products");
  // Services shops switched off in the control room: only the things are kept.
  assert.deepEqual(answersFor(["beauty", "food"], "", { withServices: false }).kinds, "food");
});

test("skipping is an answer, and the owner's own words come along only with Something else", () => {
  assert.equal(answersFor([]).kinds, "skip");
  assert.equal(answersFor(["other"], "  Hot   sauce ").otherSells, "Hot sauce");
  assert.equal(answersFor(["food"], "Hot sauce").otherSells, "");
});

test("what the page saves is what the server takes, and it reads back the same", () => {
  for (const pick of [["clothing", "food"], ["prints", "booked"], ["books"], []]) {
    const a = answersFor(pick, "Kites");
    assert.ok(validKinds(a.kinds));
    for (const key of ["kinds", "otherSells", "leadSide"]) assert.ok(SETUP_FIELDS.includes?.(key) ?? key in SETUP_FIELDS, key);
    assert.deepEqual(kindsOf(a), kindList(a.kinds));
  }
  assert.ok(!validKinds("food,clothing") && !validKinds("rockets"));
  assert.deepEqual(kindsOf({ sells: "zines" }), ["books"]);
  assert.deepEqual(kindsOf({}), []);
  assert.deepEqual(offerOf({ kinds: "rockets", otherSells: " Kites ", leadSide: "x" }), { otherSells: "Kites" });
});

test("the new shop opens with the question already answered, so it is never asked twice", () => {
  const shop = (picks, words) => { const a = answersFor(picks, words); return { ...a, publishes: a.sells }; };
  assert.deepEqual(offerAnswer(shop(["food", "other"], "Kites"), "now"), { offer: { at: "now" }, otherSells: "Kites" });
  assert.deepEqual(offerAnswer(shop(["booked"], "Dog walks"), "now"), { offer: { at: "now" }, otherService: "Dog walks" });
  assert.deepEqual(offerAnswer(shop(["beauty", "food", "clothing"]), "now"), { offer: { at: "now" }, leadSide: "products" });
  assert.deepEqual(offerAnswer(shop([]), "now"), { offer: { at: "now" } });
  // A shop from the older questions is still asked.
  assert.deepEqual(offerAnswer({ sells: "other" }, "now"), {});
});
