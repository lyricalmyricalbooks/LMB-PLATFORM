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
    expect(after.status).toBe("needs-you");
  });

  it("keeps job running while future steps wait, then moves to needs-you when none wait", async () => {
    const plan = await jobs.propose({ steps: [price("2026-12-22", 25), price("2026-12-27", 18)] });
    await db.collection("helperJobs").doc(plan.id).update({ status: "running" });
    await db.collection("books").doc("candle").update({ retailPrice: 25 });
    await jobs.run();
    let [after] = await jobs.list();
    expect(after.steps.map((s) => s.status)).toEqual(["needs-you", "waiting"]);
    expect(after.status).toBe("running");
    day("2026-12-27");
    await jobs.run();
    [after] = await jobs.list();
    expect(after.steps.map((s) => s.status)).toEqual(["needs-you", "done"]);
    expect(after.status).toBe("needs-you");
  });

  it("retries a needs-you step cleanly, supports undo, and enforces approvals guard on retry", async () => {
    const plan = await jobs.propose({ steps: [price("2026-12-27", 18)] });
    await jobs.apply(plan.id);
    // Setting to target price 18 causes step 0's propose() to throw NOTHING -> needs-you
    await db.collection("books").doc("candle").update({ retailPrice: 18 });
    day("2026-12-27");
    await jobs.run();
    expect((await jobs.list())[0].status).toBe("needs-you");

    // Change to 22 so retry can propose a real change (22 -> 18)
    await db.collection("books").doc("candle").update({ retailPrice: 22 });

    // Staff blocked by guard reverts step cleanly without orphan helperChanges
    const { Refused } = await import("./shopActions.js");
    const refuseGuard = () => { throw new Refused("Only the owner can say yes to this (prices)."); };
    await expect(jobs.retryStep(plan.id, 0, "staff@example.com", refuseGuard)).rejects.toThrow("Only the owner");
    expect((await jobs.list())[0].steps[0].status).toBe("needs-you");
    expect(Object.keys(db.docs).filter((p) => p.startsWith("helperChanges/") && db.docs[p].data.status === "proposed")).toEqual([]);

    // Invalid indices rejected while job is still active
    await expect(jobs.retryStep(plan.id, -1)).rejects.toThrow("step isn't in this job");
    await expect(jobs.retryStep(plan.id, null)).rejects.toThrow("step isn't in this job");

    // Owner retry succeeds and updates job to done; undo restores drifted price 22
    const retried = await jobs.retryStep(plan.id, 0, "owner@example.com");
    expect(retried.job.status).toBe("done");
    expect(retried.job.steps[0].status).toBe("done");
    expect(at("books/candle").retailPrice).toBe(18);
    await jobs.undo(plan.id, "owner@example.com");
    expect(at("books/candle").retailPrice).toBe(22);

    // Non-running job rejected
    await expect(jobs.retryStep(plan.id, 0)).rejects.toThrow("isn't running");
  });

  it("reverts to needs-you if retryStep propose fails (e.g. nothing would change)", async () => {
    const plan = await jobs.propose({ steps: [price("2026-12-27", 18)] });
    await jobs.apply(plan.id);
    await db.collection("books").doc("candle").update({ retailPrice: 18 });
    day("2026-12-27");
    await jobs.run();
    await expect(jobs.retryStep(plan.id, 0, "owner@example.com")).rejects.toThrow("Nothing would change");
    expect((await jobs.list())[0].steps[0].status).toBe("needs-you");
    expect((await jobs.list())[0].status).toBe("needs-you");
  });

  it("skips a needs-you or waiting step and ignores skipped steps on undo", async () => {
    const plan = await jobs.propose({ steps: [price("2026-12-22", 25), price("2026-12-27", 18)] });
    await jobs.apply(plan.id);
    await expect(jobs.skipStep(plan.id, 0)).rejects.toThrow("Only a waiting step");
    const afterSkip = await jobs.skipStep(plan.id, 1, "owner@example.com");
    expect(afterSkip.steps.map((s) => s.status)).toEqual(["done", "skipped"]);
    expect(afterSkip.status).toBe("done");
    await jobs.undo(plan.id, "owner@example.com");
    expect(at("books/candle").retailPrice).toBe(20);
  });

  it("reschedules waiting and needs-you steps within 90 days and stops needs-you jobs", async () => {
    const plan = await jobs.propose({ steps: [price("2026-12-27", 18)] });
    await jobs.apply(plan.id);
    await expect(jobs.rescheduleStep(plan.id, 0, "2026-12-01")).rejects.toThrow("between today and 90 days");
    await expect(jobs.rescheduleStep(plan.id, 0, "2026-02-31")).rejects.toThrow("between today and 90 days");
    const moved = await jobs.rescheduleStep(plan.id, 0, "2026-12-30");
    expect(moved.steps[0]).toMatchObject({ on: "2026-12-30", status: "waiting" });
    day("2026-12-28"); await jobs.run();
    expect(at("books/candle").retailPrice).toBe(20);
    day("2026-12-30"); await jobs.run();
    expect(at("books/candle").retailPrice).toBe(18);

    const plan2 = await jobs.propose({ steps: [price("2026-12-31", 15)] });
    await jobs.apply(plan2.id);
    await db.collection("books").doc("candle").update({ retailPrice: 15 });
    day("2026-12-31"); await jobs.run();
    expect((await jobs.stop(plan2.id)).status).toBe("stopped");
    expect((await jobs.stop(plan2.id)).steps[0].status).toBe("stopped");
  });

  it("paginates run() beyond 20 running jobs (both all-due and 20-future + 5-due)", async () => {
    const seed = {};
    for (let i = 0; i < 25; i += 1) {
      seed[`books/p${i}`] = { title: `Item ${i}`, retailPrice: 20, status: "published", trackInventory: true, stockLevel: 5 };
    }
    const bigDb = fakeDb(seed);
    const bigActions = createShopActions({ db: bigDb, deleted: () => new DeleteTransform(), now: () => clock });
    const bigJobs = createShopJobs({ db: bigDb, actions: bigActions, now: () => clock });
    for (let i = 0; i < 25; i += 1) {
      const p = await bigJobs.propose({ steps: [{ on: "2026-12-25", request: { action: "product.update", items: [{ productId: `p${i}`, set: { price: 30 } }] } }] });
      await bigJobs.apply(p.id);
    }
    let allowedCalls = 0;
    day("2026-12-25");
    await bigJobs.run(async () => { allowedCalls += 1; return true; });
    expect(allowedCalls).toBe(1);
    for (let i = 0; i < 25; i += 1) expect(bigDb.docs[`books/p${i}`].data.retailPrice).toBe(30);

    // Mix: first 20 IDs stay future-dated "running", last 5 due today
    const mixSeed = {};
    for (let i = 0; i < 25; i += 1) {
      mixSeed[`books/m${i}`] = { title: `Mix ${i}`, retailPrice: 10, status: "published" };
    }
    const mixDb = fakeDb(mixSeed);
    const mixActions = createShopActions({ db: mixDb, deleted: () => new DeleteTransform(), now: () => clock });
    const mixJobs = createShopJobs({ db: mixDb, actions: mixActions, now: () => clock });
    for (let i = 0; i < 25; i += 1) {
      const on = i < 20 ? "2027-01-10" : "2026-12-25";
      const p = await mixJobs.propose({ steps: [{ on, request: { action: "product.update", items: [{ productId: `m${i}`, set: { price: 15 } }] } }] });
      await mixJobs.apply(p.id);
    }
    await mixJobs.run();
    for (let i = 0; i < 20; i += 1) expect(mixDb.docs[`books/m${i}`].data.retailPrice).toBe(10);
    for (let i = 20; i < 25; i += 1) expect(mixDb.docs[`books/m${i}`].data.retailPrice).toBe(15);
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
