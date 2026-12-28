import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "./shopActions.js";
import { createShopApprovals, metricsOf, metricsOfJob } from "./shopApprovals.js";
import { createShopJobs } from "./shopJobs.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const BANNED = JSON.parse(readFileSync(new URL("../../../plain-words/banned.json", import.meta.url), "utf8")).banned;
const checkPlain = (msg) => {
  for (const { word, pattern, flags } of BANNED) {
    expect(new RegExp(pattern, flags).test(msg), `banned word "${word}" in: ${msg}`).toBe(false);
  }
};

const NOW = new Date("2026-12-22T15:00:00Z");
let db, actions, approvals, jobs;

beforeEach(() => {
  resetClock();
  db = fakeDb({
    "books/mug": { title: "Mug", retailPrice: 20, status: "published", trackInventory: true, stockLevel: 10 },
    "books/vase": { title: "Vase", retailPrice: 40, status: "published", trackInventory: true, stockLevel: 5 },
    "books/bowl": { title: "Bowl", retailPrice: 30, status: "published", trackInventory: true, stockLevel: 8 },
    "books/shirt": { title: "Shirt", retailPrice: 32, status: "published", variants: [{ id: "m", name: "M", price: 32, stockLevel: 4 }] },
  });
  actions = createShopActions({ db, deleted: () => null, now: () => NOW });
  approvals = createShopApprovals({ db });
  jobs = createShopJobs({ db, actions, now: () => NOW });
});

