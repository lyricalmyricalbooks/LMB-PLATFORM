// Offline deterministic multi-turn Helper replay & regression harness (F12).
// Exercises decide() -> shopLookups -> shopActions -> shopJobs -> shopRules -> shopGoals ->
// shopApprovals -> shopMisses -> shopActivity -> shopNotices -> shopRoutines -> appRequests
// strictly against fakeDb and scripted ask stubs at $0 AI cost.
import { beforeEach, describe, expect, it } from "vitest";
import { applyAppRequest } from "./appRequests.js";
import { createShopActions } from "./shopActions.js";
import { createShopActivity } from "./shopActivity.js";
import { createShopApprovals, metricsOf, metricsOfJob } from "./shopApprovals.js";
import { decide, readBefore, shopForAsk } from "./shopAsk.js";
import { createShopGoals } from "./shopGoals.js";
import { createShopJobs } from "./shopJobs.js";
import { createShopLookups } from "./shopLookups.js";
import { createShopMisses } from "./shopMisses.js";
import { createShopNotices } from "./shopNotices.js";
import { createShopRoutines } from "./shopRoutines.js";
import { createShopRules } from "./shopRules.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

class DeleteTransform {}

const PII_SECRETS = ["Jane Doe", "jane.doe@example.com", "555-234-5678", "42 Harbour Lane", "H2X 1Y4"];

function baseSeed() {
  return {
    "books/mug": { title: "Moss mug", slug: "moss-mug", status: "published", retailPrice: 20, trackInventory: true, stockLevel: 15, description: "A stoneware mug glazed in moss green.", createdAt: "2026-08-01T12:00:00Z" },
    "books/vase": { title: "Bud vase", slug: "bud-vase", status: "published", retailPrice: 30, trackInventory: true, stockLevel: 12, description: "A small wheel-thrown vase.", createdAt: "2026-08-01T12:00:00Z" },
    "books/bowl": { title: "Studio bowl", slug: "studio-bowl", status: "published", retailPrice: 40, trackInventory: true, stockLevel: 20, description: "A wide serving bowl.", createdAt: "2026-08-01T12:00:00Z" },
    "inventoryCosts/mug": { costPrice: 12 },
    "inventoryCosts/vase": { costPrice: 10 },
    "orders/o1": {
      orderId: "LM-101", paymentStatus: "paid", status: "completed", total: 40, createdAt: "2026-11-20T12:00:00Z", paidAt: "2026-11-20T12:00:00Z",
      items: [{ id: "mug", title: "Moss mug", quantity: 2, price: 20 }],
      customer: { name: "Jane Doe", email: "jane.doe@example.com", phone: "555-234-5678", address: "42 Harbour Lane, H2X 1Y4" },
    },
    "customers/c1": { name: "Jane Doe", email: "jane.doe@example.com", phone: "555-234-5678", address: "42 Harbour Lane, H2X 1Y4" },
    "contactMessages/m1": { status: "new", name: "Jane Doe", email: "jane.doe@example.com", message: "Ship to 42 Harbour Lane H2X 1Y4 please call 555-234-5678", createdAt: "2026-11-21T12:00:00Z" },
    "reviews/r1": { bookId: "mug", name: "Jane Doe", email: "jane.doe@example.com", body: "Love it - Jane Doe", rating: 5, status: "approved" },
    "linkPageStats/2026-11-21": { day: "2026-11-21", visits: 18, taps: 6, cards: { top: 4 }, places: { instagram: 12 } },
  };
}

