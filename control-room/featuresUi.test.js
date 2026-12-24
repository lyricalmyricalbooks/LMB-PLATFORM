// The reckoning behind What shops get › Features (ui/featuresUi.js): who has what, what is said, and when to ask first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { featureOf } from "./features.js";
import { askBefore, blockedBy, changeSaid, flippedShop, isOn, losing, pickedScope, saidOf, shows, whenSaid } from "./ui/featuresUi.js";

const shops = [
  { shopId: "fable", name: "Fable", testShop: false, first: true, website: true }, { shopId: "quill", name: "Quill", testShop: false, first: false, website: true },
  { shopId: "till-only", name: "Till Only", testShop: false, first: false, website: false }, { shopId: "test-press", name: "Test Press", testShop: true, first: true, website: true },
];
const view = (choices) => ({ shops, features: Object.entries(choices).map(([id, c]) => ({ id, except: {}, ...c })) });
const f = featureOf;
const [fable, quill, till] = shops;

test("a feature is on where a shop has it, and the words beside it say only what is worth saying", () => {
  const v = view({ blog: { scope: "all" }, reviews: { scope: "all", except: { fable: false } }, wishlist: { scope: "off", except: { quill: true } }, helper: { scope: "test" }, bank: { scope: "test", except: { quill: true } }, bookings: { scope: "test", except: { "test-press": false } }, launches: { scope: "canary" }, social: { scope: "off" }, payg: { on: false }, tax: { scope: "all" } });
  assert.deepEqual(["blog", "reviews", "wishlist", "helper", "bank", "launches", "social", "payg"].map((id) => [isOn(f(id), v), saidOf(f(id), v)]),
    [[true, ""], [true, "All but 1 shop"], [true, "Only 1 shop"], [true, "Test shops"], [true, "Test shops and 1 more"], [true, "First few shops"], [false, ""], [false, ""]]);
  assert.equal(isOn(f("bookings"), v), false, "given to the test shops, but none of them has it");
  assert.equal(isOn(f("reviews"), v, fable), false);
  assert.equal(saidOf(f("reviews"), v, fable), "Only this shop");
  assert.equal(saidOf(f("bookings"), v, till), "Needs a website");
  assert.equal(saidOf(f("texts"), view({ texts: { scope: "all" }, bookings: { scope: "off" } })), "Needs Bookings");
  assert.equal(blockedBy(f("texts"), view({ texts: { scope: "all" }, bookings: { scope: "all" } })), null);
});

test("it asks only when a shop that uses the feature would lose it, or when nobody can tell", () => {
  const v = view({ giftcards: { scope: "all" }, wishlist: { scope: "all" } });
  const use = { use: { giftcards: ["fable", "quill"] }, counts: { giftcards: { fable: 20, quill: 1 } }, unread: [], unseen: ["wishlist"] };
  const off = losing(f("giftcards"), v, pickedScope(f("giftcards"), v, "off"));
  assert.equal(off.length, 4);
  const asked = askBefore(f("giftcards"), off, use);
  assert.deepEqual([asked.users.map((s) => s.name), asked.held], [["Fable", "Quill"], "21 cards still have money on them"]);
  assert.equal(askBefore(f("giftcards"), losing(f("giftcards"), v, flippedShop(f("giftcards"), v, "test-press", false)), use), null, "a shop that never used it");
  assert.deepEqual(askBefore(f("giftcards"), losing(f("giftcards"), v, pickedScope(f("giftcards"), v, "canary")), use).users, [quill], "fewer shops also takes it from somebody");
  assert.match(askBefore(f("wishlist"), shops, use).unsure, /can’t see who uses/);
  assert.match(askBefore(f("blog"), shops, { ...use, unread: [{ shopId: "quill" }] }).unsure, /Quill couldn’t be checked/);
  assert.match(askBefore(f("blog"), shops, null).unsure, /couldn’t check/);
  assert.equal(askBefore(f("blog"), [], null), null);
});

test("finding and narrowing", () => {
  const v = view({ blog: { scope: "all" }, bank: { scope: "test" }, tax: { scope: "all" }, social: { scope: "off" } });
  const at = { show: "all", typed: "", shop: null, use: { use: { blog: ["fable"] } } };
  assert.equal(shows(f("blog"), v, { ...at, typed: "marketing" }), false);
  assert.equal(shows(f("social"), v, { ...at, typed: "marketing" }), true);
  assert.deepEqual(["blog", "bank", "social"].filter((id) => shows(f(id), v, { ...at, show: "some" })), ["bank"]);
  assert.deepEqual(["blog", "bank", "social"].filter((id) => shows(f(id), v, { ...at, show: "off" })), ["social"]);
  assert.deepEqual(["blog", "bank", "social"].filter((id) => shows(f(id), v, { ...at, show: "used" })), ["blog"]);
  assert.equal(shows(f("blog"), v, { ...at, show: "used", shop: quill }), false);
});

test("the last change in words", () => {
  assert.equal(changeSaid({ scope: "off", on: false }), "Off for every shop");
  assert.equal(changeSaid({ scope: "test", on: true }), "On again, for the shops that had it");
  assert.equal(changeSaid({ shopId: "fable", name: "Fable", on: false }), "Off for Fable");
  assert.equal(changeSaid({ undo: true, scope: "all" }), "Put back as it was");
  assert.equal(changeSaid({ on: true }), "Turned on");
  const now = new Date(2026, 11, 24, 17, 0);
  assert.equal(whenSaid(new Date(2026, 11, 24, 16, 52).toISOString(), now), "Today, 4:52 PM");
  assert.equal(whenSaid(new Date(2026, 11, 3).toISOString(), now), "Dec 3");
});
