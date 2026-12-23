import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "../shopActions.js";
import { fakeDb, resetClock } from "../inventoryLink.fakes.mjs";

class DeleteTransform {}
let db, actions;
const at = (path) => db.docs[path]?.data;
const HOME = "{name} — Independent shop";
beforeEach(() => {
  resetClock();
  db = fakeDb({
    "settings/website": { info: { name: "Moth", description: "An old line." }, design: { primaryColor: "#111111", copy: { siteDefaultTitle: HOME, cartTitle: "Bag" } }, collections: [{ id: "c1", name: "Gifts", seoTitle: "", productIds: ["a"] }, { id: "c2", name: "Prints" }] },
    "themes/workspace": { rev: 3, draft: { primaryColor: "#222222", copy: { siteDefaultTitle: HOME } } },
    "books/a": { title: "Candle", metaTitle: "Candle", status: "published" },
    "pages/about": { title: "About us", body: "<p>Hi</p>" },
    "bookingServices/cut": { name: "Cut", minutes: 45 },
  });
  actions = createShopActions({ db, deleted: () => new DeleteTransform(), now: () => new Date("2026-12-23T15:00:00Z") });
});
const items = [
  { kind: "home", title: "Moth: candles made in Toronto", description: "Candles poured by hand in Toronto." },
  { kind: "product", id: "a", title: "Cedar candle" },
  { kind: "collection", id: "c1", title: "Gifts under $30", description: "Small gifts." },
  { kind: "page", id: "about", description: "Who we are." },
  { kind: "service", id: "cut", title: "Haircut in Toronto" },
];
const propose = (list = items) => actions.propose({ action: "search.words", items: list });

describe("what Google shows, on every kind of page", () => {
  it("writes each kind where its page reads it, and Undo puts everything back", async () => {
    const before = JSON.parse(JSON.stringify(Object.fromEntries(["settings/website", "books/a", "pages/about", "bookingServices/cut"].map((p) => [p, at(p)]))));
    const plan = await propose();
    expect(plan.summary).toBe("Change what Google shows for 5 pages");
    expect(plan.kinds).toEqual(["words"]);
    expect((await actions.apply(plan.id)).status).toBe("done");
    expect(at("settings/website")).toMatchObject({ info: { name: "Moth", description: items[0].description }, design: { primaryColor: "#111111", copy: { siteDefaultTitle: items[0].title, cartTitle: "Bag" } }, collections: [{ id: "c1", name: "Gifts", seoTitle: "Gifts under $30", seoDescription: "Small gifts.", productIds: ["a"] }, { id: "c2", name: "Prints" }] });
    expect(at("books/a").metaTitle).toBe("Cedar candle");
    expect(at("pages/about").metaDescription).toBe("Who we are.");
    expect(at("bookingServices/cut").searchTitle).toBe("Haircut in Toronto");
    await actions.undo(plan.id);
    for (const [path, was] of Object.entries(before)) { const { updatedAt: _at, ...now } = at(path); expect(now).toEqual(was); }
  });

  it("moves Studio's draft along, so its next Publish keeps the new title", async () => {
    await actions.apply((await propose([items[0]])).id);
    expect(at("themes/workspace")).toMatchObject({ rev: 4, tabId: "helper", draft: { primaryColor: "#222222", copy: { siteDefaultTitle: items[0].title } } });
  });

  it("leaves a title the owner is already changing in Studio alone", async () => {
    await db.collection("themes").doc("workspace").update({ draft: { copy: { siteDefaultTitle: "Mine" } } });
    await actions.apply((await propose([items[0]])).id);
    expect(at("themes/workspace").draft.copy.siteDefaultTitle).toBe("Mine");
    expect(at("settings/website").design.copy.siteDefaultTitle).toBe(items[0].title);
  });

  it("does only what was ticked, in the owner's own words", async () => {
    const plan = await propose();
    const done = await actions.apply(plan.id, "owner", () => {}, [{ key: "home:home:title" }, { key: "collection:c1:title", to: " Little  gifts " }]);
    expect(done).toMatchObject({ status: "done", summary: "Change what Google shows for 2 pages" });
    expect(at("settings/website").collections[0]).toEqual({ id: "c1", name: "Gifts", seoTitle: "Little gifts", productIds: ["a"] });
    expect(at("themes/workspace").draft.copy.siteDefaultTitle).toBe(items[0].title);
    expect(at("books/a").metaTitle).toBe("Candle");
    await actions.undo(plan.id);
    expect(at("settings/website").collections[0].seoTitle).toBe("");
  });

  it("refuses an empty line, one far too long, nothing ticked, and picks on a change that is all or nothing", async () => {
    const plan = await propose(), say = (picks) => actions.apply(plan.id, "owner", () => {}, picks);
    await expect(say([{ key: "product:a:title", to: " " }])).rejects.toThrow("Candle: write something, or untick it.");
    await expect(say([{ key: "product:a:title", to: "x".repeat(121) }])).rejects.toThrow("under 120");
    await expect(say([])).rejects.toThrow("Tick at least one.");
    const price = await actions.propose({ action: "product.update", items: [{ productId: "a", set: { title: "New" } }] });
    await expect(actions.apply(price.id, "owner", () => {}, [])).rejects.toThrow("Say yes to all of this one");
    expect(at("books/a").metaTitle).toBe("Candle");
  });

  it.each([
    [[{ kind: "orders", id: "x", title: "T" }], "can't change what Google shows"],
    [[{ kind: "page", id: "../settings/website", title: "T" }], "can't change what Google shows"],
    [[{ kind: "page", id: "gone", title: "T" }], "isn't there any more"],
    [[{ kind: "collection", id: "gone", title: "T" }], "isn't there any more"],
    [[items[1], items[1]], "listed twice"], [[], "between 1 and 60"],
    [[{ kind: "product", id: "a", title: "Candle" }], "Nothing would change"],
  ])("refuses %j", async (list, message) => { await expect(propose(list)).rejects.toThrow(message); });
});

describe("introductions for collections", () => {
  it("writes only the lines the owner ticked, and Undo takes them out", async () => {
    const plan = await actions.propose({ action: "search.intros", items: [{ id: "c1", description: "Small things to give." }, { id: "c2", description: "Prints for a wall." }] });
    expect(plan.summary).toBe("Write an introduction for 2 collections");
    await actions.apply(plan.id);
    expect(at("settings/website").collections.map((c) => c.description)).toEqual(["Small things to give.", "Prints for a wall."]);
    await actions.undo(plan.id);
    expect(at("settings/website").collections.every((c) => !c.description)).toBe(true);
  });
  it("refuses a collection that is gone, or one named twice", async () => {
    await expect(actions.propose({ action: "search.intros", items: [{ id: "zz", description: "A" }] })).rejects.toThrow("isn't there");
    await expect(actions.propose({ action: "search.intros", items: [{ id: "c1", description: "A" }, { id: "c1", description: "B" }] })).rejects.toThrow("one introduction");
  });
});
