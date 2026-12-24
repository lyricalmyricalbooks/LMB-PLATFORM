import { describe, expect, it } from "vitest";
import { stitchState } from "@stockroom/merge-state.js";

import { changedMonths, closedMonthsOf, closedRefusal, closeMonth, monthNotes, openMonth } from "./closedMonths";
import { monthViews } from "./overviewFigures";
import { MemoryStockroom } from "./stockroomMemory";
import { createStockroomWriter } from "./stockroomWrite";

type Row = Record<string, any>;
const now = new Date("2026-12-02T15:00:00Z"), today = "2026-12-02";
const cost = (id: number, date: string, amount: number, extra: Row = {}) => ({ id, date, amount, currency: "CAD", cat: "Marketing", desc: "Ad", ...extra });
const books = (businessExpenses: Row[]): Row => ({ settings: { baseCurrency: "CAD" }, businessExpenses });

describe("closing a month", () => {
  it("closes a month that is over, once, and notes who; opens it again", () => {
    const closed = closeMonth(books([]), "2026-11", { in: 10, out: 4 }, "Ana", now, today);
    expect(closedMonthsOf(closed)).toEqual([{ id: "2026-11", at: now.toISOString(), by: "Ana", in: 10, out: 4 }]);
    expect(closeMonth(closed, "2026-11", { in: 1, out: 1 }, "Bo", now, today)).toBe(closed);
    expect(closedMonthsOf(closeMonth(books([]), "2026-12", { in: 1, out: 1 }, "Ana", now, today))).toEqual([]);
    const later = new Date("2026-12-03T15:00:00Z");
    const open = openMonth(closed, "2026-11", "Bo", later);
    expect(closedMonthsOf(open)).toEqual([]);
    expect(monthNotes(open, "2026-11").map((n) => [n.did, n.by])).toEqual([["opened", "Bo"], ["closed", "Ana"]]);
  });

  it("sees a changed, added, removed or moved line, and nothing in tidying one", () => {
    const a = cost(1, "2026-11-05", 20);
    const change = (rows: Row[]) => changedMonths({ businessExpenses: [a] }, { businessExpenses: rows });
    expect(change([{ ...a, amount: 25 }])).toEqual(["2026-11"]);
    expect(change([])).toEqual(["2026-11"]);
    expect(change([a, { ...a, id: 2 }])).toEqual(["2026-11"]);
    expect(change([{ ...a, date: "2026-12-01" }])).toEqual(["2026-11", "2026-12"]);
    expect(change([{ ...a, desc: "Poster", receipt: "x", receiptFiles: ["x"], receiptExempt: true, baseAmount: 20, voided: false }])).toEqual([]);
  });

  it("shows how far a closed month has moved", () => {
    const tc = closeMonth(null, "2026-11", { in: 100, out: 40 }, "Ana", now, today);
    const [m] = monthViews([{ key: "2026-11", in: 112.5, out: 40 }], [], ["2026-11-03"], today, closedMonthsOf(tc));
    expect(m).toMatchObject({ state: "closed", movedIn: 12.5, movedOut: 0, noReceipt: 1 });
  });

  it("names the month in the refusal", () => {
    expect(closedRefusal(["2026-11"], ["2026-10", "2026-11"])).toMatch(/^November 2026 is closed/);
    expect(closedRefusal(["2026-12"], ["2026-11"])).toBe("");
  });
});

describe("the write layer keeps a closed month as it was", () => {
  const sale = (n: number, date: string, extra: Row = {}) => ({ num: `O${n}`, chan: "Fair", qty: 1, price: 20, date, notes: "", sheetsId: `s${n}`, ...extra });
  function shop() {
    const mem = new MemoryStockroom();
    mem.putCatalog([{ id: "b1", title: "B1", maxPrint: 100 }]);
    mem.putBook("b1", { ...stitchState({ metadata: { stock: 98 } }), hist: [sale(1, "2025-11-05"), sale(2, "2025-12-05")] });
    mem.settings.set("taxCenter", JSON.stringify(closeMonth(books([cost(1, "2025-11-05", 20)]), "2025-11", { in: 20, out: 20 }, "Ana", now, today)));
    return { mem, writer: createStockroomWriter(mem.device()) };
  }
  const voided = (id: string) => (s: Row) => { s.hist.find((h: Row) => h.sheetsId === id).voided = true; return s; };

  it("refuses to void or add a sale in it, and lets other months and notes through", async () => {
    const { writer } = shop();
    expect(await writer.saveBookState("b1", voided("s1"))).toMatchObject({ status: "refused", reason: "month-closed" });
    expect(await writer.saveBookState("b1", (s: Row) => { s.hist.push(sale(3, "2025-11-09")); return s; })).toMatchObject({ status: "refused" });
    expect(await writer.saveBookState("b1", voided("s2"))).toMatchObject({ status: "saved" });
    expect(await writer.saveBookState("b1", (s: Row) => { s.hist.find((h: Row) => h.sheetsId === "s1").notes = "gift"; return s; })).toMatchObject({ status: "saved" });
    // A paid website order is never turned away.
    expect(await writer.saveBookState("b1", (s: Row) => { s.hist.push(sale(4, "2025-11-30")); return s; }, { evenClosed: true })).toMatchObject({ status: "saved" });
  });

  it("refuses a cost change in it, allows its receipt, and allows the change once it is open", async () => {
    const { writer } = shop();
    const amount = (tc: any) => ({ ...tc, businessExpenses: [{ ...tc.businessExpenses[0], amount: 30 }] });
    expect(await writer.updateSetting("taxCenter", amount)).toMatchObject({ status: "refused", reason: "month-closed" });
    expect(await writer.updateSetting("taxCenter", (tc: any) => ({ ...tc, businessExpenses: [{ ...tc.businessExpenses[0], receipt: "r" }] }))).toMatchObject({ status: "saved" });
    expect(await writer.updateSetting("taxCenter", (tc) => openMonth(tc as Row, "2025-11", "Ana", now))).toMatchObject({ status: "saved" });
    expect(await writer.updateSetting("taxCenter", amount)).toMatchObject({ status: "saved" });
  });
});
