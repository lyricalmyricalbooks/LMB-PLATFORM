import test from "node:test";
import assert from "node:assert/strict";
import { followSwitches, notOffered } from "./offeredWebsites.js";

const cards = (...ids) => ids.map((website) => ({ dataset: { website }, hidden: false }));
const page = (list) => ({ querySelectorAll: () => list });
const answers = (choice) => async () => ({ ok: true, json: async () => ({ ok: true, choice }) });

test("a website still waiting for a yes, or switched off, leaves the page", async () => {
  const list = cards("one", "waiting", "off");
  await followSwitches(page(list), answers({ known: ["one", "off"], hidden: ["off"] }));
  assert.deepEqual(list.map((c) => c.hidden), [false, true, true]);
});

test("every website stays when the switches can't be read, were never saved, or would empty the page", async () => {
  for (const fetcher of [async () => { throw new Error("offline"); }, async () => ({ ok: false }), answers(null), answers({ known: [] })]) {
    const list = cards("one", "two");
    await followSwitches(page(list), fetcher);
    assert.deepEqual(list.map((c) => c.hidden), [false, false]);
  }
  assert.deepEqual(notOffered(["one"], undefined), []);
});