function createReplayHarness({ seed = baseSeed(), startDate = "2026-11-22", role = "owner" } = {}) {
  let clock = new Date(`${startDate}T15:00:00Z`);
  const now = () => clock;
  const setDay = (date) => { clock = new Date(`${date}T15:00:00Z`); };
  const advanceDays = (n) => { clock = new Date(clock.getTime() + n * 86400000); };

  const db = fakeDb(seed);
  const actions = createShopActions({ db, deleted: () => new DeleteTransform(), now });
  const jobs = createShopJobs({ db, actions, now });
  const rules = createShopRules({ db });
  const goals = createShopGoals({ db, now });
  const approvals = createShopApprovals({ db });
  const lookups = createShopLookups({ db, now });
  const activity = createShopActivity({ db, now });
  const notices = createShopNotices({ db, now });
  const missesSent = [];
  const misses = createShopMisses({ db, send: async (m) => { missesSent.push(m); return { ok: true }; }, now });
  const mail = [];
  const routines = createShopRoutines({ db, actions, notices: notices.list, now });
  const sendMail = async (m) => { mail.push(m); };

  const before = [];
  const prompts = [];

  const scriptedAsk = (responses) => {
    const queue = Array.isArray(responses) ? [...responses] : [];
    return async (request, options = {}) => {
      prompts.push({ request, options });
      const body = typeof responses === "function" ? responses(request, options) : queue.shift();
      if (!body) throw new Error("Replay harness ran out of scripted ask responses.");
      return { ok: true, proven: true, model: "replay-stub", data: { candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] } };
    };
  };

  async function turn(words, { askResponses, parts = null, waiting = [], turnRole = role } = {}) {
    const ask = scriptedAsk(askResponses);
    const guard = await approvals.guard(turnRole);
    const marked = (plan) => ({ ...plan, needsOwner: guard.needsOwner(plan.kinds, plan.steps ? metricsOfJob(plan) : metricsOf(plan)) });
    const shop = await shopForAsk(db, [words, ...before.map((t) => t.asked)].join(" "), now());
    const got = await decide({
      words,
      before: readBefore(before),
      parts,
      shop,
      now: now(),
      ask,
      look: lookups.run,
      plan: async (read, origin) => {
        if (read.rules) return { remember: await rules.check(read.rules) };
        if (read.job) {
          const goal = read.job.goal ? await goals.check(read.job.goal) : undefined;
          return { job: marked(await jobs.propose({ ...read.job, goal }, `${turnRole}@example.com`, origin)) };
        }
        if (read.open) {
          const opened = await actions.open(read.open);
          return { open: opened.finish ? { ...opened, finish: marked(opened.finish) } : opened };
        }
        const change = marked(await actions.propose(read.request, `${turnRole}@example.com`, { origin }));
        return { change, replaced: await actions.replace(waiting, change.id), say: "" };
      },
    });
    const summary = got.say || got.change?.summary || got.job?.title || got.open?.title || "";
    before.push({ asked: words, got: summary });
    return got;
  }

  function assertNoPiiInPrompts(secrets = PII_SECRETS) {
    const dump = JSON.stringify(prompts).toLowerCase();
    for (const s of secrets) {
      expect(dump, `PII "${s}" leaked into AI prompt`).not.toContain(s.toLowerCase());
    }
  }

  return { db, actions, jobs, rules, goals, approvals, lookups, activity, notices, misses, missesSent, routines, mail, sendMail, prompts, setDay, advanceDays, turn, assertNoPiiInPrompts, now };
}

beforeEach(resetClock);