describe("numeric approval guardrail thresholds (F9)", () => {
  it("defaults cleanly for fresh and legacy docs, saves/clears siblings, and validates bounds", async () => {
    expect(await approvals.limits()).toEqual({ maxSalePercent: null, maxPriceDropPercent: null, maxBatchProducts: null });
    await db.collection("helperApprovals").doc("main").set({ who: { price: "owner" } });
    expect(await approvals.limits()).toEqual({ maxSalePercent: null, maxPriceDropPercent: null, maxBatchProducts: null });

    await approvals.setLimits({ maxSalePercent: 25, maxBatchProducts: 5 });
    expect(await approvals.limits()).toEqual({ maxSalePercent: 25, maxPriceDropPercent: null, maxBatchProducts: 5 });
    await approvals.update({ kind: "sale", level: "team", limits: { maxPriceDropPercent: 15 } });
    expect(await approvals.limits()).toEqual({ maxSalePercent: 25, maxPriceDropPercent: 15, maxBatchProducts: 5 });
    await approvals.setLimits({ maxSalePercent: null, maxPriceDropPercent: "" });
    expect(await approvals.limits()).toEqual({ maxSalePercent: null, maxPriceDropPercent: null, maxBatchProducts: 5 });

    for (const bad of [{ maxSalePercent: 0 }, { maxSalePercent: 101 }, { maxSalePercent: -5 }, { maxSalePercent: "abc" }, { maxPriceDropPercent: 0 }, { maxPriceDropPercent: 105 }, { maxBatchProducts: 0 }, { maxBatchProducts: 1.5 }, { maxBatchProducts: 1001 }]) {
      let msg = "";
      try { await approvals.setLimits(bad); } catch (e) { msg = e.message; }
      expect(msg, JSON.stringify(bad)).not.toBe("");
      checkPlain(msg);
    }
  });

  it("enforces maxSalePercent on sales and percentage discount codes while letting fixed codes & owner pass", async () => {
    await approvals.update({ who: { sale: "team", code: "team" }, limits: { maxSalePercent: 25 } });
    const staff = await approvals.guard("staff");
    const owner = await approvals.guard("owner");

    const bigSale = await actions.propose({ action: "sale.start", productIds: ["mug"], percentOff: 30 });
    expect(staff.needsOwner(["sale"], metricsOf(bigSale))).toBe(true);
    let err = "";
    try { await actions.apply(bigSale.id, "staff@example.com", staff.check); } catch (e) { err = e.message; }
    expect(err).toMatch(/25%.*30%/);
    checkPlain(err);

    const exactSale = await actions.propose({ action: "sale.start", productIds: ["vase"], percentOff: 25 });
    expect(staff.needsOwner(["sale"], metricsOf(exactSale))).toBe(false);
    await actions.apply(exactSale.id, "staff@example.com", staff.check);

    const bigCode = await actions.propose({ action: "discount.create", code: "BIG30", type: "percentage", value: 30 });
    await expect(actions.apply(bigCode.id, "staff@example.com", staff.check)).rejects.toThrow("Only the owner");
    const fixedCode = await actions.propose({ action: "discount.create", code: "FIVE5", type: "fixed", value: 5 });
    await actions.apply(fixedCode.id, "staff@example.com", staff.check);

    await actions.apply(bigSale.id, "owner@example.com", owner.check);
    expect(db.docs["books/mug"].data.isOnSale).toBe(true);
  });

  it("enforces maxPriceDropPercent orthogonally to sales and ignores price increases", async () => {
    await approvals.update({ who: { price: "team", sale: "team" }, limits: { maxSalePercent: 30, maxPriceDropPercent: 15 } });
    const staff = await approvals.guard("staff");

    const drop25 = await actions.propose({ action: "product.update", items: [{ productId: "mug", set: { price: 15 } }] });
    let err = "";
    try { await actions.apply(drop25.id, "staff@example.com", staff.check); } catch (e) { err = e.message; }
    expect(err).toMatch(/15%.*25%/);
    checkPlain(err);

    const drop15 = await actions.propose({ action: "product.update", items: [{ productId: "mug", set: { price: 17 } }] });
    await actions.apply(drop15.id, "staff@example.com", staff.check);
    const raise = await actions.propose({ action: "product.update", items: [{ productId: "mug", set: { price: 40 } }] });
    await actions.apply(raise.id, "staff@example.com", staff.check);

    const variantDrop = await actions.propose({ action: "product.update", items: [{ productId: "shirt", variantId: "m", set: { price: 20 } }] });
    await expect(actions.apply(variantDrop.id, "staff@example.com", staff.check)).rejects.toThrow("Only the owner");

    const sale25 = await actions.propose({ action: "sale.start", productIds: ["vase"], percentOff: 25 });
    await actions.apply(sale25.id, "staff@example.com", staff.check);
    expect(db.docs["books/vase"].data.isOnSale).toBe(true);
  });

  it("enforces maxBatchProducts across deduplicated lines and multi-step jobs", async () => {
    await approvals.setLimits({ maxBatchProducts: 2 });
    const staff = await approvals.guard("staff");

    const batch3 = await actions.propose({
      action: "product.update",
      items: [
        { productId: "mug", set: { stock: 12 } },
        { productId: "vase", set: { stock: 6 } },
        { productId: "bowl", set: { stock: 9 } },
      ],
    });
    await expect(actions.apply(batch3.id, "staff@example.com", staff.check)).rejects.toThrow(/more than 2 products.*changes 3/);

    const batch2MultiField = await actions.propose({
      action: "product.update",
      items: [
        { productId: "mug", set: { stock: 12, price: 22 } },
        { productId: "vase", set: { stock: 6, price: 42 } },
      ],
    });
    await actions.apply(batch2MultiField.id, "staff@example.com", staff.check);

    const job3 = await jobs.propose({
      title: "Split batch",
      steps: [
        { on: "2026-12-22", request: { action: "product.update", items: [{ productId: "mug", set: { price: 23 } }, { productId: "vase", set: { price: 43 } }] } },
        { on: "2026-12-23", request: { action: "product.update", items: [{ productId: "bowl", set: { price: 33 } }] } },
      ],
    });
    expect(metricsOfJob(job3).batchProducts).toBe(3);
    await expect(jobs.apply(job3.id, "staff@example.com", staff.check)).rejects.toThrow("Only the owner");
  });

  it("reads limits transactionally inside apply() even after guard() was created", async () => {
    const staleStaff = await approvals.guard("staff");
    const sale20 = await actions.propose({ action: "sale.start", productIds: ["mug"], percentOff: 20 });
    await approvals.setLimits({ maxSalePercent: 15 });
    await expect(actions.apply(sale20.id, "staff@example.com", staleStaff.check)).rejects.toThrow(/15%.*20%/);
    expect(db.docs["books/mug"].data.isOnSale).toBeUndefined();
  });
});
