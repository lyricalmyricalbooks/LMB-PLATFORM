import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const { pointsDesk } = createRequire(import.meta.url)("./pointsDesk");

const reward = (usageCount) => ({ loyaltyReward: true, usageCount });
const order = (id, total, extra = {}) => ({ appliedDiscount: { id }, total, paymentStatus: "paid", ...extra });
async function ask(body, seed = {}, requireAdmin = async () => ({ email: "owner@example.com" })) {
  const out = {};
  const res = { status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; return res; } };
  await pointsDesk({ db: makeDb(seed), requireAdmin, publicErrorMessage: () => "Something went wrong." }).handlePointsPage({ body }, res);
  return out;
}

test("the page counts who has points, who is close, and what rewards brought in", async () => {
  const { body } = await ask({ op: "look" }, {
    "bookingSettings/main": { loyalty: { on: true, rewardPoints: 100 } },
    "loyalty/a": { email: "ada@example.com", name: "Ada Moreau", points: 40, buys: 2 }, "loyalty/b": { email: "marcus@example.com", points: 81 }, "loyalty/c": { email: "kit@example.com", points: 0 },
    "customerLists/u1": { birthday: "01-09" }, "customerLists/u2": { birthday: "" }, "customerLists/u3": {},
    "discounts/r1": reward(1), "discounts/r2": reward(1), "discounts/r3": reward(0), "discounts/x": { usageCount: 4 },
    "orders/1": order("r1", 40, { refundedAmountMinor: 500 }), "orders/2": order("r1", 99, { isTest: true }), "orders/3": order("x", 70), "orders/4": order("r1", 70, { paymentStatus: "unpaid" }),
    "tillTabs/1": { reward: "r2", state: "sold", paidMinor: 1700 }, "tillTabs/2": { reward: "r2", state: "back", paidMinor: 900 },
  });
  expect(body).toMatchObject({ withPoints: 2, near: 1, birthdays: 1, rewards: { sent: 3, used: 2, spentMinor: 5200 } });
  expect(body.people).toEqual([{ email: "marcus@example.com", name: "", points: 81, buys: 0 }, { email: "ada@example.com", name: "Ada Moreau", points: 40, buys: 2 }]);
});

test("a refund on a sale paid in another currency takes off its share, not its number", async () => {
  const { body } = await ask({ op: "look" }, {
    "bookingSettings/main": { loyalty: { on: true, rewardPoints: 100 } }, "discounts/r1": reward(1),
    "orders/1": order("r1", 100, { expectedAmountMinor: 7300, checkoutCurrency: "USD", refundedAmountMinor: 3650 }),
  });
  expect(body.rewards.spentMinor).toBe(5000);
});

test("a shop that never used points sees zeros, not an error", async () => {
  const { code, body } = await ask({ op: "look" });
  expect(code).toBe(200);
  expect(body).toMatchObject({ settings: { on: false }, withPoints: 0, near: 0, rewards: { sent: 0, used: 0, spentMinor: 0 }, people: [] });
});

test("finding someone needs three letters, and nobody signed out gets an answer", async () => {
  const seed = { "loyalty/a": { email: "ada@example.com", points: 40 }, "loyalty/b": { email: "zed@example.com", points: 9 } };
  expect((await ask({ op: "find", text: "Ada" }, seed)).body.people.map((p) => p.email)).toContain("ada@example.com");
  expect((await ask({ op: "find", text: "ad" }, seed)).body.people).toEqual([]);
  expect(await ask({ op: "look" }, seed, async () => null)).toEqual({});
});

test("saving the rules never switches points on or off; the switch turns the menu and the earning together", async () => {
  const seed = { "bookingSettings/main": { loyalty: { on: true, rewardPoints: 100 }, slots: 30 }, "settings/website": { extras: { trade: true } } };
  const db = makeDb(seed);
  const run = async (body) => { let out; const res = { status: () => res, json: (b) => { out = b; return res; } }; await pointsDesk({ db, requireAdmin: async () => ({}), publicErrorMessage: () => "" }).handlePointsPage({ body }, res); return out; };
  expect((await run({ op: "save", loyalty: { on: false, rewardPoints: 200, rewardMinor: 1500, perDollar: 2 } })).settings).toMatchObject({ on: true, rewardPoints: 200, rewardMinor: 1500, perDollar: 2 });
  await run({ op: "switch", on: false });
  const main = (await db.collection("bookingSettings").doc("main").get()).data(), site = (await db.collection("settings").doc("website").get()).data();
  expect(main).toMatchObject({ slots: 30, loyalty: { on: false, rewardPoints: 200 } });
  expect(site.extras).toEqual({ trade: true, points: false });
});
