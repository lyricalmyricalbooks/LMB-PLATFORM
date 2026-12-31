// The daily running-cost job: where each shop's cost comes from (meters first, else its own project's CAD cost in the
// export, else nothing yet), test shops left out, last month billed only from the 3rd, heads-ups every day.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BILL_FROM_DAY, costsFor, monthEndsFor, runRunningCosts } from "./runningCostJob.js";

const rows = [{ shopId: "moth-press", projectId: "demo-moth" }, { shopId: "late-press", projectId: "demo-late" }, { shopId: "new-press", projectId: "demo-new" }];
const meters = { get: async (shopId, month) => (shopId === "moth-press" && month === "2026-11" ? { egressGb: 10 } : null) };
const reader = (costs) => ({ configured: true, read: async () => costs });

test("meters win, then the shop's own project's CAD cost; a shop with neither is left for a later day", async () => {
  const exported = { projects: [{ projectId: "demo-moth", currency: "CAD", netCents: 999 }, { projectId: "demo-late", currency: "CAD", netCents: 140 }] };
  const costs = await costsFor({ rows, month: "2026-11", meters, reader: reader(exported) });
  assert.deepEqual(costs, { "moth-press": 215, "late-press": 140 });
  assert.deepEqual(await costsFor({ rows, month: "2026-11" }), {}, "nothing connected: nothing known, never zero");
  const usd = await costsFor({ rows, month: "2026-11", reader: reader({ projects: [{ projectId: "demo-late", currency: "USD", netCents: 100 }] }) });
  assert.deepEqual(usd, {}, "a cost in another currency isn't billed as dollars of ours");
});

function fakeBilling() {
  const calls = [];
  return {
    calls,
    billRunningCosts: async (args) => { calls.push(["bill", args]); return { month: args.month, billed: Object.keys(args.costs), missing: [] }; },
    runningCostAlerts: async (args) => { calls.push(["alerts", args]); return []; },
  };
}
const registry = { listShops: async () => [...rows, { shopId: "test-shop", projectId: "demo-test", testShop: true }] };

test("before the 3rd only the heads-ups run; from the 3rd last month is billed too; test shops are left out", async () => {
  const early = fakeBilling();
  const first = await runRunningCosts({ billing: early, registry, meters, now: () => new Date("2026-12-02T03:00:00Z") });
  assert.deepEqual(early.calls.map(([kind, args]) => [kind, args.month]), [["alerts", "2026-12"]]);
  assert.match(first.summary, new RegExp(`bills from day ${BILL_FROM_DAY}; heads-ups sent 0`));

  const later = fakeBilling();
  const run = await runRunningCosts({ billing: later, registry, meters, now: () => new Date("2026-12-03T03:00:00Z") });
  assert.deepEqual(later.calls.map(([kind, args]) => [kind, args.month]), [["bill", "2026-11"], ["alerts", "2026-12"]]);
  assert.deepEqual(later.calls[0][1].costs, {}, "meters not reconciled yet: wait");
  assert.equal(run.summary, "2026-11: billed 0, waiting for costs 0; heads-ups sent 0");
});

test("a bill waits for the shared system's reconciled total; heads-ups use the meters as they stand", async () => {
  const records = { "moth-press": { egressGb: 10 }, "late-press": { egressGb: 10, reconciled: true, costCents: 250 } };
  const m = { get: async (shopId) => records[shopId] ?? null };
  assert.deepEqual(await costsFor({ rows, month: "2026-11", meters: m, final: true }), { "late-press": 250 });
  assert.deepEqual(await costsFor({ rows, month: "2026-11", meters: m }), { "moth-press": 215, "late-press": 215 });
});

test("heads-ups get each metered shop's month end at the tracker's pace", async () => {
  const records = { "moth-press": { emails: 100, storageGb: 10 } };
  const m = { get: async (shopId) => records[shopId] ?? null };
  const now = Date.UTC(2026, 10, 16);
  // 100 emails so far doubled by month end, the 10 GB of photos priced once.
  const ends = await monthEndsFor({ rows, month: "2026-11", meters: m, now });
  assert.deepEqual(Object.keys(ends), ["moth-press"]);
  assert.ok(ends["moth-press"] < 2 * (await costsFor({ rows, month: "2026-11", meters: m }))["moth-press"], "storage isn't doubled");
  assert.deepEqual(await monthEndsFor({ rows, month: "2026-11", now }), {});
  const billing = fakeBilling();
  await runRunningCosts({ billing, registry: { listShops: async () => rows }, meters: m, now: () => new Date(now) });
  assert.deepEqual(billing.calls.at(-1)[1].monthEnd, ends);
});

test("each metered shop's files kept go to the files note every day (Digital D3b)", async () => {
  const notes = [];
  const billing = { ...fakeBilling(), storageNotes: async (args) => { notes.push(args); return ["moth-press"]; } };
  const m = { get: async (shopId, month) => (shopId === "moth-press" && month === "2026-12" ? { storageGb: 160.24 } : shopId === "late-press" ? { egressGb: 1 } : null) };
  const run = await runRunningCosts({ billing, registry, meters: m, now: () => new Date("2026-12-02T03:00:00Z") });
  assert.deepEqual(notes, [{ month: "2026-12", storage: { "moth-press": { gb: 160.24, cents: 528 } } }]);
  assert.match(run.summary, /files notes 1$/);
});

test("one part's trouble doesn't stop the others, and the run still says what went wrong", async () => {
  const billing = { ...fakeBilling(), storageNotes: async () => { billing.calls.push(["notes"]); return []; } };
  billing.billRunningCosts = async () => { throw new Error("moth-press: the card was refused."); };
  await assert.rejects(runRunningCosts({ billing, registry, meters, now: () => new Date("2026-12-03T03:00:00Z") }), /moth-press: the card was refused/);
  assert.deepEqual(billing.calls.map(([kind]) => kind), ["alerts", "notes"]);
});
