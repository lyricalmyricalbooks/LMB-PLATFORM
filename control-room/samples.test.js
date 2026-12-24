// "See it with sample shops" (samples/samples.js): made-up shops only, nothing reaches the platform but a page about
// Colophon itself, dates follow today, and the kept answers still have the shape the platform gives.
import test from "node:test";
import assert from "node:assert/strict";
import { moveDates, REFUSED, sampleKey, sampleRoom } from "./samples/samples.js";
import SHOPS from "./samples/shops.js";
import { adminClaims } from "../walkthrough/world.js";
import { startWalkthrough } from "../walkthrough/server.js";

const text = JSON.stringify(SHOPS);
const room = (now = new Date(SHOPS.madeAt)) => {
  const asked = [];
  const call = sampleRoom({ load: async () => text, real: async (...a) => { asked.push(a); return { real: true }; }, now: () => now });
  return { call, asked };
};

test("a page reads its samples; saving, sending and anything unknown is refused before it reaches the platform", async () => {
  const { call, asked } = room();
  const today = await call("GET", "/control/today");
  assert.ok(today.faces.length >= 8);
  today.faces.length = 0;
  assert.ok((await call("GET", "/control/today")).faces.length >= 8, "a page's own changes don't stay");
  for (const path of ["/control/update-shop", "/control/messages", "/control/settings", "/control/invite"]) await assert.rejects(call("POST", path, { any: "thing" }), { message: REFUSED });
  await assert.rejects(call("GET", "/control/no-such-page"), /sample shops don't have this/);
  assert.deepEqual(asked, []);
  assert.deepEqual(await call("GET", "/control/starters"), { real: true });
  await assert.rejects(call("POST", "/control/starters", { id: "x" }), { message: REFUSED });
  assert.equal(asked.length, 1);
});

test("dates follow today: days by days, months by months", () => {
  assert.equal(moveDates('"2026-12-24T14:00:00.000Z" "2026-12-24" "2026-12" since 2026-12-21)', 10, 1), '"2027-01-03T14:00:00.000Z" "2027-01-03" "2027-01" since 2026-12-31)');
  assert.equal(moveDates("COL-2026-0011 1.2.146 +1 2026-1299", 10, 1), "COL-2026-0011 1.2.146 +1 2026-1299");
});

test("forty days on, this week's orders are still this week's", async () => {
  const later = new Date(Date.parse(SHOPS.madeAt) + 40 * 86_400_000);
  const { call } = room(later);
  const income = await call("GET", "/control/income");
  assert.equal(income.months.at(-1).month, later.toISOString().slice(0, 7));
});

test("no real person or shop is in the samples", () => {
  assert.doesNotMatch(text, /gmail\.com|kestrel|lantern-zines/i);
  for (const [address] of text.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) assert.match(address, /\.example$|@example\.com$|\.example\.$/, address);
});

test("the samples still match what the platform answers (npm run samples when this fails)", async () => {
  const walk = await startWalkthrough({ port: 0 });
  try {
    const claims = adminClaims({ ms: () => Date.now() });
    for (const [key, kept] of Object.entries(SHOPS.answers)) {
      if (!key.startsWith("GET ")) continue;
      const { body } = await walk.world.ask(claims, "GET", `/api${key.slice(4)}`);
      const missing = Object.keys(body).filter((k) => !Object.hasOwn(kept, k));
      assert.deepEqual(missing, [], `${key} now also answers ${missing.join(", ")}`);
    }
  } finally {
    await walk.close();
  }
  assert.equal(sampleKey("POST", "/control/activity", { since: "2026-12-01" }), "POST /control/activity");
});
