// The words on the Shops pages, without a page: a shop's plan, its one tag, the sort, and the Getting started board.
import assert from "node:assert/strict";
import { test } from "node:test";
import { agoWords, boardWords, isClosing, isGone, planWords, shopsLine, shopTag, sortShops } from "./ui/shopsUi.js";
import { shopFacts, storyDate } from "./ui/shopPage.js";

const now = new Date("2026-12-22T15:00:00");
const live = (shopId, more = {}) => ({ shopId, pressName: shopId, status: "live", health: { level: "ok" }, billingStatus: "active", ...more });
const sold = (orders) => ({ sales: { thisWeek: { orders } } });

test("days are counted as calendar days", () => {
  assert.equal(agoWords("2026-12-22T00:10:00", now), "today");
  assert.equal(agoWords("2026-12-21T23:50:00", now), "yesterday");
  assert.equal(agoWords("2026-12-13T12:00:00", now), "9 days ago");
  assert.equal(agoWords("not a date", now), "");
  assert.equal(storyDate("2026-12-17T12:00:00", now), "Dec 17");
  assert.equal(storyDate("2025-12-17T12:00:00", now), "Dec 17, 2025");
});

test("a shop's plan in a few words", () => {
  assert.equal(planWords(live("a"), now), "Paying");
  assert.equal(planWords(live("a", { billingStatus: "trialing", trialEnd: "2026-12-31T09:00:00" }), now), "On trial, 9 days left");
  assert.equal(planWords(live("a", { billingStatus: "trialing", trialEnd: "2026-12-22T20:00:00" }), now), "On trial, last day");
  assert.equal(planWords(live("a", { billingStatus: "trialing", trialEnd: "2026-12-01T20:00:00" }), now), "On trial");
  assert.equal(planWords(live("a", { billingStatus: null, testShop: true }), now), "Test shop");
  assert.deepEqual(shopFacts({ owner: "Kit", plan: "Paying", joinedAt: "2026-09-30T12:00:00", lastSignInAt: "2026-12-21T12:00:00", siteUrl: "https://kestrel.example/", now }), [["Owner", "Kit, signed in yesterday"], ["Plan", "Paying"], ["Website", "kestrel.example"], ["Joined", "September 30"]]);
  assert.deepEqual(shopFacts({ plan: "Paying", joinedAt: "", now }), [["Plan", "Paying"]]);
});

test("a card says one thing: what needs you first, then its orders, and nothing before the first count", () => {
  assert.deepEqual(shopTag(live("a", sold(11)), { short: "Website is down", urgent: true }), { words: "Website is down", tone: "bad" });
  assert.deepEqual(shopTag(live("a", sold(1))), { words: "1 order", tone: "quiet" });
  assert.deepEqual(shopTag(live("a", sold(0))), { words: "No orders", tone: "quiet" });
  assert.equal(shopTag(live("a")), null);
  assert.equal(shopTag(live("a", { leaving: { stage: "closed" } })).words, "Closed");
});

test("a shop on its way out shows on Closed and stays on the list until it closes", () => {
  const leaving = live("a", { leaving: { stage: "closing" } });
  assert.equal(isClosing(leaving), true);
  assert.equal(isGone(leaving), false);
  assert.equal(isGone(live("a", { closed: { by: "x" } })), true);
});

test("Needs you follows Today's own order, then the busiest", () => {
  const shops = [live("quiet", sold(1)), live("busy", sold(9)), live("down", sold(0)), live("parcel", sold(3))];
  const place = (id) => ({ down: 0, parcel: 1 }[id] ?? 999);
  assert.deepEqual(sortShops(shops, "needs", place).map((s) => s.shopId), ["down", "parcel", "busy", "quiet"]);
  assert.deepEqual(sortShops(shops, "name").map((s) => s.shopId), ["busy", "down", "parcel", "quiet"]);
  assert.equal(shopsLine(shops), "4 shops, 13 orders this week");
  assert.equal(shopsLine([live("a")]), "1 shop");
});

test("the board says how far along each shop is", () => {
  assert.equal(boardWords({ column: "open", days: 9 }), "Joined 9 days ago");
  assert.equal(boardWords({ column: "sold", days: 0 }), "The day it joined");
  assert.equal(boardWords({ column: "setup", shopId: "a", step: 3, steps: 4, next: "Setting up getting paid" }), "Step 3 of 4. Setting up getting paid.");
  assert.equal(boardWords({ column: "setup", stuck: true, quiet: 12, next: "Shop details" }), "Stuck for 12 days. Shop details.");
});
