// The link page (/links) actions: canonical schema, undo round-trips, feature switch gating, facts, and job chaining.
import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "../shopActions.js";
import { createShopJobs } from "../shopJobs.js";
import { pickParts } from "../shopAsk.js";
import { canDo, doRules, factsFor, namesIn } from "./index.js";
import { hasFor } from "./has.js";
import { reader } from "./common.js";
import { fakeDb, resetClock } from "../inventoryLink.fakes.mjs";

const NOW = new Date("2026-12-25T15:00:00Z");
class DeleteTransform {}
let db, actions;

const everything = () => structuredClone(
  Object.fromEntries(
    Object.entries(db.docs)
      .filter(([p]) => !/^(helperChanges|helperJobs|audit-log)\//.test(p))
      .map(([p, d]) => [p, Object.fromEntries(Object.entries(d.data).filter(([k]) => k !== "updatedAt"))]),
  ),
);
const clean = (v) => JSON.parse(JSON.stringify(v, (_k, x) => (x instanceof DeleteTransform ? undefined : x)));
const no = (request, words) => expect(actions.propose(request)).rejects.toThrow(words);

async function roundTrip(request) {
  const before = everything();
  const plan = await actions.propose(request);
  expect(plan.changes.length).toBeGreaterThan(0);
  expect(JSON.stringify([plan.summary, plan.changes.map((c) => [c.label, c.show])])).not.toMatch(/undefined|NaN|\[object|null/);
  await actions.apply(plan.id);
  const after = everything();
  const undone = await actions.undo(plan.id);
  expect(undone.skipped).toEqual([]);
  return { plan, after, before: clean(before), back: clean(everything()) };
}

beforeEach(() => {
  resetClock();
  db = fakeDb({
    "settings/website": { info: { name: "Lane Press" } },
    "books/mug": { title: "Blue Mug", slug: "blue-mug", status: "published", retailPrice: 24, imageUrl: "https://cdn.example/mug.jpg" },
    "books/bowl": { title: "Stone Bowl", slug: "stone-bowl", status: "published", retailPrice: 40 },
    "books/draft": { title: "Secret Draft", slug: "secret-draft", status: "draft", retailPrice: 18 },
  });
  actions = createShopActions({ db, deleted: () => new DeleteTransform(), now: () => NOW });
});

describe("link page actions (shopDo/linkPage.js)", () => {
  it("switches the link page on and off and undoes cleanly even when unconfigured before", async () => {
    const first = await roundTrip({ action: "linkpage.switch", on: "yes" });
    expect(first.after["settings/website"].linkPage).toMatchObject({ on: true, layout: "list", cards: [] });
    expect(first.plan.summary).toBe("Turn on your link page");
    expect(first.back).toEqual(first.before);

    db.docs["settings/website"].data.linkPage = { on: true, intro: "Hello", layout: "tiles", cards: [] };
    const off = await roundTrip({ action: "linkpage.switch", on: "no" });
    expect(off.after["settings/website"].linkPage.on).toBe(false);
    expect(off.plan.summary).toBe("Turn off your link page");
    expect(off.back).toEqual(off.before);
    await no({ action: "linkpage.switch", on: "yes" }, "Nothing would change");
  });

  it("features a product or URL at the top and demotes the previous top card below", async () => {
    const first = await roundTrip({ action: "linkpage.feature", product: "mug", note: "Small batch", button: "Shop now" });
    expect(first.after["settings/website"].linkPage.cards[0]).toMatchObject({
      kind: "top",
      to: "/products/blue-mug",
      photo: "https://cdn.example/mug.jpg",
      note: "Small batch",
      button: "Shop now",
    });
    expect(first.plan.summary).toContain("Blue Mug");
    expect(first.back).toEqual(first.before);

    // Seed an existing top card, then feature a custom URL -> previous top card moves below as a link card
    db.docs["settings/website"].data.linkPage = first.after["settings/website"].linkPage;
    const second = await roundTrip({ action: "linkpage.feature", page: "/events", title: "Holiday market", until: "2026-12-31" });
    const cards = second.after["settings/website"].linkPage.cards;
    expect(cards[0]).toMatchObject({ kind: "top", to: "/events", title: "Holiday market", until: "2026-12-31" });
    expect(cards[1]).toMatchObject({ kind: "link", to: "/products/blue-mug" });
    expect(second.back).toEqual(second.before);
  });

  it("adds link, products, text, and dated cards with full undo", async () => {
    const addedLink = await roundTrip({ action: "linkpage.card_add", kind: "link", title: "Our studio", to: "https://example.com/studio", from: "2026-12-26", until: "2027-01-05" });
    expect(addedLink.after["settings/website"].linkPage.cards[0]).toMatchObject({
      kind: "link", title: "Our studio", to: "https://example.com/studio", from: "2026-12-26", until: "2027-01-05",
    });
    expect(addedLink.back).toEqual(addedLink.before);

    const addedProducts = await roundTrip({ action: "linkpage.card_add", kind: "products", title: "Ceramics", products: ["mug", "bowl"] });
    expect(addedProducts.after["settings/website"].linkPage.cards[0]).toMatchObject({
      kind: "products", title: "Ceramics", items: ["mug", "bowl"],
    });
    expect(addedProducts.back).toEqual(addedProducts.before);

    const addedText = await roundTrip({ action: "linkpage.card_add", kind: "text", title: "Holiday hours", note: "Open daily 10-6" });
    expect(addedText.after["settings/website"].linkPage.cards[0]).toMatchObject({
      kind: "text", title: "Holiday hours", note: "Open daily 10-6",
    });
    expect(addedText.back).toEqual(addedText.before);
  });

  it("hides and shows cards by id, title, or kind and refuses missing/ambiguous cards", async () => {
    db.docs["settings/website"].data.linkPage = {
      on: true,
      layout: "list",
      cards: [
        { id: "link-1", kind: "link", title: "Shop all", to: "/", off: false },
        { id: "hours-1", kind: "hours", title: "", off: false },
      ],
    };
    const hidden = await roundTrip({ action: "linkpage.card_hide", card: "Shop all", hidden: "yes" });
    expect(hidden.after["settings/website"].linkPage.cards[0].off).toBe(true);
    expect(hidden.plan.summary).toBe("Hide “Shop all” on your link page");
    expect(hidden.back).toEqual(hidden.before);

    db.docs["settings/website"].data.linkPage.cards[1].off = true;
    const shown = await roundTrip({ action: "linkpage.card_hide", card: "hours", hidden: "no" });
    expect(shown.after["settings/website"].linkPage.cards[1].off).toBe(false);
    expect(shown.plan.summary).toContain("Show");
    expect(shown.back).toEqual(shown.before);

    await no({ action: "linkpage.card_hide", card: "missing-card" }, "no such card");
  });

  it("updates intro, layout, card fields, and card order with undo", async () => {
    db.docs["settings/website"].data.linkPage = {
      on: true,
      intro: "Old bio",
      layout: "list",
      cards: [
        { id: "link-1", kind: "link", title: "Shop", to: "/", off: false },
        { id: "products-1", kind: "products", title: "Picks", items: ["mug"], off: false },
      ],
    };
    const res = await roundTrip({
      action: "linkpage.update",
      intro: "Handmade ceramics in Toronto",
      layout: "photo",
      card: "products-1",
      title: "Studio picks",
      products: ["mug", "bowl"],
      move: "top",
    });
    const page = res.after["settings/website"].linkPage;
    expect(page.intro).toBe("Handmade ceramics in Toronto");
    expect(page.layout).toBe("photo");
    expect(page.cards[0]).toMatchObject({ id: "products-1", title: "Studio picks", items: ["mug", "bowl"] });
    expect(res.back).toEqual(res.before);

    const cleared = await roundTrip({ action: "linkpage.update", intro: "none" });
    expect(cleared.after["settings/website"].linkPage.intro).toBe("");
    expect(cleared.back).toEqual(cleared.before);
  });

  it("refuses invalid inputs (draft product, >24 cards, past until, bad layout, bad url)", async () => {
    await no({ action: "linkpage.feature", product: "draft" }, "Publish that product");
    await no({ action: "linkpage.feature", page: "javascript:alert(1)" }, "page path");
    await no({ action: "linkpage.card_add", kind: "link" }, "where the link card");
    await no({ action: "linkpage.card_add", kind: "text" }, "title or a note");
    await no({ action: "linkpage.card_add", kind: "link", to: "/about", until: "2026-12-01" }, "passed");
    await no({ action: "linkpage.update", layout: "grid" }, "Choose a layout");
    await no({ action: "linkpage.update" }, "Say what to change");

    db.docs["settings/website"].data.linkPage = {
      on: true,
      layout: "list",
      cards: Array.from({ length: 24 }, (_, i) => ({ id: `link-${i + 1}`, kind: "link", title: `Link ${i + 1}`, to: `/p${i}` })),
    };
    await no({ action: "linkpage.card_add", kind: "link", to: "/extra" }, "24 cards");
  });

  it("gates linkpage.* actions when linkpage feature is switched off", async () => {
    db.docs["platform/features"] = { data: { off: ["linkpage"] } };
    const has = await hasFor(db);
    expect(namesIn(null, has).filter((n) => n.startsWith("linkpage."))).toEqual([]);
    expect(canDo(has).filter((a) => a.action.startsWith("linkpage."))).toEqual([]);
    expect(doRules(has)).not.toContain("linkpage.");
    await no({ action: "linkpage.switch", on: "yes" }, "doesn't have the link page");
  });

  it("emits PII-free facts only when linkPage is configured, routes hints to marketing, and chains in shopJobs", async () => {
    const get = (ref) => ref.get();
    const ctx = { db, get, now: NOW, ...reader({ db, get }) };
    expect((await factsFor(ctx, await hasFor(db)))["link page"]).toBeUndefined();

    const jobs = createShopJobs({ db, actions, now: () => NOW });
    const planned = await jobs.propose({
      title: "Launch link page",
      steps: [
        { on: "2026-12-25", request: { action: "linkpage.switch", on: "yes" } },
        { on: "2026-12-25", request: { action: "linkpage.feature", product: "mug", title: "New Mug" } },
      ],
    });
    const done = await jobs.apply(planned.id);
    expect(done.status).toBe("done");
    expect(db.docs["settings/website"].data.linkPage).toMatchObject({ on: true, cards: [{ kind: "top", to: "/products/blue-mug", title: "New Mug" }] });

    const facts = await factsFor(ctx, await hasFor(db));
    expect(facts["link page"]).toEqual({
      on: true,
      layout: "list",
      cards: [{ id: "top-1", kind: "top", title: "New Mug", to: "/products/blue-mug" }],
    });

    await jobs.undo(planned.id);
    expect(clean(db.docs["settings/website"].data).linkPage).toBeUndefined();

    // shopAsk HINTS routes link page phrasing to marketing
    const none = async () => ({ ok: true, data: { candidates: [{ content: { parts: [{ text: JSON.stringify({ parts: [] }) }] } }] } });
    expect(await pickParts({ ask: none, words: "Feature the mug on our link page" })).toContain("marketing");
    expect(await pickParts({ ask: none, words: "Update our link in bio" })).toContain("marketing");
  });
});
