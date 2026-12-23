import { beforeEach, describe, expect, it } from "vitest";
import { decide } from "./shopAsk.js";
import { Refused, createShopActions } from "./shopActions.js";
import { createShopActivity } from "./shopActivity.js";
import { createShopApprovals } from "./shopApprovals.js";
import { createShopJobs } from "./shopJobs.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const NOW = new Date("2026-12-22T15:00:00Z");
const shop = { products: [], codes: [] };
const sale = (percentOff) => ({ kind: "sale_start", productIds: ["candle"], percentOff });
const says = (body, over = {}) => ({ ok: true, model: "one", proven: true, data: { candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }, ...over });
let db, actions, jobs, asked;
beforeEach(() => {
  resetClock();
  db = fakeDb({ "books/candle": { title: "Candle", retailPrice: 20, status: "published", trackInventory: true, stockLevel: 8 } });
  actions = createShopActions({ db, deleted: () => null, now: () => NOW });
  jobs = createShopJobs({ db, actions, now: () => NOW });
  asked = [];
});
/** Answers in turn: the first model, then the backup. */
const run = (words, ...answers) => decide({
  words, shop, now: NOW,
  ask: async (_request, { second = false } = {}) => { asked.push(second); return answers[asked.length - 1]; },
  plan: async (read, origin) => ({ change: await actions.propose(read.request, "owner@example.com", { origin }) }),
});
const planned = () => Object.keys(db.docs).filter((path) => path.startsWith("helperChanges/")).length;

