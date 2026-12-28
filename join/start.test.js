import test from "node:test";
import assert from "node:assert/strict";
import { shopFront } from "./front.js";
import { frontAt, makingLines, siteOf } from "./start.js";
import { makingView } from "../signup/making.js";

test("the shopfront goes up with the answers: walls, window, then the name on its sign", () => {
  assert.deepEqual(["in", "code", "ask", "bring", "found"].map((at) => frontAt(at, "").stage), [0, 0, 1, 1, 1]);
  assert.deepEqual([frontAt("name", "").stage, frontAt("name", "Fern").stage, frontAt("making", "").stage], [2, 3, 3]);
  assert.ok(!shopFront({ stage: 2, name: "Fern" }).includes("Fern"));
  assert.ok(shopFront({ stage: 3, name: "Fern" }).includes(">Fern</text>"));
});

test("a name with marks in it is drawn as words, never as page code", () => {
  const drawn = shopFront({ stage: 3, name: `<img src=x onerror=alert(1)>"&` });
  assert.ok(!drawn.includes("<img"));
});

test("a website is shown only when the control room offers one", () => {
  const offered = [{ id: "starter-salon", name: "Salon", styles: [{ id: "linen" }] }, { id: "starter-homeware", name: "Homeware", styles: [{ id: "clay" }] }];
  assert.deepEqual(siteOf(["home"], offered), { id: "starter-homeware", name: "Homeware", style: "clay" });
  assert.equal(siteOf(["beauty"], offered).id, "starter-salon");
  assert.equal(siteOf(["home"], []), null);
});

test("each line while the shop is made follows a real step, in words for what they sell", () => {
  const view = makingView({ status: "opening", making: { status: "making", done: 10, total: 20 } });
  const things = makingLines(view, { address: "fern.colophon.example" });
  assert.deepEqual(things.map((l) => l.state), ["done", "working", "waiting"]);
  assert.equal(things[0].note, "fern.colophon.example");
  assert.equal(things[2].title, "Delivery, policies and sales tax");
  assert.deepEqual(makingLines(view, { booked: true }).slice(1).map((l) => l.title), ["A website that suits bookings", "Policies and sales tax"]);
});
