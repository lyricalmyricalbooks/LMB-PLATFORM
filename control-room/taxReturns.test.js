import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { rateFilesStatus, savedReturnsOf, unfiledReturns } from "./taxReturns.js";

const require = createRequire(import.meta.url);
const shop = require("../apps/shop/functions/shared/returnPeriods.js");
const NOW = Date.parse("2026-12-06T15:00:00Z");

const SETUPS = [
  { country: "CA", registered: true, frequency: "quarterly", periodStart: "2026-01-01" },
  { country: "CA", registered: true, frequency: "monthly", provinces: ["BC", "QC"], doneAt: "2026-06-15T12:00:00Z" },
  { country: "CA", registered: true, frequency: "yearly", periodStart: "2024-04-01" },
  { country: "US", registered: true, permits: [{ code: "TX", frequency: "monthly" }, { code: "WA" }, { code: "CA", frequency: "yearly" }], periodStart: "2025-03-01" },
  { country: "CA", registered: false },
];

test("lists the same late returns as the shop's Tax centre", () => {
  const saved = { "ca-cra:2026-07-01~2026-09-30": { filedAt: "2026-10-20T12:00:00Z" }, "us-TX:2026-10-01~2026-10-31": { filedAt: "x" } };
  for (const setup of SETUPS) {
    const mine = unfiledReturns(setup, saved, NOW).map((r) => [r.key, r.due, r.label]);
    const theirs = shop.unfiledReturns(setup, saved, NOW).map((r) => [r.key, r.due, r.label]);
    assert.deepEqual(mine, theirs, JSON.stringify(setup));
  }
});

test("a quarterly Canadian shop that filed Jul to Sep has Jan to Mar and Apr to Jun open", () => {
  const rows = unfiledReturns(SETUPS[0], { "ca-cra:2026-07-01~2026-09-30": { filedAt: "x" } }, NOW);
  assert.deepEqual(rows.map((r) => r.label), ["Jan to Mar 2026", "Apr to Jun 2026"]);
  assert.equal(rows[0].office, "Canada Revenue Agency");
});

test("saved returns are read from the stockroom's Tax centre, and nothing breaks without one", async () => {
  const stockroomData = { get: async () => ({ data: JSON.stringify({ salesTaxReturns: { a: { filedAt: "x" } } }) }) };
  assert.deepEqual(await savedReturnsOf(stockroomData, "s"), { a: { filedAt: "x" } });
  assert.deepEqual(await savedReturnsOf({ get: async () => { throw new Error("no database"); } }, "s"), {});
  assert.deepEqual(await savedReturnsOf(undefined, "s"), {});
});

test("the rate files' build date, stale after 40 days, read once an hour", async () => {
  let calls = 0;
  const fetch = async () => { calls += 1; return { ok: true, json: async () => ({ built: "2026-10-03T09:17:00Z", states: { WA: {}, GA: {} } }) }; };
  const status = rateFilesStatus({ fetch, now: () => new Date(NOW) });
  assert.deepEqual(await status(), { built: "2026-10-03T09:17:00Z", states: 2, stale: true });
  await status();
  assert.equal(calls, 1);
  const down = rateFilesStatus({ fetch: async () => ({ ok: false }), now: () => new Date(NOW) });
  assert.equal(await down(), null);
});
