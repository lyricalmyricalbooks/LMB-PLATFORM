import { describe, expect, it } from "vitest";
import type { TillSale } from "./till";
import { createOfflineQueueStore, reconcileOfflineQueue, type OfflineIdbAdapter } from "./tillOffline";

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

function makeSale(num: string, at: number, bookId: string, qty: number, rowId: string): TillSale {
  return {
    num,
    at,
    day: "2026-12-06",
    method: "Cash",
    fair: "Winter Book Fair",
    lines: [{ bookId, title: `Book ${bookId}`, qty, price: 20, cur: "CAD", rowId }],
  };
}

describe("tillOffline", () => {
  it("persists and prunes offline sales using localStorage fallback", async () => {
    const storage = makeStorage();
    const store = createOfflineQueueStore({ storage, key: "test-queue" });
    const s1 = makeSale("POS-1", 1000, "b1", 1, "evt-1");
    const res = await store.enqueue(s1);
    expect(res.persisted).toBe(true);
    expect(res.queue).toHaveLength(1);

    await store.markLineStored("POS-1", "evt-1");
    const afterPrune = await store.pruneStored();
    expect(afterPrune).toEqual([]);
  });

  it("uses IndexedDB adapter when available", async () => {
    const idbData = new Map<string, TillSale[]>();
    const idb: OfflineIdbAdapter = {
      get: async (k) => idbData.get(k) ?? null,
      set: async (k, v) => { idbData.set(k, v); },
    };
    const store = createOfflineQueueStore({ idb, key: "idb-queue" });
    await store.enqueue(makeSale("POS-2", 2000, "b2", 2, "evt-2"));
    const loaded = await store.load();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]!.num).toBe("POS-2");
  });

  it("reconciles oldest-first, deduplicates rowIds, and flags stock shortfalls without dropping sales", () => {
    const newer = makeSale("POS-200", 2000, "b1", 3, "evt-dup");
    const older = makeSale("POS-100", 1000, "b1", 2, "evt-dup");
    const extra = makeSale("POS-300", 3000, "b1", 4, "evt-300");
    const rec = reconcileOfflineQueue([newer, older, extra], { b1: 3 });

    expect(rec.readySales.map((s) => s.num)).toEqual(["POS-100", "POS-300"]);
    expect(rec.duplicateRowIds).toEqual(["evt-dup"]);
    expect(rec.deductions.b1).toBe(6);
    expect(rec.projectedStock.b1).toBe(0);
    expect(rec.conflicts).toEqual([
      { bookId: "b1", title: "Book b1", available: 3, requested: 6, shortfall: 3 },
    ]);
  });
});
