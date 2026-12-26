import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "./shopActions.js";
import { createShopNotices } from "./shopNotices.js";
import { createShopRoutines } from "./shopRoutines.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

let db, actions, routines, clock, mail;
const now = () => clock;
const day = (date) => { clock = new Date(`${date}T15:00:00Z`); };
const send = async (message) => { mail.push(message); };
const run = () => routines.run(send, { link: "https://shop.example/admin#helper" });

beforeEach(() => {
  resetClock(); day("2026-12-22"); mail = [];
  db = fakeDb({ "books/mug": { title: "Mug", description: "<p>A wheel-thrown  stoneware mug.</p>", retailPrice: 20, status: "published" } });
  actions = createShopActions({ db, deleted: () => null, now });
  routines = createShopRoutines({ db, actions, notices: createShopNotices({ db, now }).list, now });
});

const yes = async (times) => {
  for (let i = 0; i < times; i += 1) {
    const change = await actions.propose({ action: "product.update", items: [{ productId: "mug", set: { price: 30 + i } }] }, "", { routine: "search-words" });
    await actions.apply(change.id, "owner");
  }
};
const level = async (id) => (await routines.list()).jobs.find((j) => j.id === id);

describe("the helper while the owner is away", () => {
  it("asks first, and mails only an owner who asked for email, once a week for the same thing", async () => {
    await run();
    expect(mail).toEqual([]);
    await routines.set({ email: true });
    day("2026-12-23"); await run(); await run();
    expect(mail).toHaveLength(1);
    expect(mail[0].html).toContain("with no search words");
    day("2026-12-24"); await run();
    expect(mail).toHaveLength(1);
    expect((await db.collection("books").doc("mug").get()).data().metaDescription).toBeUndefined();
  });

  it("may do a job by itself only after ten yeses, and an Undo starts the count again", async () => {
    await yes(9);
    expect((await routines.set({ levels: { "search-words": "do" } })).jobs[0].level).toBe("ask");
    await yes(1);
    expect((await level("search-words")).mayDo).toBe(true);
    const last = (await actions.list())[0];
    await actions.undo(last.id, "owner");
    expect((await level("search-words"))).toMatchObject({ yeses: 0, mayDo: false });
  });

  it("does it and says so", async () => {
    await yes(10);
    await routines.set({ levels: { "search-words": "do" } });
    await run();
    expect((await db.collection("books").doc("mug").get()).data().metaDescription).toBe("A wheel-thrown stoneware mug.");
    expect(mail[0].subject).toBe("Your shop helper made 1 change");
    expect((await level("search-words")).level).toBe("do");
  });

  it("offers no button when the owner only wants telling", async () => {
    await routines.set({ levels: { "search-words": "tell" } });
    const [item] = (await routines.show(await createShopNotices({ db, now }).list())).filter((i) => i.routine);
    expect(item.prepare).toBeUndefined();
  });

  it("lists all 6 routines with search-look first", async () => {
    const state = await routines.list();
    expect(state.jobs.map((j) => j.id)).toEqual(["search-look", "search-words", "slow-stock", "below-cost", "broken-links", "expired-codes"]);
  });

  it("runs below-cost, broken-links (redirect.add), and expired-codes (discount.disable_expired) with undo and lastRun", async () => {
    db = fakeDb({
      "books/mug": { title: "Mug", slug: "mug", retailPrice: 20, isOnSale: true, salePrice: 8, status: "published" },
      "inventoryCosts/mug": { costPrice: 11 },
      "helperSearch/missed": { pages: { h1: { path: "/old-mug", times: 4, last: "2026-12-20T00:00:00Z" }, h2: { path: "/one-hit", times: 1, last: "2026-12-20T00:00:00Z" } } },
      "discounts/exp": { code: "OLD10", isActive: true, expiryDate: "2026-12-01" },
      "discounts/live": { code: "LIVE10", isActive: true, expiryDate: "2027-01-10" },
      "discounts/mine": { code: "CUST10", isActive: true, expiryDate: "2026-12-01", madeFor: "cust-1" },
    });
    actions = createShopActions({ db, deleted: () => null, now });
    routines = createShopRoutines({ db, actions, notices: createShopNotices({ db, now }).list, now });
    for (const r of ["below-cost", "broken-links", "expired-codes"]) {
      for (let i = 0; i < 10; i += 1) {
        const c = await actions.propose({ action: "product.update", items: [{ productId: "mug", set: { price: 21 + i } }] }, "", { routine: r });
        await actions.apply(c.id, "owner");
      }
      await routines.set({ id: r, level: "do" });
    }
    await run();
    expect(db.docs["books/mug"].data.isOnSale).toBe(false);
    expect(db.docs["redirects/1"].data.items).toEqual([{ from: "/old-mug", to: "/books/mug" }]);
    expect(db.docs["discounts/exp"].data.isActive).toBe(false);
    expect(db.docs["discounts/live"].data.isActive).toBe(true);
    expect(db.docs["discounts/mine"].data.isActive).toBe(true);
    const state = await routines.list();
    expect(state.lastRun).toMatchObject({ day: "2026-12-22", done: 3, emailed: true });
    expect((await level("broken-links")).lastRun.status).toBe("done");

    // Undo each routine change cleanly
    for (const c of (await actions.list()).filter((x) => x.status === "done" && ["sale.end", "redirect.add", "discount.disable_expired"].includes(x.action))) {
      await actions.undo(c.id, "owner");
    }
    expect(db.docs["books/mug"].data.isOnSale).toBe(true);
    expect(db.docs["discounts/exp"].data.isActive).toBe(true);
    expect(db.docs["redirects/1"].data.items).toBeFalsy();
  });

  it("previews with zero writes, zero emails, and zero AI writer calls", async () => {
    db = fakeDb({
      "books/mug": { title: "Mug", description: "<p>A stoneware mug.</p>", retailPrice: 20, status: "published" },
      "helperSearch/missed": { pages: { old: { path: "/ancient", times: 5, last: "2025-01-01T00:00:00Z" } } },
    });
    actions = createShopActions({ db, deleted: () => null, now });
    let writerCalled = 0;
    routines = createShopRoutines({ db, actions, notices: createShopNotices({ db, now }).list, writers: { "search-look": async () => { writerCalled += 1; return null; } }, now });
    await yes(10);
    await routines.set({ id: "search-words", level: "do" });
    const before = JSON.stringify(db.docs);
    const dry = await routines.preview();
    expect(JSON.stringify(db.docs)).toBe(before);
    expect(mail).toEqual([]);
    expect(writerCalled).toBe(0);
    expect(dry.wouldDo).toHaveLength(1);
    expect(dry.wouldDo[0].routine).toBe("search-words");
    expect(dry.budgetLeft).toBe(19);
  });

  it("honours pausedUntil snooze inclusively and resumes after expiry or clear", async () => {
    await yes(10);
    await routines.set({ id: "search-words", level: "do", pausedUntil: "2026-12-25" });
    await expect(routines.set({ pausedUntil: "2026-12-01" })).rejects.toThrow("between today and 90 days");
    await expect(routines.set({ pausedUntil: "2026-02-30" })).rejects.toThrow("between today and 90 days");

    const dry = await routines.preview();
    expect(dry.pausedUntil).toBe("2026-12-25");
    expect(dry.wouldDo).toEqual([]);
    expect(dry.budgetLeft).toBe(20);

    await run();
    day("2026-12-25"); await run();
    expect(db.docs["books/mug"].data.metaDescription).toBeUndefined();
    expect(mail).toEqual([]);

    day("2026-12-26");
    expect((await routines.list()).pausedUntil).toBe("");
    await run();
    expect(db.docs["books/mug"].data.metaDescription).toBe("A wheel-thrown stoneware mug.");
  });
});
