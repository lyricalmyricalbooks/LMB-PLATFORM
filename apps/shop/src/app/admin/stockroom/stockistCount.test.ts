import { describe, expect, it } from "vitest";
import { closeStaleCardLinks, strayPaymentLine } from "./invoiceCardPay";
import { fileCountLine } from "./stockistMoves";
import type { SentCount } from "./stockistPagesApi";

const line = { bookId: "a", title: "Low Tide", had: 6, sold: 4, price: 24, rate: 40, currency: "CAD", sales: 96, due: 57.6 };
const count: SentCount = { id: 1_766_000_000_000, at: "2026-12-23T15:00:00.000Z", copies: 4, lines: [line], totals: [{ currency: "CAD", sales: 96, keep: 38.4, due: 57.6 }], unpriced: false, paid: false, payLink: "ab".repeat(16) };
const book = { id: "a", title: "Low Tide", currency: "CAD", listPrice: 30 };
const start = (outstanding = 6) => ({ stores: [{ id: 1, name: "Corner Books", rate: 50, sent: 6, sold: 0, outstanding, amountOwed: 0 }], ledger: [] as any[], hist: [] as any[] });

describe("adding a stockist's own count", () => {
  it("files the amounts they saw, at that day's price and commission, once", () => {
    const s: any = start();
    fileCountLine(book, "Corner Books", count, line, true)(s);
    fileCountLine(book, "Corner Books", count, line, true)(s);
    expect(s.ledger).toHaveLength(1);
    expect(s.ledger[0]).toMatchObject({ type: "Sale", qty: 4, rate: 40, amountDue: 57.6, status: "paid", date: "2026-12-23" });
    expect(s.stores[0]).toMatchObject({ sold: 4, outstanding: 2, amountOwed: 0, rate: 50 });
    expect(s.cardLinksToClose).toBeUndefined();
  });

  it("not paid: they owe it, and a late card payment is caught", async () => {
    const s: any = start();
    fileCountLine(book, "Corner Books", count, line, false)(s);
    expect(s.stores[0].amountOwed).toBe(57.6);
    expect(s.cardLinksToClose).toMatchObject([{ token: count.payLink, why: "counted" }]);
    const strays = await closeStaleCardLinks({ books: [book], states: { a: s }, taxCenter: null } as any, { close: async () => ({ paid: true, paidAt: null, amountMinor: 5760, currency: "CAD" }), save: async () => ({ ok: true }) });
    expect(strayPaymentLine(strays[0])).toContain("57.60 CAD was paid by card for Corner Books's count, after you added it");
  });

  it("refuses more than is on their shelf, and a title with no price", () => {
    expect(() => fileCountLine(book, "Corner Books", count, line, false)(start(3))).toThrow("Only 3");
    expect(() => fileCountLine({ ...book, listPrice: 0 }, "Corner Books", count, { ...line, price: 0 }, false)(start())).toThrow("a price first");
  });
});
