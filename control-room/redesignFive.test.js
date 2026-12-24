// The working-out behind Redesign five's pages (README.md), without a page.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mightLeave, orderDrop } from "./ui/leavingUi.js";
import { biggestStop, inLine, setupLine } from "./ui/joiningUi.js";
import { SETTING_WARNINGS } from "./ui/shopRecordUi.js";

test("a shop on several lists shows once, the ones still paying first", () => {
  const list = mightLeave({
    atRisk: [{ shopId: "a", pressName: "Anchor", monthlyCents: 700, reasons: [] }],
    trouble: [{ shopId: "b", pressName: "Birch", status: "incomplete", closesAt: "2027-02-01", daysLeft: 40 }, { shopId: "a", pressName: "Anchor", status: "past_due" }],
    saveList: [{ shopId: "c", pressName: "Cedar", why: "cancelled", endsAt: "2027-01-01", daysLeft: 9 }],
  });
  assert.deepEqual(list.map((s) => s.shopId), ["a", "c", "b"]);
  assert.equal(list[0].pay.status, "past_due");
  assert.equal(list[1].daysLeft, 9);
  assert.deepEqual(mightLeave({}), []);
});

test("a fall in orders reads as two figures", () => {
  assert.deepEqual(orderDrop("no orders in the last 4 weeks (5 the 4 before)"), { weeks: 4, before: 5, recent: 0 });
  assert.deepEqual(orderDrop("orders down from 12 to 3 over 4 weeks"), { weeks: 4, before: 12, recent: 3 });
  assert.equal(orderDrop("no one signed in for 40 days"), null);
});

test("where most new shops stop", () => {
  const stages = [{ id: "signedUp", count: 6 }, { id: "reachedHome", count: 3 }, { id: "firstProduct", count: 3 }, { id: "firstOrder", count: 1 }];
  assert.deepEqual(biggestStop({ stages, stopped: [{ shopId: "x", stage: "signedUp" }, { shopId: "y", stage: "firstProduct" }] }), { stage: "signedUp", n: 3, shops: [{ shopId: "x", stage: "signedUp" }] });
  assert.equal(biggestStop({ stages: [{ id: "signedUp", count: 2 }, { id: "firstOrder", count: 2 }] }), null, "everyone got through");
});

test("the waitlist is longest wait first, with people already invited last", () => {
  assert.deepEqual(inLine([{ id: 1, joinedAt: "2026-03" }, { id: 2, joinedAt: "2026-01", invited: true }, { id: 3, joinedAt: "2026-02" }]).map((p) => p.id), [3, 1, 2]);
  assert.equal(setupLine({}), "Nobody is setting up a shop right now.");
  assert.equal(setupLine({ inSetup: 2, signedUpThisWeek: 1 }), "2 setting up. 1 signed up this week.");
});

test("every setting a shop's record can warn about has plain words", () => {
  const warned = [...readFileSync(new URL("./region.js", import.meta.url), "utf8").matchAll(/warnings\.push\("([^"]+)"/g)].map((m) => m[1]);
  assert.ok(warned.length > 10);
  for (const words of warned) assert.ok(SETTING_WARNINGS.some(([start]) => words.startsWith(start)), words);
});
