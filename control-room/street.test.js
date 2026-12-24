// The street on Today (ui/streetUi.js): which shops stand on it, in what order, and what the tag above each one says.
import test from "node:test";
import assert from "node:assert/strict";
import { buildingOf, TOWN_SHOPS, townShops } from "./ui/streetUi.js";

const now = Date.parse("2026-12-24T15:00:00Z");
const shop = (shopId, more = {}) => ({ shopId, name: shopId, live: true, createdAt: "2026-10-01T00:00:00Z", week: 0, firstOrderOn: null, ...more });

test("trouble first, then a first sale, then the best week, then the newest", () => {
  const shops = [shop("quiet"), shop("newer", { createdAt: "2026-12-01T00:00:00Z" }), shop("busy", { week: 12, firstOrderOn: "2026-10-02" }), shop("first", { week: 1, firstOrderOn: "2026-12-22" }), shop("late", { week: 40 }), shop("down", { week: 3 })];
  const items = [{ shopId: "down", urgent: true, off: true, short: "Website is down" }, { shopId: null, short: "Someone lost their way in" }, { shopId: "late", urgent: false, short: "Parcel problem" }];
  const street = townShops({ shops, items, now });
  assert.deepEqual(street.map((s) => [s.shopId, s.tag, s.tone, s.state]), [
    ["down", "Website is down", "bad", "down"],
    ["late", "Parcel problem", "warn", "open"],
    ["first", "First sale!", "hot", "open"],
    ["busy", "12 this week", "good", "open"],
    ["newer", "", "good", "open"],
    ["quiet", "", "good", "open"],
  ]);
  assert.equal(street[3].words, "12 orders this week");
  assert.equal(street[4].words, "Open");
});

test("a shop that isn't open yet has its boards up, and a long street stops at twelve", () => {
  assert.deepEqual(townShops({ shops: [shop("new", { live: false })], now }).map((s) => [s.tag, s.state]), [["Setting up", "building"]]);
  assert.equal(townShops({ shops: Array.from({ length: 30 }, (_, i) => shop(`s${i}`)), now }).length, TOWN_SHOPS);
});

test("a shop always gets the same building, in its website's colour", () => {
  const one = buildingOf({ shopId: "carlaw", website: { starter: "starter-homeware" } });
  assert.deepEqual(buildingOf({ shopId: "carlaw", website: { starter: "starter-homeware" } }), one);
  assert.equal(one.wall, "#5a1d17");
  assert.match(buildingOf({ shopId: "carlaw" }).wall, /^#[0-9a-f]{6}$/);
});