describe("a second opinion", () => {
  it("isn't asked for when the first answer holds up", async () => {
    const { change } = await run("Candle 20% off", says(sale("20")));
    expect(change.summary).toBe("Put 1 product on sale, 20% off");
    expect(asked).toEqual([false]);
  });

  it("is asked for an unreadable answer, a lost number and a plan that can't be made, and leaves one plan", async () => {
    for (const bad of [{ kind: "sale_start", productIds: [] }, sale(""), sale("25"), { ...sale("20"), productIds: ["nothing"] }]) {
      asked = [];
      const before = planned();
      const { change } = await run("Candle 20% off", says(bad), says(sale("20"), { model: "two" }));
      expect(asked).toEqual([false, true]);
      expect(change.changes.find((c) => c.field === "salePrice").to).toBe(16);
      expect(planned()).toBe(before + 1);
      expect(db.docs[`helperChanges/${change.id}`].data).toMatchObject({ asked: "Candle 20% off", model: "two", secondOpinion: true });
    }
  });

  it("believes two models that agree a number wasn't the discount", async () => {
    const { change } = await run("Make the 100% cotton candle 20% off", says(sale("20")), says(sale("20")));
    expect(change).toBeTruthy();
  });

  it("never plans a change from a model that hasn't passed the test, but still answers questions", async () => {
    expect((await run("Candle 20% off", says(sale("20"), { proven: false }), { ok: false, code: "busy" })).say).toMatch(/can't prepare changes/);
    asked = [];
    expect((await run("Candle 20% off", says(sale("20"), { proven: false }), says(sale("20"), { proven: false }))).say).toMatch(/can't prepare changes/);
    expect(planned()).toBe(0);
    asked = [];
    expect(await run("How many are left?", says({ kind: "answer", say: "8 left." }, { proven: false }))).toEqual({ say: "8 left.", looked: ["your products and recent orders"] });
    expect(asked).toEqual([false]);
  });

  it("passes on a helper that couldn't answer, and a refusal both models ran into", async () => {
    expect((await run("Candle 20% off", { ok: false, code: "limit", message: "Used up." })).failed.message).toBe("Used up.");
    asked = [];
    const gone = says({ ...sale("20"), productIds: ["nothing"] });
    expect((await run("Lamp 20% off", gone, gone)).say).toBe("There's no such product.");
  });
});

describe("who may say yes", () => {
  const price = { action: "product.update", items: [{ productId: "candle", set: { price: 25 } }] };
  it("holds what the owner kept for themselves, in single changes and in jobs, and lets the rest through", async () => {
    const approvals = createShopApprovals({ db, refuse: (m) => { throw new Refused(m); } });
    expect((await approvals.list()).every((a) => a.who === "team")).toBe(true);
    await approvals.set({ price: "owner", nonsense: "owner", stock: "everyone" });
    expect((await approvals.list()).filter((a) => a.who === "owner").map((a) => a.id)).toEqual(["price"]);
    const staff = await approvals.guard("staff"), owner = await approvals.guard("owner");
    const change = await actions.propose(price);
    expect([staff.needsOwner(change.kinds), owner.needsOwner(change.kinds)]).toEqual([true, false]);
    await expect(actions.apply(change.id, "staff@example.com", staff.check)).rejects.toThrow("Only the owner");
    const job = await jobs.propose({ steps: [{ on: "", request: { action: "product.update", items: [{ productId: "candle", set: { stock: 3 } }] } }, { on: "2026-12-27", request: price }] });
    await expect(jobs.apply(job.id, "staff@example.com", staff.check)).rejects.toThrow("Only the owner");
    expect(db.docs["books/candle"].data).toMatchObject({ retailPrice: 20, stockLevel: 8 });
    await actions.apply(change.id, "owner@example.com", owner.check);
    expect(db.docs["books/candle"].data.retailPrice).toBe(25);
  });
});

describe("the activity list", () => {
  it("says who asked, who said yes and what became of it, with a job's own steps inside the job", async () => {
    const clock = { at: NOW.getTime() };
    const now = () => new Date((clock.at += 1000));
    actions = createShopActions({ db, deleted: () => null, now });
    jobs = createShopJobs({ db, actions, now });
    const { change } = await run("Candle 20% off", says(sale("20")));
    await actions.apply(change.id, "owner@example.com");
    await actions.undo(change.id, "staff@example.com");
    const job = await jobs.propose({ title: "Restock", steps: [{ on: "", request: { action: "product.update", items: [{ productId: "candle", set: { stock: 3 } }] } }] }, "staff@example.com", { asked: "Set the candle to 3" });
    await jobs.apply(job.id, "owner@example.com");
    const { activity: items, more } = await createShopActivity({ db, now }).list();
    expect(items.map((i) => [i.type, i.asked, i.approvedBy, i.undoneBy, i.status])).toEqual([
      ["job", "Set the candle to 3", "owner@example.com", "", "done"],
      ["change", "Candle 20% off", "owner@example.com", "staff@example.com", "undone"],
    ]);
    expect(items[1].model).toBe("one");
    expect(more).toBe("");
    clock.at += 9 * 86400000;
    await actions.propose({ action: "sale.start", productIds: ["candle"], percentOff: 10 });
    clock.at += 9 * 86400000;
    expect((await createShopActivity({ db, now }).list()).activity[0].status).toBe("expired");
  });

  it("counts what waits for a yes, and says which kinds each change is", async () => {
    const activity = createShopActivity({ db, now: () => NOW });
    expect(await activity.waiting()).toBe(0);
    const { id } = await actions.propose({ action: "sale.start", productIds: ["candle"], percentOff: 10 }, "Claude", { origin: { outside: true } });
    await jobs.propose({ title: "Later", steps: [{ on: "2026-12-24", request: { action: "product.update", items: [{ productId: "candle", set: { stock: "3" } }] } }] }, "owner@example.com");
    expect(await activity.waiting()).toBe(2);
    expect(Object.fromEntries((await activity.list()).activity.map((i) => [i.type, i.kinds]))).toEqual({ change: ["sale"], job: ["stock"] });
    expect((await activity.list()).activity.find((i) => i.id === id)).toMatchObject({ outside: true, by: "Claude" });
    await actions.dismiss(id);
    expect(await activity.waiting()).toBe(1);
    expect(await createShopActivity({ db, now: () => new Date(NOW.getTime() + 9 * 86400000) }).waiting()).toBe(0);
  });

  it("goes back a page at a time without missing any", async () => {
    let t = NOW.getTime();
    actions = createShopActions({ db, deleted: () => null, now: () => new Date((t += 1000)) });
    for (let i = 0; i < 35; i += 1) await actions.propose({ action: "product.draft", title: `Draft ${i}`, price: 5 });
    const activity = createShopActivity({ db, now: () => new Date(t) });
    const first = await activity.list();
    const second = await activity.list({ before: first.more });
    expect(first.activity).toHaveLength(30);
    expect(second.activity.map((i) => i.summary).at(-1)).toContain("Draft 0");
    expect(second.activity).toHaveLength(5);
  });
});
