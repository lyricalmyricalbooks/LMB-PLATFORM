import { describe, expect, it } from "vitest";

import { catalogBooks, isRefusal, loadStockroom, stockroomPlace, type StockroomReads } from "./stockroomData";
import { buildTodo, fixPage, readDismissed, TODO_DISMISSED_KEY , sameJobs } from "./todo";

const book = (id: string, extra: object = {}) => ({ id, title: id, maxPrint: 100, threshold: 10, ...extra });
const reads = (over: Partial<StockroomReads>): StockroomReads => ({
  setting: async () => null, oldSetting: async () => null, flags: async () => ({}), bookParts: async () => ({}), oldBook: async () => null, ...over,
});

describe("the stockroom's records, read by the admin", () => {
  it("uses the stockroom's own database when the profile names one, else the project's", () => {
    expect(stockroomPlace({ stockroom: { firestoreDatabase: "stockroom" } }, "demo-shop")).toEqual({ firestoreDatabase: "stockroom", databaseURL: "https://demo-shop-default-rtdb.firebaseio.com" });
    expect(stockroomPlace(undefined, "demo-shop").firestoreDatabase).toBeUndefined();
  });

  it("lists the catalogue without its bookkeeping keys or test items", () => {
    const list = catalogBooks({ a: { title: "A" }, test: { title: "Test" }, _deletedDefaults: ["x"], _posExtra: {} });
    expect(list).toEqual([{ id: "a", title: "A" }]);
  });

  it("reads each item from the store its flag names, and falls back to the other when that one is empty", async () => {
    const records = await loadStockroom(reads({
      flags: async () => ({ fs_mode_global: true, fs_mode_a: true }),
      setting: async (key) => (key === "catalog" ? JSON.stringify({ a: book("a"), b: book("b") }) : null),
      bookParts: async (id) => (id === "a" ? { metadata: JSON.stringify({ stock: 7 }), hist: JSON.stringify([{ id: 1 }]) } : {}),
      oldBook: async (id) => (id === "b" ? JSON.stringify({ stock: 3 }) : null),
    }));
    expect(records.books.map((b) => b.id)).toEqual(["a", "b"]);
    expect(records.states.a).toMatchObject({ stock: 7, hist: [{ id: 1 }] });
    expect(records.states.b).toMatchObject({ stock: 3 });
  });

  it("reads the older store first for a shop that never moved, and survives it being closed", async () => {
    const records = await loadStockroom(reads({
      oldSetting: async () => { throw new Error("permission denied"); },
      setting: async (key) => (key === "catalog" ? JSON.stringify({ a: book("a") }) : null),
      oldBook: async () => { throw new Error("permission denied"); },
    }));
    expect(records.books).toHaveLength(1);
    expect(records.states).toEqual({});
  });
});

describe("the to-do list", () => {
  // 96 of 100 sold leaves 4 (at or below the level of 10); 20 sold leaves 80.
  const sold = (qty: number) => ({ hist: [{ id: 1, qty, channel: "web", amount: 0 }] });
  const records = { books: [book("low"), book("fine")], states: { low: sold(96), fine: sold(20) }, taxCenter: null };

  it("flags an item at or below its reorder level, and not one with plenty", () => {
    const ids = buildTodo(records).signals.map((s) => s.id);
    expect(ids).toContain("stock-low:low");
    expect(ids).not.toContain("stock-low:fine");
  });

  it("never asks a shop here to connect a spreadsheet script or retry a sync", () => {
    expect(buildTodo(records).signals.filter((s) => /^setup-(sheets|sync)/.test(s.id))).toEqual([]);
  });

  it("starts an item with no records as fully in stock", () => {
    expect(buildTodo({ books: [book("new")], states: {}, taxCenter: null }).signals.map((s) => s.id)).not.toContain("stock-low:new");
  });

  it("leaves out what the owner dismissed and counts it", () => {
    const all = buildTodo(records);
    const less = buildTodo(records, { dismissed: { "stock-low:low": true } });
    expect(less.total).toBe(all.total - 1);
    expect(less.hidden).toBe(1);
    expect(less.byGroup.stock.map((s) => s.id)).not.toContain("stock-low:low");
  });

  it("opens the page where an item gets fixed", () => {
    const isPage = (id: string) => ["dashboard", "taxcenter", "consignment"].includes(id);
    const at = (fix: any) => fixPage({ id: "x", group: "stock", status: "info", label: "", detail: "", fix }, isPage);
    expect(at({ kind: "book", bookId: "a", tab: "" })).toBe("dashboard");
    expect(at({ kind: "book", bookId: "a", tab: "consignment" })).toBe("consignment");
    expect(at({ kind: "taxcenter", tab: "" })).toBe("taxcenter");
    expect(at({ kind: "tab", tab: "nowhere" })).toBeNull();
    expect(at({ kind: "retry-sync" })).toBeNull();
  });

  it("reads dismissals from the stockroom's own key, and nothing from a broken one", () => {
    expect(readDismissed({ getItem: (key) => (key === TODO_DISMISSED_KEY ? '{"a":true}' : null) })).toEqual({ a: true });
    expect(readDismissed({ getItem: () => "{" })).toEqual({});
  });

  it("counts the shelf from the records, so an old saved count raises no false alarm", () => {
    // Print run raised to 300 with 95 sold: the saved count of 5 is stale, 205 are on hand.
    const stale = { books: [book("a", { maxPrint: 300 })], states: { a: { stock: 5, sold: 95, hist: [{ id: 1, qty: 95, channel: "web", amount: 0 }] } }, taxCenter: null };
    const ids = buildTodo(stale).signals.map((s) => s.id);
    expect(ids).not.toContain("stock-low:a");
    expect(ids).not.toContain("stock-drift:a");
  });
});

describe("a read that fails is not an empty record", () => {
  const catalog = async (key: string) => (key === "catalog" ? JSON.stringify({ a: book("a") }) : null);

  it("fails the load when the older store can't be reached (offline), instead of showing a blank item", async () => {
    await expect(loadStockroom(reads({ setting: catalog, oldBook: async () => { throw new Error("network request failed"); } }))).rejects.toThrow("network");
  });

  it("still treats the older store's refusal as empty", async () => {
    const error = Object.assign(new Error("PERMISSION_DENIED: Permission denied"), { code: "PERMISSION_DENIED" });
    const records = await loadStockroom(reads({ setting: catalog, oldBook: async () => { throw error; } }));
    expect(records.books).toHaveLength(1);
  });

  it("tells a refusal from a broken connection", () => {
    expect(isRefusal({ code: "permission-denied" })).toBe(true);
    expect(isRefusal(new Error("Missing or insufficient permissions: permission-denied"))).toBe(true);
    expect(isRefusal(new Error("network request failed"))).toBe(false);
  });
});

describe("sameJobs", () => {
  const signal = (id: string, label: string, status = "warn", bookId?: string) => ({ id, label, status, fix: bookId ? { bookId } : undefined }) as any;
  it("keeps the same job on several books together, and everything else on its own line", () => {
    const jobs = sameJobs([signal("cost:a", "Cost missing", "warn", "a"), signal("isbn:a", "No ISBN", "info", "a"), signal("cost:b", "Cost missing", "warn", "b"), signal("web:1", "Check this"), signal("web:2", "Check this")]);
    expect(jobs.map((j) => j.map((s) => s.id))).toEqual([["cost:a", "cost:b"], ["isbn:a"], ["web:1"], ["web:2"]]);
  });
});
