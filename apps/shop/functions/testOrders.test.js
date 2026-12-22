import { createRequire } from "module";
import { describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const { clearTestOrders, isTestOrder } = require("./testOrders");

// Orders and books only, enough for one transaction per order.
function fakeDb(orders, books) {
  const data = { orders: { ...orders }, books: { ...books }, "order-operations": {}, "guest-order-claims": { c1: { orderId: "sample" }, c2: { orderId: "real" } } };
  const ref = (name, id) => ({ id, path: `${name}/${id}`, delete: async () => { delete data[name][id]; } });
  const snap = r => { const [name, id] = r.path.split("/"); const value = data[name]?.[id]; return { id, ref: r, exists: value !== undefined, data: () => value }; };
  const transaction = {
    get: async r => snap(r),
    delete: r => { const [name, id] = r.path.split("/"); delete data[name][id]; },
    update: (r, patch) => { const [name, id] = r.path.split("/"); data[name][id] = { ...data[name][id], ...patch }; },
    set: (r, value) => { const [name, id] = r.path.split("/"); (data[name] ||= {})[id] = value; },
  };
  return {
    data,
    collection: name => ({
      doc: id => ref(name, id),
      where: (field, _op, value) => ({ limit: () => ({ get: async () => ({ docs: Object.keys(data[name] || {}).filter(id => data[name][id][field] === value).map(id => snap(ref(name, id))) }) }) }),
    }),
    runTransaction: async fn => fn(transaction),
  };
}

const line = { id: "b1", quantity: 2 };

describe("deleting test orders before opening", () => {
  it("removes test and practice orders, puts practice copies back, and leaves real orders", async () => {
    const db = fakeDb({
      practice: { isTest: true, sandboxPayment: true, practiceOrder: true, paymentStatus: "paid", inventoryDecrementedAt: "x", items: [line] },
      restocked: { isTest: true, sandboxPayment: true, practiceOrder: true, paymentStatus: "refunded", inventoryDecrementedAt: "x", inventoryRestockedAt: "y", items: [line] },
      sample: { isTest: true, paymentStatus: "paid", items: [line] },
      waiting: { practiceOrder: true, paymentStatus: "unpaid", items: [line] },
      real: { paymentStatus: "paid", inventoryDecrementedAt: "x", items: [line] },
    }, { b1: { trackInventory: true, stockLevel: 5 } });
    const release = vi.fn(async () => {});
    const out = await clearTestOrders(db, { release });
    expect(out).toEqual({ deleted: 4, restocked: 2, more: false });
    expect(Object.keys(db.data.orders)).toEqual(["real"]);
    // The next checkout with the same cart starts a fresh order instead of asking for the deleted one.
    expect(Object.keys(db.data["guest-order-claims"])).toEqual(["c2"]);
    expect(db.data.books.b1.stockLevel).toBe(7);
    expect(release).toHaveBeenCalledExactlyOnceWith("waiting", [line]);
    expect(await clearTestOrders(db, { release })).toEqual({ deleted: 0, restocked: 0, more: false });
  });

  it("never counts a really paid order as a test, whatever it was marked", () => {
    expect(isTestOrder({ practiceOrder: true, paymentStatus: "paid" })).toBe(false);
    expect(isTestOrder({ paymentStatus: "paid" })).toBe(false);
  });
});
