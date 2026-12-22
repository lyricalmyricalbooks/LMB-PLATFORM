// Money, this month and every shop's bills (moneyMonth.js), and the words ui/moneyUi.js puts on them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeRegistry } from "../setup/fakes.js";
import { platformSettings } from "../services/settings.js";
import { createMoneyMonth, moneyMonth } from "./moneyMonth.js";
import { keepLine, monthBars, plain } from "./ui/moneyUi.js";

const NOW = new Date("2026-12-22T15:00:00Z");
const settings = platformSettings({});
const fee = settings.prices.both;
const shop = (shopId, billing, more = {}) => ({ shopId, pressName: shopId, status: "live", plan: "both", billing: { plan: "both", ...billing }, ...more });
const admin = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW.getTime() / 1000) };
const money = (cents, code) => `${code} ${plain(cents)}`;

test("what a shop pays less what it costs is what you keep; US dollars and test shops stay apart", () => {
  const month = moneyMonth({ settings, now: NOW, rows: [
    shop("moth", { status: "active", lastRunningCost: { cents: 120 } }),
    shop("wasp", { status: "past_due", lastRunningCost: { cents: 80 } }),
    shop("us", { status: "active", currency: "USD", lastRunningCost: { cents: 50 } }),
    shop("trial", { status: "trialing" }),
    shop("tester", { status: "active" }, { testShop: true }),
    shop("gone", { status: "active" }, { closing: { stage: "deleted" } }),
  ] });
  assert.deepEqual([month.currency, month.shops.map((s) => s.shopId).sort()], ["CAD", ["moth", "us", "wasp"]]);
  assert.deepEqual([month.billed, month.running, month.kept, month.unpaid, month.trials], [2 * fee + 200, 200, 2 * fee, fee + 80, 1]);
  assert.equal(month.others.USD.running, 50);
  assert.equal(month.others.USD.kept, month.others.USD.billed - 50);
  for (const s of month.shops) assert.equal(s.pays - s.costs, s.keeps, s.shopId);
});

test("the line under Money says where things stand, with nothing billed yet too", () => {
  const empty = moneyMonth({ settings, now: NOW, rows: [] });
  assert.equal(keepLine(empty, money), "No shop pays yet.");
  assert.equal(keepLine({ ...empty, trials: 2 }, money), "No shop pays yet. 2 shops are on a free trial.");
  assert.equal(keepLine({ ...empty, billed: 700, kept: 500 }, money), "You keep CAD 5.00 this month, after running costs");
});

test("twelve months of bars, the last one as it stands now", () => {
  const bars = monthBars({ months: [{ month: "2026-11", incomeCents: 900 }, { month: "2026-12", incomeCents: 100 }] }, { billed: 1400 }, NOW);
  assert.equal(bars.length, 12);
  assert.deepEqual([bars[0].month, bars[0].cents], ["2026-01", 0]);
  assert.deepEqual(bars.slice(-2), [{ month: "2026-11", cents: 900 }, { month: "2026-12", cents: 1400 }]);
});

test("every bill finds its shop, by the shop on the bill or by its plan; test shops' bills name no shop", async () => {
  const registry = fakeRegistry();
  await registry.createShop("moth", shop("moth", { status: "active" }));
  await registry.createShop("wasp", shop("wasp", { status: "active", subscriptionId: "sub_wasp" }));
  let asked = null;
  const bill = { id: "in_1", date: "2026-12-02T00:00:00.000Z", currency: "CAD", totalCents: 700, pdfUrl: null, pageUrl: null };
  const desk = createMoneyMonth({ admins: ["admin@example.com"], registry, settings: async () => settings, now: () => NOW, bills: async ({ since }) => {
    asked = since;
    return { more: false, bills: [
      { ...bill, shopId: "moth", subscriptionId: "x", status: "paid" }, { ...bill, id: "in_2", shopId: null, subscriptionId: "sub_wasp", status: "open" },
      { ...bill, id: "in_3", shopId: null, subscriptionId: "sub_old", status: "void" },
    ] };
  } });
  const { bills } = await desk.bills(admin);
  assert.deepEqual(bills.map((b) => [b.name, b.state]), [["moth", "paid"], ["wasp", "unpaid"], ["A shop that has gone", "closed"]]);
  assert.equal(asked.toISOString().slice(0, 10), "2025-12-21", "a year back");
  assert.ok(bills.every((b) => !("subscriptionId" in b)));
  await assert.rejects(desk.month({ uid: "x", email: "someone@example.com", email_verified: true }), { status: 403 });
});

test("Stripe not answering says so, instead of an empty list", async () => {
  const desk = createMoneyMonth({ admins: ["admin@example.com"], registry: fakeRegistry(), settings, now: () => NOW, bills: async () => { throw new Error("timed out"); } });
  await assert.rejects(desk.bills(admin), (e) => e.status === 502 && /Stripe didn’t answer/.test(e.message));
  const none = createMoneyMonth({ admins: ["admin@example.com"], registry: fakeRegistry(), settings, now: () => NOW });
  await assert.rejects(none.bills(admin), { status: 503 });
});
