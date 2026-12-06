import { describe, it, expect } from "vitest";
import { createShopperDsr } from "./shopperDsr.js";

function makeDsrDb() {
  const cols = {
    customers: new Map([["ada@example.com", { name: "Ada", email: "ada@example.com" }]]),
    newsletter: new Map([["ada@example.com", { subscribedAt: "2026-01-01" }]]),
    "abandoned-carts": new Map([["active_ada@example.com", { items: [{ id: "b1" }] }]]),
    orders: new Map([["ORD-1", { total: 25, customer: { name: "Ada", email: "ada@example.com" } }]]),
    reviews: new Map([["REV-1", { authorName: "Ada", authorEmail: "ada@example.com", rating: 5 }]]),
  };

  const collection = (name) => {
    const store = cols[name] ?? new Map();
    return {
      doc: (id) => ({
        async get() { return { exists: store.has(id), data: () => store.get(id) }; },
        async set(data, opts) { store.set(id, opts?.merge && store.has(id) ? { ...store.get(id), ...data } : data); },
        async delete() { store.delete(id); },
      }),
      where(field, op, value) {
        return {
          async get() {
            const matched = [];
            for (const [id, data] of store) {
              const val = field.split(".").reduce((acc, k) => acc?.[k], data);
              if (op === "==" && val === value) matched.push({ id, data: () => data });
            }
            return { docs: matched };
          },
        };
      },
    };
  };

  return { collection, _cols: cols };
}

describe("shopperDsr", () => {
  it("exports shopper PII and erases/anonymizes PII while preserving order totals", async () => {
    const db = makeDsrDb();
    const dsr = createShopperDsr({ db });

    const exported = await dsr.exportShopperData("ADA@example.com");
    expect(exported.customer?.name).toBe("Ada");
    expect(exported.orders).toHaveLength(1);
    expect(exported.reviews).toHaveLength(1);

    const erased = await dsr.eraseShopperData("ada@example.com");
    expect(erased.ok).toBe(true);
    expect(erased.ordersAnonymized).toBe(1);
    expect(erased.reviewsAnonymized).toBe(1);
    expect(db._cols.customers.has("ada@example.com")).toBe(false);
    expect(db._cols.newsletter.has("ada@example.com")).toBe(false);
    expect(db._cols["abandoned-carts"].has("active_ada@example.com")).toBe(false);
    expect(db._cols.orders.get("ORD-1").total).toBe(25);
    expect(db._cols.orders.get("ORD-1").customer.email).toMatch(/@redacted\.invalid$/);
    expect(db._cols.reviews.get("REV-1").authorName).toBe("Former reader");
  });
});
