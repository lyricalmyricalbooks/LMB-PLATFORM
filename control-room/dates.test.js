// The control room's dates (ui/dates.js): no year while it is this year, the year once it isn't, nothing for nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayTime, shortDay } from "./ui/dates.js";

const now = new Date(2026, 11, 30, 9);
test("a day this year leaves the year out, and another year keeps it", () => {
  assert.equal(shortDay(new Date(2026, 11, 4, 12), now), "Dec 4");
  assert.equal(shortDay(new Date(2025, 11, 4, 12), now), "Dec 4, 2025");
  assert.equal(shortDay(new Date(2027, 0, 9, 12), now), "Jan 9, 2027");
});
test("with its time, and nothing for a day that isn't there", () => {
  assert.equal(dayTime(new Date(2026, 11, 4, 15, 5), now).replace(/\s/g, " "), "Dec 4, 3:05 PM");
  for (const none of [null, undefined, "", "soon"]) { assert.equal(shortDay(none, now), ""); assert.equal(dayTime(none, now), ""); }
});
