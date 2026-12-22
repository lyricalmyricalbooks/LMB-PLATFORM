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
});
