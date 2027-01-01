import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { WEBSITES, homeView } from "./home.js";

const read = (file) => readFileSync(new URL(`../apps/shop/src/app/admin/${file}`, import.meta.url), "utf8");

test("the cards say what the shop's own Home says", () => {
  const cards = read("overview/setupCards.ts");
  for (const answers of [{}, { things: false, booked: true }, { booked: true }]) {
    // The admin's own source says "book", said as "product" in a shop without books (its w()).
    for (const card of homeView(answers).cards) for (const said of [card.title.replace("product", "book"), card.note]) assert.ok(cards.includes(said), said);
  }
});

test("what they sell decides the cards and the menu", () => {
  assert.deepEqual(homeView({}).cards.map((c) => c.id), ["product", "pay", "delivery", "address"]);
  assert.deepEqual(homeView({ things: false, booked: true }).cards.map((c) => c.id), ["service", "pay", "hours", "address"]);
  assert.equal(homeView({ booked: true }).cards[0].id, "service");
  assert.equal(homeView({ booked: true, productsFirst: true }).cards[0].id, "product");
  assert.ok(homeView({ things: false, booked: true }).menu.some(([, label]) => label === "Calendar"));
  assert.ok(!homeView({}).menu.some(([, label]) => label === "Calendar"));
  assert.equal(homeView({ name: "Oak & Pine" }).title, "Let's get Oak & Pine open");
});

test("every website it shows has a phone picture", () => {
  for (const id of Object.values(WEBSITES).flat()) assert.ok(existsSync(new URL(`../apps/shop/public/starters/phones/${id}.webp`, import.meta.url)), id);
});