describe("offline deterministic Helper replay suite (F12 — 22 transcripts, $0 AI cost)", () => {
  it("T01: product price update -> apply -> undo", async () => {
    const h = createReplayHarness();
    const res = await h.turn("Change Moss mug to $25", { askResponses: [{ kind: "update", changes: [{ productId: "mug", field: "price", value: "25" }] }] });
    await h.actions.apply(res.change.id, "owner@example.com");
    expect(h.db.docs["books/mug"].data.retailPrice).toBe(25);
    await h.actions.undo(res.change.id, "owner@example.com");
    expect(h.db.docs["books/mug"].data.retailPrice).toBe(20);
    h.assertNoPiiInPrompts();
  });

  it("T02: multi-turn correction replacing a waiting change", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Put Moss mug on sale 15% off", { askResponses: [{ kind: "sale_start", productIds: ["mug"], percentOff: "15" }] });
    const t2 = await h.turn("Make it 25% instead", { waiting: [t1.change.id], askResponses: [{ kind: "sale_start", productIds: ["mug"], percentOff: "25" }] });
    expect(t2.replaced).toEqual([t1.change.id]);
    expect(h.db.docs[`helperChanges/${t1.change.id}`].data.status).toBe("replaced");
    await h.actions.apply(t2.change.id, "owner@example.com");
    expect(h.db.docs["books/mug"].data.salePrice).toBe(15);
    h.assertNoPiiInPrompts();
  });

  it("T03: lookup (sales) -> grounded answer -> follow-up sale action", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("How were my sales last week?", {
      askResponses: [
        { kind: "look", looks: [{ what: "sales", from: "2026-11-15", to: "2026-11-22" }] },
        { kind: "answer", say: "You made $40 from 1 order between 2026-11-15 and 2026-11-22." },
      ],
    });
    expect(t1.say).toContain("$40");
    expect(t1.looked?.length).toBeGreaterThan(0);
    const t2 = await h.turn("Put Bud vase 10% off", { askResponses: [{ kind: "sale_start", productIds: ["vase"], percentOff: "10" }] });
    await h.actions.apply(t2.change.id, "owner@example.com");
    expect(h.db.docs["books/vase"].data.salePrice).toBe(27);
    h.assertNoPiiInPrompts();
  });

  it("T04: dual sequential lookups (codes then margins)", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Check codes", {
      askResponses: [
        { kind: "look", looks: [{ what: "codes", from: "2026-11-01", to: "2026-11-22" }] },
        { kind: "answer", say: "You have no discount codes yet." },
      ],
    });
    const t2 = await h.turn("Check margins", {
      askResponses: [
        { kind: "look", looks: [{ what: "margins" }] },
        { kind: "answer", say: "Moss mug costs $12 and sells for $20." },
      ],
    });
    expect(t1.looked?.length).toBe(1);
    expect(t2.looked?.length).toBe(1);
    h.assertNoPiiInPrompts();
  });

  it("T05: unfounded figure triggers second-opinion recovery or safe refusal", async () => {
    const h = createReplayHarness();
    const recovered = await h.turn("How much did I sell?", {
      askResponses: [
        { kind: "look", looks: [{ what: "sales", from: "2026-11-15", to: "2026-11-22" }] },
        { kind: "answer", say: "You made $999." },
        { kind: "answer", say: "You made $40 from 1 order." },
      ],
    });
    expect(recovered.say).toContain("$40");
    const refused = await h.turn("Repeat my sales", {
      askResponses: [
        { kind: "look", looks: [{ what: "sales", from: "2026-11-15", to: "2026-11-22" }] },
        { kind: "answer", say: "You made $999." },
        { kind: "answer", say: "You made $888." },
      ],
    });
    expect(refused.say).toMatch(/couldn't be sure|wasn't sure|couldn't verify|check/i);
    h.assertNoPiiInPrompts();
  });

  it("T06: clarification loop across two turns", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Raise the price", { askResponses: [{ kind: "answer", say: "Which product and what new price?" }] });
    expect(t1.say).toContain("Which product");
    const t2 = await h.turn("Moss mug to $24", { askResponses: [{ kind: "update", changes: [{ productId: "mug", field: "price", value: "24" }] }] });
    await h.actions.apply(t2.change.id, "owner@example.com");
    expect(h.db.docs["books/mug"].data.retailPrice).toBe(24);
  });

  it("T07: optimistic concurrency conflict refusal preserves external edit", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Set Moss mug to $25", { askResponses: [{ kind: "update", changes: [{ productId: "mug", field: "price", value: "25" }] }] });
    await h.db.collection("books").doc("mug").update({ retailPrice: 29 });
    await expect(h.actions.apply(t1.change.id, "owner@example.com")).rejects.toThrow("changed since");
    expect(h.db.docs["books/mug"].data.retailPrice).toBe(29);
  });

  it("T08: partial apply and selective undo", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Update mug and vase", { askResponses: [{ kind: "update", changes: [{ productId: "mug", field: "price", value: "22" }, { productId: "vase", field: "price", value: "35" }] }] });
    await h.db.collection("books").doc("mug").update({ retailPrice: 21 });
    const done = await h.actions.apply(t1.change.id, "owner@example.com");
    expect(done.status).toBe("partly");
    expect(h.db.docs["books/mug"].data.retailPrice).toBe(21);
    expect(h.db.docs["books/vase"].data.retailPrice).toBe(35);
    await h.actions.undo(t1.change.id, "owner@example.com");
    expect(h.db.docs["books/mug"].data.retailPrice).toBe(21);
    expect(h.db.docs["books/vase"].data.retailPrice).toBe(30);
  });

  it("T09: draft product lifecycle (create -> archive on undo)", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Add a draft Linen Apron for $45", { askResponses: [{ kind: "draft", name: "Linen Apron", price: "45", stock: "5" }] });
    const done = await h.actions.apply(t1.change.id, "owner@example.com");
    const madeId = `helper-${done.id}`;
    expect(h.db.docs[`books/${madeId}`].data.status).toBe("draft");
    await h.actions.undo(done.id, "owner@example.com");
    expect(h.db.docs[`books/${madeId}`].data.status).toBe("archived");
  });

  it("T10: discount code creation, duplicate refusal, and undo disables", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Make code AUTUMN10 for 10% off", { askResponses: [{ kind: "code", code: "AUTUMN10", codeType: "percentage", amount: "10" }] });
    const done = await h.actions.apply(t1.change.id, "owner@example.com");
    const dup = await h.turn("Make code AUTUMN10 again", { askResponses: () => ({ kind: "code", code: "AUTUMN10", codeType: "percentage", amount: "10" }) });
    expect(dup.say).toContain("already in use");
    await h.actions.undo(done.id, "owner@example.com");
    expect(h.db.docs[`discounts/helper-${done.id}`].data.isActive).toBe(false);
  });

  it("T11: owner memory rules enforcement", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Never put Bud vase on sale", { askResponses: [{ kind: "remember", rule: "never_sale", productIds: ["vase"] }] });
    await h.rules.add(t1.remember);
    const blocked = await h.turn("Put Bud vase 20% off", { askResponses: () => ({ kind: "sale_start", productIds: ["vase"], percentOff: "20" }) });
    expect(blocked.say).toContain("never to put Bud vase on sale");
  });

  it("T12: multi-step scheduled job across days + run() + undo()", async () => {
    const h = createReplayHarness();
    const t1 = await h.turn("Sale today, end in 3 days", {
      askResponses: [{
        kind: "job",
        name: "Flash sale",
        steps: [
          { date: "2026-11-22", kind: "sale_start", productIds: ["mug"], percentOff: "20" },
          { date: "2026-11-25", kind: "sale_end", productIds: ["mug"] },
        ],
      }],
    });
    await h.jobs.apply(t1.job.id, "owner@example.com");
    expect(h.db.docs["books/mug"].data.isOnSale).toBe(true);
    h.advanceDays(3);
    await h.jobs.run();
    expect(h.db.docs["books/mug"].data.isOnSale).toBe(false);
    expect((await h.jobs.list())[0].status).toBe("done");
    await h.jobs.undo(t1.job.id, "owner@example.com");
    expect(h.db.docs["books/mug"].data.isOnSale).toBeFalsy();
  });

  it("T13: multi-step job drift recovery (needs-you -> rescheduleStep -> retryStep / skipStep)", async () => {
    const h = createReplayHarness();
    const plan = await h.jobs.propose({
      title: "Two-step price move",
      steps: [
        { on: "2026-11-23", request: { action: "product.update", items: [{ productId: "mug", set: { price: 24 } }] } },
        { on: "2026-11-24", request: { action: "product.update", items: [{ productId: "vase", set: { price: 36 } }] } },
      ],
    }, "owner@example.com");
    await h.jobs.apply(plan.id, "owner@example.com");
    await h.db.collection("books").doc("mug").update({ retailPrice: 24 });
    h.setDay("2026-11-23");
    await h.jobs.run();
    expect((await h.jobs.list())[0].status).toBe("running");
    expect((await h.jobs.list())[0].steps[0].status).toBe("needs-you");

    await h.db.collection("books").doc("mug").update({ retailPrice: 22 });
    await h.jobs.rescheduleStep(plan.id, 1, "2026-11-26");
    await h.jobs.retryStep(plan.id, 0, "owner@example.com");
    expect(h.db.docs["books/mug"].data.retailPrice).toBe(24);
    await h.jobs.skipStep(plan.id, 1, "owner@example.com");
    expect((await h.jobs.list())[0].status).toBe("done");
  });

  it("T14: goal-based job + progress tracking", async () => {
    const h = createReplayHarness();
    const goal = await h.goals.check({ measure: "clear_stock", productIds: ["mug"], target: 5, by: "2026-12-20" });
    const plan = await h.jobs.propose({
      title: "Clear mugs",
      goal,
      steps: [{ on: "2026-11-22", request: { action: "sale.start", productIds: ["mug"], percentOff: 15 } }],
    }, "owner@example.com");
    await h.jobs.apply(plan.id, "owner@example.com");
    const active = await h.goals.active();
    expect(active).toHaveLength(1);
    expect(active[0]).toMatchObject({ current: 15, reached: false });
  });

  it("T15: team RBAC + numeric approval thresholds (F9)", async () => {
    const h = createReplayHarness();
    await h.approvals.update({ who: { sale: "team" }, limits: { maxSalePercent: 20, maxPriceDropPercent: 25, maxBatchProducts: 3 } });
    const staff = await h.approvals.guard("staff");
    const okSale = await h.actions.propose({ action: "sale.start", productIds: ["mug"], percentOff: 15 });
    await h.actions.apply(okSale.id, "staff@example.com", staff.check);
    const bigSale = await h.actions.propose({ action: "sale.start", productIds: ["vase"], percentOff: 35 });
    expect(staff.needsOwner(["sale"], metricsOf(bigSale))).toBe(true);
    await expect(h.actions.apply(bigSale.id, "staff@example.com", staff.check)).rejects.toThrow("Only the owner");
    const owner = await h.approvals.guard("owner");
    await h.actions.apply(bigSale.id, "owner@example.com", owner.check);
    expect(h.db.docs["books/vase"].data.isOnSale).toBe(true);
  });

  it("T16: feature-switch refusal leaves DB unchanged", async () => {
    const h = createReplayHarness({ seed: { ...baseSeed(), "platform/features": { off: ["linkpage", "discounts"] } } });
    await expect(h.actions.propose({ action: "linkpage.switch", on: "yes" })).rejects.toThrow("link page");
    await expect(h.actions.propose({ action: "discount.disable_expired", discountIds: ["d1"] })).rejects.toThrow("discount codes");
    expect(h.db.docs["settings/website"]).toBeUndefined();
  });

  it("T17: Link Page multi-turn flow + link_page lookup (F7)", async () => {
    const h = createReplayHarness();
    const s1 = await h.actions.propose({ action: "linkpage.switch", on: "yes" });
    await h.actions.apply(s1.id, "owner@example.com");
    const s2 = await h.actions.propose({ action: "linkpage.feature", product: "mug" });
    await h.actions.apply(s2.id, "owner@example.com");
    const lk = await h.lookups.run({ kind: "link_page", days: 7 });
    expect(lk.result).toMatchObject({ visits: 18, taps: 6, tapsByCard: { top: 4 }, places: { instagram: 12 } });
    await h.actions.undo(s2.id, "owner@example.com");
    expect(h.db.docs["settings/website"].data.linkPage.cards).toEqual([]);
  });

  it("T18: human-finished open card + finishStart/finishEnd idempotency", async () => {
    const h = createReplayHarness();
    const opened = await h.actions.open({ action: "order.refund", order: "LM-101" });
    expect(opened.finish).toBeTruthy();
    expect(JSON.stringify(opened)).not.toMatch(/Jane Doe|jane\.doe@example\.com|555-234-5678/);
    await h.actions.finishStart({ id: opened.finish.id, request: opened.finish.request, args: opened.finish.args, asked: "Refund LM-101" }, "owner@example.com");
    await expect(h.actions.finishStart({ id: opened.finish.id, request: opened.finish.request, args: opened.finish.args, asked: "Refund LM-101" }, "owner@example.com")).rejects.toThrow("already said yes");
    await h.actions.finishEnd({ id: opened.finish.id, status: "done" }, "owner@example.com");
    expect(h.db.docs[`helperChanges/${opened.finish.id}`].data.status).toBe("done");
  });

  it("T19: miss reporting scrubs customer PII while preserving dates", async () => {
    const h = createReplayHarness();
    await h.misses.report({
      asked: "Email Jane Doe jane.doe@example.com at 555-234-5678 near 42 Harbour Lane H2X 1Y4 on 2026-11-22",
      said: "Wrong answer mentioning jane.doe@example.com",
      want: "Just show count for 2026-11-22",
    });
    expect(h.missesSent).toHaveLength(1);
    const dumped = JSON.stringify(h.missesSent[0]);
    expect(dumped).not.toContain("jane.doe@example.com");
    expect(dumped).not.toContain("555-234-5678");
    expect(dumped).not.toContain("42 Harbour Lane");
    expect(dumped).toContain("2026-11-22");
  });

  it("T20: MCP v2 bridge (appRequests, F6) -> shopActivity outside filter (F10) -> apply rule.add", async () => {
    const h = createReplayHarness();
    await h.db.collection("appRequests").doc("r_rule").set({ op: "helper.propose_rule", appId: "ai1", appName: "Claude", input: { kind: "keep_stock", productId: "mug", minimum: 4 } });
    const ruleRes = await applyAppRequest(h.db, "r_rule", h.now());
    expect(ruleRes.status).toBe("done");
    const outside = await h.activity.list({ filter: "outside" });
    expect(outside.items.map((x) => x.id)).toContain(ruleRes.result.change.id);
    await h.actions.apply(ruleRes.result.change.id, "owner@example.com");
    await h.db.collection("appRequests").doc("r_ctx").set({ op: "helper.context", appId: "ai1", appName: "Claude", input: {} });
    const ctxRes = await applyAppRequest(h.db, "r_ctx", h.now());
    expect(ctxRes.result.rules[0]).toMatchObject({ kind: "keep_stock", target: "mug", minimum: 4 });
  });

  it("T21: proactive routine preview -> snooze -> resume -> auto-run (F11)", async () => {
    const h = createReplayHarness({
      seed: {
        ...baseSeed(),
        "books/mug": { ...baseSeed()["books/mug"], isOnSale: true, salePrice: 8 },
        "discounts/exp": { code: "OLD5", isActive: true, expiryDate: "2026-11-01" },
      },
    });
    for (const r of ["below-cost", "expired-codes"]) {
      for (let i = 0; i < 10; i += 1) {
        const c = await h.actions.propose({ action: "product.update", items: [{ productId: "bowl", set: { price: 41 + i } }] }, "", { routine: r });
        await h.actions.apply(c.id, "owner@example.com");
      }
      await h.routines.set({ id: r, level: "do" });
    }
    const snap = JSON.stringify(h.db.docs);
    const dry = await h.routines.preview();
    expect(JSON.stringify(h.db.docs)).toBe(snap);
    expect(dry.wouldDo.map((w) => w.routine)).toEqual(["below-cost", "expired-codes"]);

    await h.routines.set({ pausedUntil: "2026-11-24" });
    await h.routines.run(h.sendMail, {});
    expect(h.db.docs["discounts/exp"].data.isActive).toBe(true);
    h.setDay("2026-11-25");
    await h.routines.run(h.sendMail, {});
    expect(h.db.docs["books/mug"].data.isOnSale).toBe(false);
    expect(h.db.docs["discounts/exp"].data.isActive).toBe(false);
  });

  it("T22: dynamic part loading (look: more) + global zero-PII prompt invariant", async () => {
    const h = createReplayHarness();
    const res = await h.turn("Change marketing switch for review photos", {
      parts: ["website"],
      askResponses: [
        { kind: "look", looks: [{ what: "more", find: "marketing" }] },
        { kind: "do", action: "marketing.switch", args: [{ name: "what", value: "review_photos" }, { name: "on", value: "yes" }] },
      ],
    });
    expect(res.change.action).toBe("marketing.switch");
    h.assertNoPiiInPrompts();
  });
});
