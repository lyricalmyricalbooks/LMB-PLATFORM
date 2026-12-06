import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { handleSubscriptionRenewal, stripeRecurringFor } = require("./productSubscriptions");

describe("productSubscriptions functions", () => {
  it("maps intervals and creates renewal order while decrementing stock", async () => {
    expect(stripeRecurringFor("2w")).toEqual({ interval: "week", interval_count: 2 });
    const updates = [];
    const added = [];
    const db = {
      collection: (name) => {
        if (name === "orders") {
          return {
            where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }) }),
            add: async (doc) => { added.push(doc); return { id: "ord_ren_1" }; },
          };
        }
        return {
          doc: (id) => ({ id }),
        };
      },
      runTransaction: async (fn) =>
        fn({
          get: async () => ({ exists: true, data: () => ({ title: "Coffee Beans", retailPrice: 20, stockLevel: 5, subscription: { enabled: true, intervals: ["1m"], discountPercent: 10 } }) }),
          update: vi.fn((ref, patch) => updates.push({ id: ref.id, patch })),
        }),
    };

    const res = await handleSubscriptionRenewal({
      db,
      subscriptionId: "sub_1",
      invoiceId: "in_1",
      customerEmail: "buyer@example.com",
      items: [{ productId: "b1", quantity: 2, interval: "1m" }],
    });
    expect(res.created).toBe(true);
    expect(res.shortItems).toEqual([]);
    expect(updates[0].patch.stockLevel).toBe(3);
    expect(added[0].total).toBe(36);
    expect(added[0].status).toBe("processing");
  });
});
