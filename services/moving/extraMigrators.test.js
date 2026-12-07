import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  extractCollectionsFromProducts,
  normalizeDiscountsCsv,
  normalizeOrdersCsv,
} from "./extraMigrators.js";

describe("discounts, orders & collections migrators (M2 & M3)", () => {
  it("normalizes active percent/fixed discounts and skips expired or invalid rows", () => {
    const csv = [
      "Code,Discount Type,Value,Minimum Order,Usage Limit,Ends At,Status",
      "WELCOME10,percentage,10,25.00,100,2027-01-01T00:00:00Z,active",
      "SAVE5,fixed,5.00,0,,2027-01-01T00:00:00Z,active",
      "OLD20,percentage,20,0,,2025-01-01T00:00:00Z,active",
      "BAD150,percentage,150,0,,,active",
    ].join("\n");

    const res = normalizeDiscountsCsv(csv, { now: new Date("2026-12-06T00:00:00Z") });
    assert.equal(res.discounts.length, 2);
    assert.equal(res.discounts[0].kind, "percent");
    assert.equal(res.discounts[0].percentOff, 10);
    assert.equal(res.discounts[1].kind, "fixed");
    assert.equal(res.discounts[1].amountOffCents, 500);
    assert.equal(res.skipped.length, 2);
  });

  it("groups multi-line historical order exports cleanly", () => {
    const csv = [
      "Name,Email,Created At,Financial Status,Fulfillment Status,Currency,Subtotal,Shipping,Taxes,Total,Lineitem name,Lineitem quantity,Lineitem price,Lineitem sku",
      "#1001,reader@example.com,2026-11-01T10:00:00Z,paid,fulfilled,CAD,40.00,8.00,2.40,50.40,Winter Poems,1,24.00,WP-1",
      "#1001,reader@example.com,2026-11-01T10:00:00Z,paid,fulfilled,CAD,40.00,8.00,2.40,50.40,Monograph Zine,1,16.00,MZ-1",
    ].join("\n");

    const res = normalizeOrdersCsv(csv);
    assert.equal(res.orders.length, 1);
    assert.equal(res.orders[0].orderNumber, "#1001");
    assert.equal(res.orders[0].totalCents, 5040);
    assert.equal(res.orders[0].lineItems.length, 2);
  });

  it("extracts collections and builds category 301 redirects", () => {
    const res = extractCollectionsFromProducts([
      { handle: "winter-poems", title: "Winter Poems", type: "Poetry", tags: ["Risograph", "New"] },
      { handle: "paper-notes", title: "Paper Notes", type: "Poetry", tags: [] },
    ]);

    assert.equal(res.collections.length, 3);
    assert.deepEqual(res.collections[0].productHandles, ["winter-poems", "paper-notes"]);
    assert.ok(res.redirects.some((r) => r.from === "/collections/poetry" && r.to === "/collection/poetry" && r.status === 301));
    assert.ok(res.redirects.some((r) => r.from === "/product-category/risograph" && r.to === "/collection/risograph"));
  });
});
