// The helper with the features of 24 December 2026 and with what is switched off. Made-up shop, no AI anywhere.
import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "../shopActions.js";
import { actions as ACTIONS, doRules, namesIn, opens as OPENS } from "./index.js";
import { EXTRA_ACTIONS, FEATURE_ACTIONS, FEATURE_NAMES, hasFor, hasFrom } from "./has.js";
import { FEATURE_SWITCHES } from "../shared/featureSwitches.js";
import { fakeDb, resetClock } from "../inventoryLink.fakes.mjs";

const NOW = new Date("2026-12-25T15:00:00Z");
class DeleteTransform {}
let db, actions;
const at = (path) => db.docs[path]?.data;
const everything = () => structuredClone(Object.fromEntries(Object.entries(db.docs).filter(([p]) => !/^(helperChanges|audit-log)\//.test(p)).map(([p, d]) => [p, Object.fromEntries(Object.entries(d.data).filter(([k]) => k !== "updatedAt"))])));
const clean = (v) => JSON.parse(JSON.stringify(v, (_k, x) => (x instanceof DeleteTransform ? undefined : x)));
beforeEach(() => {
  resetClock();
  db = fakeDb({
    "settings/website": { info: { name: "Lane" }, extras: { points: true, countries: true, reports: true }, collections: [{ id: "g", name: "Gifts", slug: "gifts" }],
      checkoutQuestions: [{ id: "q1", kind: "date", label: "When do you need it?", help: "", required: false, only: [], choices: [], max: 10, input: "any", notice: 2, ahead: 60, weekdays: [1, 2, 3, 4, 5], daysOff: [] }] },
    "settings/notifications": { brand: { colour: "#111" } },
    "bookingSettings/main": { hours: [], loyalty: { on: true, perDollar: 1, perVisit: 0, onOrders: true, rewardPoints: 100, rewardMinor: 1000, rewardDays: 180, bonusWeeks: [] } },
    "books/mug": { title: "Mug", slug: "mug", status: "published" }, "books/draft": { title: "Bowl", slug: "bowl", status: "draft" },
    "discounts/d": { code: "MARKET", isActive: true },
    "orders/o1": { orderId: "LM-1", paymentStatus: "paid", customer: { name: "Ada" }, items: [] }, "orders/o2": { orderId: "LM-2", paymentStatus: "unpaid", items: [] },
    "campaignLinks/market": { name: "Market" },
  });
  actions = createShopActions({ db, deleted: () => new DeleteTransform(), now: () => NOW });
});
const no = (request, words) => expect(actions.propose(request)).rejects.toThrow(words);
/** Does it, checks nothing odd is said, and Undo leaves the shop as it was. */
async function there(request) {
  const before = everything(), plan = await actions.propose(request);
  expect(plan.changes.length || plan.make).toBeTruthy();
  expect(JSON.stringify([plan.summary, plan.changes.map((c) => [c.label, c.show]), plan.make?.rows || []])).not.toMatch(/undefined|NaN|\[object|null/);
  await actions.apply(plan.id);
  const after = everything();
  expect((await actions.undo(plan.id)).skipped).toEqual([]);
  return { plan, after, before: clean(before), back: clean(everything()) };
}

describe("what is switched off for this shop", () => {
  it("names only things the helper can do, and only features the control room has", () => {
    const names = Object.keys({ ...ACTIONS, ...OPENS, "discount.create": 1 });
    const listed = [...Object.entries(FEATURE_ACTIONS), ...Object.entries(EXTRA_ACTIONS)];
    for (const [id, value] of listed) {
      expect(Object.keys(FEATURE_SWITCHES)).toContain(id);
      for (const name of Array.isArray(value) ? value : [...(value.fresh || []), ...(value.tend || [])]) expect(names.some((n) => (name.endsWith(".") ? n.startsWith(name) : n === name)), name).toBe(true);
    }
    expect(Object.keys(FEATURE_SWITCHES).filter((id) => !FEATURE_NAMES[id])).toEqual([]);
  });
  it("isn't offered, isn't planned and isn't opened, and says so", async () => {
    db.docs["platform/features"] = { data: { off: ["points", "questions", "giftcards", "rules"], kept: ["giftcards"] } };
    const has = await hasFor(db), names = namesIn(null, has);
    for (const name of ["points.rules", "question.add", "giftcard.sell", "giftcard.make", "rule.set"]) expect(names).not.toContain(name);
    // Cards already bought are looked after.
    expect(names).toContain("giftcard.balance");
    expect(doRules(has)).not.toContain("question.add");
    await no({ action: "rule.set", rule: "late", days: 5 }, "doesn't have rules");
    await no({ action: "feature.switch", feature: "points", on: "yes" }, "doesn't have points");
    await expect(actions.open({ action: "settings.open", page: "rules" })).rejects.toThrow("doesn't have Rules");
    expect((await actions.open({ action: "page.open", place: "giftCards" })).tab).toBe("giftCards");
  });
  it("tells an extra the owner can switch on from one that isn't there", async () => {
    db.docs["settings/website"].data.extras = {};
    const has = await hasFor(db);
    expect(has.extrasOff).toEqual(["repeats", "trade", "ads", "countries", "languages", "reports"]); // points earn already
    await no({ action: "country.price", money: "EUR", percent: 5 }, "Ask me to switch it on");
    expect(hasFrom(null, null, null).gone).toEqual([]);
    // One job: switched on first, then set up.
    const on = await actions.preview({ action: "feature.switch", feature: "countries", on: "yes" });
    const next = await actions.preview({ action: "country.price", money: "EUR", percent: 5 }, on.changes);
    expect(next.changes[0].to).toMatchObject({ on: true, percent: 5 });
  });
});

describe("the extra features", () => {
  it("are switched on and off, points with the switch that earns", async () => {
    const { plan, after, before, back } = await there({ action: "feature.switch", feature: "points", on: "no" });
    expect(after["settings/website"].extras.points).toBe(false); expect(after["bookingSettings/main"].loyalty).toMatchObject({ on: false, perDollar: 1 });
    expect(plan.changes[0].show.to).toContain("kept"); expect(back).toEqual(before);
    await there({ action: "feature.switch", feature: "repeats", on: "yes" });
    await no({ action: "feature.switch", feature: "points", on: "yes" }, "already");
    await no({ action: "feature.switch", feature: "teleport", on: "yes" }, "Say which");
  });
  it("set how points work, with bonus days", async () => {
    const { after, before, back } = await there({ action: "points.rules", per_dollar: 2, reward: "$5", bonus_from: "2027-01-02", bonus_to: "2027-01-09" });
    expect(after["bookingSettings/main"].loyalty).toMatchObject({ on: true, perDollar: 2, rewardMinor: 500, bonusWeeks: [{ from: "2027-01-02", to: "2027-01-09", times: 2 }] });
    expect(back).toEqual(before);
    await no({ action: "points.rules", per_dollar: 400 }, "outside");
    await no({ action: "points.rules", bonus_from: "2026-01-02", bonus_to: "2026-01-09" }, "passed");
  });
  it("give a birthday treat and a welcome code, and the sign-up box says the same", async () => {
    const b = await there({ action: "birthday.treat", amount: 10, send: "day" });
    expect(b.after["settings/notifications"].birthday_treat).toMatchObject({ enabled: true, value: 10, send: "day" });
    const w = await there({ action: "welcome.offer", gives: "15% off", days: "any" });
    expect(w.after["settings/notifications"].welcome_offer).toMatchObject({ enabled: true, offer: { type: "percentage", value: 15 }, days: null });
    expect(w.after["settings/website"].welcomeOffer).toEqual({ type: "percentage", value: 15 });
    expect(w.after["settings/notifications"].brand).toEqual({ colour: "#111" });
    // And back to a number, then undone: still "any time", not the usual 14 days.
    db.docs["settings/notifications"].data.welcome_offer = { enabled: true, offer: { type: "percentage", value: 15 }, days: null };
    const d = await there({ action: "welcome.offer", days: 30 });
    expect(d.after["settings/notifications"].welcome_offer.days).toBe(30); expect(d.back["settings/notifications"].welcome_offer.days).toBe(null);
    await no({ action: "welcome.offer", gives: "120%" }, "Say what they get");
  });
  it("price another country, and one product of its own", async () => {
    const { after } = await there({ action: "country.price", money: "eur", percent: "10%", ending: ".99", product: "mug", price: "25" });
    expect(after["settings/website"].countryPrices.EUR).toEqual({ on: true, percent: 10, ending: "99", own: { mug: 25 } });
    await no({ action: "country.price", money: "EUR", percent: 500 }, "percentage");
  });
  it("set trade prices, and never let more cost more", async () => {
    const { after, before, back } = await there({ action: "trade.prices", percent: 30, more_from: 12, more_percent: 40, first_order: 200, can_ask: "yes" });
    expect(after["tradeRules/main"]).toMatchObject({ percentOff: 30, steps: [{ minQty: 12, percentOff: 40 }], minFirst: 200, asks: true });
    expect({ ...back, "tradeRules/main": undefined }).toEqual({ ...before, "tradeRules/main": undefined });
    await no({ action: "trade.prices", percent: 30, more_from: 12, more_percent: 10 }, "bigger");
  });
  it("note what happened on a day, once", async () => {
    const { after } = await there({ action: "note.day", words: "Craft market", kind: "event", day: "2026-12-20" });
    expect(JSON.parse(after["adminPrefs/dayNotes"].data)).toMatchObject([{ kind: "event", title: "Craft market", day: "2026-12-20" }]);
  });
});

describe("checkout questions and rules", () => {
  it("asks, changes and stops a question", async () => {
    const { after, before, back } = await there({ action: "question.add", words: "Which wrapping?", choices: "Red, Green", must: "yes", products: "mug" });
    expect(after["settings/website"].checkoutQuestions[1]).toMatchObject({ kind: "pick", label: "Which wrapping?", required: true, only: ["mug"], choices: [{ label: "Red" }, { label: "Green" }] });
    expect(back).toEqual(before);
    const c = await there({ action: "question.change", question: "when", notice: 1, days: "Friday, Saturday" });
    expect(c.after["settings/website"].checkoutQuestions[0]).toMatchObject({ notice: 1, weekdays: [5, 6] });
    expect((await there({ action: "question.change", question: "When do you need it?", ask: "no" })).after["settings/website"].checkoutQuestions).toEqual([]);
    await no({ action: "question.add", words: "Size?", kind: "pick" }, "pick from");
  });
  it("sets a rule, and keeps the others", async () => {
    db.docs["ruleBook/main"] = { data: { late: { on: true, days: 3 } } };
    const { after } = await there({ action: "rule.set", rule: "big", amount: 150 });
    expect(after["ruleBook/main"]).toMatchObject({ late: { on: true, days: 3 }, big: { on: true, amount: 150, mark: "Big order", email: true } });
    await no({ action: "rule.set", rule: "sold out", days: 4 }, "doesn't have that");
    await no({ action: "rule.set", rule: "late", days: 90 }, "1 to 14");
  });
});

describe("campaign links", () => {
  it("are kept at their own address, never over another one", async () => {
    const plan = await actions.propose({ action: "link.make", name: "Market", place: "market", product: "mug", code: "market" });
    expect(plan.make.rows).toContainEqual(["The link", "Your web address, then /go/market-2"]);
    await actions.apply(plan.id);
    expect(at("campaignLinks/market-2")).toMatchObject({ name: "Market", place: "market", opens: "product", path: "/products/mug", discount: "MARKET", visits: 0 });
    await actions.undo(plan.id);
    expect(at("campaignLinks/market-2")).toBeUndefined(); expect(at("campaignLinks/market")).toEqual({ name: "Market" });
    const late = await actions.propose({ action: "link.make", name: "Fair", place: "a tote bag" });
    db.docs["campaignLinks/fair"] = { data: { name: "Someone's" } };
    await expect(actions.apply(late.id)).rejects.toThrow("took that name");
    await no({ action: "link.make", name: "X", product: "draft" }, "isn't in your shop");
    await no({ action: "link.make", name: "X", code: "NOPE" }, "no working code");
  });
});

describe("what the owner's browser finishes", () => {
  it("passes on what was asked and nothing about anyone", async () => {
    const r = await actions.open({ action: "repeat.pause", customer: "Ada" });
    expect(r.finish).toMatchObject({ run: "repeatChange", args: { who: "Ada", what: "pause" }, kinds: ["order"] });
    expect((await actions.open({ action: "trade.approve", shop: "Corner Store", pays_in: "30 days" })).finish).toMatchObject({ args: { terms: 30 }, kinds: ["customer", "send"] });
    const o = await actions.open({ action: "order.change", order: "LM-1", add: "mug", add_how_many: 2, they_pay: "link" });
    expect(o.finish).toMatchObject({ run: "orderChange", args: { orderId: "o1", add: ["mug"], addMany: 2, extra: "link", back: "original" }, kinds: ["order", "refund", "send"] });
    await expect(actions.open({ action: "order.change", order: "LM-2", add: "mug" })).rejects.toThrow("isn't paid");
    expect((await actions.open({ action: "filter.set", on: "yes" })).finish.run).toBe("filtersOn");
  });
});
