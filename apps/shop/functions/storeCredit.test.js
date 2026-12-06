import { describe, it, expect } from "vitest";
const { getStoreCreditBalance, adjustStoreCredit } = require("./storeCredit");

function makeMemoryDb() {
  const store = new Map();
  const col = (name) => ({
    doc: (id) => ({
      _key: `${name}/${id}`,
      async get() {
        const val = store.get(`${name}/${id}`);
        return { exists: val !== undefined, data: () => val };
      },
      async set(val) {
        store.set(`${name}/${id}`, val);
      },
    }),
  });
  return {
    collection: col,
    async runTransaction(fn) {
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, val) => ref.set(val),
      };
      return fn(tx);
    },
  };
}

describe("storeCredit ledger", () => {
  it("credits, debits, deduplicates by refId, and rejects overdrafts", async () => {
    const db = makeMemoryDb();
    expect((await getStoreCreditBalance(db, "reader@example.com")).balanceCents).toBe(0);

    const credit = await adjustStoreCredit(db, {
      email: "reader@example.com",
      deltaCents: 1500,
      refId: "return:ord_1",
      reason: "Instant return credit",
      now: () => "2026-12-06T12:00:00Z",
    });
    expect(credit).toMatchObject({ applied: true, duplicate: false, balanceCents: 1500 });

    const dup = await adjustStoreCredit(db, {
      email: "reader@example.com",
      deltaCents: 1500,
      refId: "return:ord_1",
    });
    expect(dup).toMatchObject({ applied: false, duplicate: true, balanceCents: 1500 });

    const spend = await adjustStoreCredit(db, {
      email: "reader@example.com",
      deltaCents: -600,
      refId: "order:ord_2",
      reason: "Applied at checkout",
    });
    expect(spend.balanceCents).toBe(900);

    await expect(
      adjustStoreCredit(db, {
        email: "reader@example.com",
        deltaCents: -1000,
        refId: "order:ord_3",
      }),
    ).rejects.toThrow(/Insufficient store credit/);
  });
});
