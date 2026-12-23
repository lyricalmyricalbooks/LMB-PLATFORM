import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "./shopActions.js";
import { createShopJobs } from "./shopJobs.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

class DeleteTransform {}
let db, jobs, clock;
const at = (path) => db.docs[path]?.data;
const price = (on, value) => ({ on, request: { action: "product.update", items: [{ productId: "candle", set: { price: value } }] } });
const day = (date) => { clock = new Date(`${date}T15:00:00Z`); };

beforeEach(() => {
  resetClock(); day("2026-12-22");
  db = fakeDb({ "books/candle": { title: "Candle", retailPrice: 20, status: "published", trackInventory: true, stockLevel: 8 } });
  const actions = createShopActions({ db, deleted: () => new DeleteTransform(), now: () => clock });
  jobs = createShopJobs({ db, actions, now: () => clock });
});

describe("a job over several days", () => {
  it("shows every step and changes nothing until the yes, then makes each on its day", async () => {
    const plan = await jobs.propose({ title: "Holiday prices", steps: [price("2026-12-27", 18), price("", 25)] });
    expect(plan.steps.map((s) => [s.on, s.status, s.changes[0].to])).toEqual([["2026-12-22", "waiting", 25], ["2026-12-27", "waiting", 18]]);
    expect(at("books/candle").retailPrice).toBe(20);
    const running = await jobs.apply(plan.id);
    expect(running.steps.map((s) => s.status)).toEqual(["done", "waiting"]);
    expect(at("books/candle").retailPrice).toBe(25);
    day("2026-12-27");
    await jobs.run();
    expect(at("books/candle").retailPrice).toBe(18);
    expect((await jobs.list())[0].status).toBe("done");
    expect((await jobs.undo(plan.id)).status).toBe("undone");
    expect(at("books/candle").retailPrice).toBe(20);
  });

  it("shows a later step as it will be after the earlier ones", async () => {
    const plan = await jobs.propose({ steps: [price("2026-12-27", 20), price("", 25)] });
    expect(plan.steps.map((s) => [s.changes[0].from, s.changes[0].to])).toEqual([[20, 25], [25, 20]]);
    await jobs.apply(plan.id);
    day("2026-12-27");
    await jobs.run();
    expect(at("books/candle").retailPrice).toBe(20);
  });

  it("hands a step back when it would no longer do what was shown", async () => {
    const plan = await jobs.propose({ steps: [price("2026-12-27", 18)] });
    await jobs.apply(plan.id);
    await db.collection("books").doc("candle").update({ retailPrice: 18 });
    day("2026-12-27");
    await jobs.run();
    const [after] = await jobs.list();
    expect(after.steps[0]).toMatchObject({ status: "needs-you" });
    expect(after.status).toBe("done");
  });

  it("stops without touching what is already made", async () => {
    const plan = await jobs.propose({ steps: [price("", 25), price("2026-12-27", 18)] });
    await jobs.apply(plan.id);
    expect((await jobs.stop(plan.id)).steps.map((s) => s.status)).toEqual(["done", "stopped"]);
    day("2026-12-28");
    await jobs.run();
    expect(at("books/candle").retailPrice).toBe(25);
  });

  it("refuses the whole job when one step can't be made, or its day is past", async () => {
    await expect(jobs.propose({ steps: [price("", 20)] })).rejects.toThrow("Step 1: Nothing would change.");
    await expect(jobs.propose({ steps: [price("2026-12-01", 30)] })).rejects.toThrow("Step 1 needs a day");
    await expect(jobs.propose({ steps: [{ request: { action: "order.refund" } }] })).rejects.toThrow("You finish that one yourself");
    expect(await jobs.list()).toEqual([]);
  });
});
