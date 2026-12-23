import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "./shopActions.js";
import { createShopGoals } from "./shopGoals.js";
import { createShopJobs } from "./shopJobs.js";
import { shopForAsk } from "./shopAsk.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

let db, goals, jobs, actions, clock;
const day = (date) => { clock = new Date(`${date}T15:00:00Z`); };
const sale = (percentOff, on = "") => ({ on, request: { action: "sale.start", productIds: ["towel"], percentOff } });
const CLEAR = { measure: "clear_stock", productIds: ["towel"], target: "", by: "2027-01-31" };
const start = async (asked, steps = []) => { const plan = await jobs.propose({ title: "Clear out the towels", steps, goal: await goals.check(asked) }); await jobs.apply(plan.id); return plan.id; };
const stock = (n) => db.collection("books").doc("towel").update({ stockLevel: n });

beforeEach(() => {
  resetClock(); day("2026-12-22");
  db = fakeDb({
    "books/towel": { title: "Tea towel", retailPrice: 20, status: "published", trackInventory: true, stockLevel: 40 },
    "books/poster": { title: "Poster", retailPrice: 20, status: "published", trackInventory: false },
  });
  const now = () => clock;
  actions = createShopActions({ db, deleted: () => null, now });
  goals = createShopGoals({ db, now });
  jobs = createShopJobs({ db, actions, now });
});

describe("a goal", () => {
  it("is shown with its aim and plan, and nothing is counted before the yes", async () => {
    // A sale that is there already by then is left out; the plan stands.
    expect((await jobs.propose({ title: "Clear", steps: [sale(15), sale(15, "2027-01-11")], goal: await goals.check(CLEAR) })).steps).toHaveLength(1);
    const plan = await jobs.propose({ title: "Clear out the towels", steps: [sale(15), sale(30, "2027-01-11")], goal: await goals.check(CLEAR) });
    expect(plan.goal).toEqual({ aim: "None left", by: "2027-01-31", start: 40, active: false });
    expect(plan.steps.map((s) => s.on)).toEqual(["2026-12-22", "2027-01-11"]);
    expect(await goals.active()).toEqual([]);
    expect((await jobs.apply(plan.id)).goal.active).toBe(true);
    expect(db.docs["books/towel"].data.salePrice).toBe(17);
    day("2027-01-11"); await jobs.run();
    expect(db.docs["books/towel"].data.salePrice).toBe(14);
  });

  it("refuses what couldn't be counted or reached", async () => {
    for (const asked of [{ ...CLEAR, by: "2026-12-22" }, { ...CLEAR, by: "soon" }, { ...CLEAR, by: "2029-01-01" }, { ...CLEAR, productIds: [] }, { ...CLEAR, productIds: ["nope"] }, { ...CLEAR, productIds: ["../x"] }, { ...CLEAR, productIds: ["poster"] }, { ...CLEAR, target: 40 }, { measure: "sell", target: "", by: "2027-01-31" }, { measure: "orders", productIds: ["towel"], target: 4, by: "2027-01-31" }, { measure: "fame", by: "2027-01-31" }]) {
      await expect(goals.check(asked), JSON.stringify(asked)).rejects.toThrow();
    }
  });

  it("reports each week, and offers a bigger sale when it falls behind", async () => {
    const id = await start(CLEAR);
    expect(await goals.notices()).toEqual([]);
    day("2027-01-05"); await stock(20);
    expect(await goals.notices()).toEqual([{ id: `goal-${id}-w2`, title: "Clear out the towels", why: "20 left of 40, on track. 26 days to go.", done: true }]);
    await stock(35);
    const [behind] = await goals.notices();
    expect(behind).toMatchObject({ why: "35 left of 40, behind where it should be. 26 days to go.", prepareLabel: "See a 20% sale" });
    const plan = await actions.propose(behind.prepare);
    await actions.apply(plan.id);
    expect((await goals.notices())[0].prepareLabel).toBe("See a 30% sale");
  });

  it("says when it is reached or over, then is put away", async () => {
    const id = await start(CLEAR);
    await stock(0);
    expect((await goals.notices())[0]).toMatchObject({ id: `goal-${id}-end`, title: "Goal reached: Clear out the towels", done: true });
    await stock(6); day("2027-02-03");
    expect((await goals.notices())[0]).toMatchObject({ title: "Goal ended: Clear out the towels", why: "It got to 6 left of 40 by January 31." });
    day("2027-02-20");
    expect(await goals.notices()).toEqual([]);
    expect(db.docs[`helperJobs/${id}`].data.goal.active).toBe(false);
  });

  it("counts money and orders from the day of the yes, and asks for a plan when behind", async () => {
    await db.collection("orders").doc("old").set({ paymentStatus: "paid", createdAt: "2026-12-20T15:00:00.000Z", total: 900, items: [] });
    await start({ measure: "earn", target: "1000", by: "2027-01-31" });
    await db.collection("orders").doc("a").set({ paymentStatus: "paid", createdAt: "2026-12-28T15:00:00.000Z", total: 80, items: [], customer: { name: "Ada" } });
    day("2027-01-05");
    const [item] = await goals.notices();
    expect(item.why).toContain("$80 of $1,000, behind");
    expect(item.asks).toContain("Clear out the towels");
    const shop = await shopForAsk(db, "", clock);
    expect(shop.goals).toEqual([{ goal: "Clear out the towels", aim: "$1,000 in sales", by: "2027-01-31", soFar: "$80 of $1,000", daysLeft: 26, behind: true }]);
  });

  it("stops being counted when it is stopped or undone", async () => {
    const id = await start(CLEAR);
    expect((await jobs.stop(id)).goal.active).toBe(false);
    expect(await goals.active()).toEqual([]);
    const other = await start(CLEAR, [sale(15)]);
    await jobs.undo(other);
    expect(await goals.active()).toEqual([]);
    expect(db.docs["books/towel"].data.isOnSale).toBeFalsy();
  });
});
