// Tax & Bookkeeping › Reports: what each paper says.
import { describe, expect, it } from "vitest";
import { cashSheet, changeWords, costsSheet, feesSheet, ledgerSheet, savedProfitSheet, sheetPage, spanWords, whereSheet, wordsColumn } from "./reportSheets";

const money = (n: number) => `$${n.toFixed(2)}`;

describe("words", () => {
  it("compares two years, in words where a percent says nothing", () => {
    expect([changeWords(124, 100), changeWords(-90, -100), changeWords(5, 0), changeWords(0, 0), changeWords(100, 100), changeWords(5000, 1), changeWords(-5, 10), changeWords(5, -10)])
      .toEqual(["+24%", "−10%", "New", "", "Same", "Far more", "Worse", "Better"]);
  });
  it("says how far into the year it reaches", () => {
    expect(spanWords("2026", "2026-12-24")).toBe("January 1 to December 24, 2026");
    expect(spanWords("2025", "2026-12-24")).toBe("January 1 to December 31, 2025");
  });
});

describe("the papers", () => {
  const rows = [{ date: "2026-12-02", desc: "Mug", isIncome: true, baseAmount: 28 }, { date: "2026-12-01", desc: "Clay", cat: "Supplies", baseAmount: 40 }, { date: "2026-12-01", desc: "Undone", baseAmount: 900, voided: true }];
  const ledger = ledgerSheet(rows, "2026", "2026-12-24", money, "csv", "l.csv");

  it("adds up the ledger without undone lines, in one signed column on a phone", () => {
    expect(ledger.rows.map((r) => r.cells)).toEqual([["", "2 lines", "$28.00", "$40.00", "−$12.00"], ["Dec 2", "Mug", "$28.00", "", "+$28.00"], ["Dec 1", "Clay", "", "$40.00", "−$40.00"]]);
    expect(ledger.rows[2].note).toBe("Supplies");
    expect(ledger.cols[wordsColumn(ledger)].label).toBe("What");
  });

  it("prints the same columns the screen shows, and never the phone's own", () => {
    const page = sheetPage(ledger, "Fern & Kiln");
    expect(page).toContain("Full ledger");
    expect(page).toContain("Clay (Supplies)");
    expect(page).not.toContain("In or out");
    expect(page).not.toContain("+$28.00");
    expect(sheetPage({ ...ledger, rows: [{ id: "x", cells: ["", "<b>Hi</b>", "", "", ""], sum: "last" }] }, "P")).not.toContain("<b>Hi</b>");
  });

  it("says so when a year is empty, in place of a table of zeros", () => {
    expect(ledgerSheet([], "2024", "2026-12-24", money, "", "").empty).toBe("Nothing sold or spent in 2024");
    expect(whereSheet([], "2024", "2026-12-24", money).empty).toBe("Nothing sold in 2024");
    expect(costsSheet([], "2024", "2026-12-24", money, "").empty).toBe("No costs in 2024");
  });

  it("notes a cost that only partly counts", () => {
    const s = costsSheet([{ name: "Meals", count: 1, spent: 40, total: 20, rate: 0.5 }], "2026", "2026-12-24", money, "");
    expect(s.rows[0]).toMatchObject({ cells: ["Meals", "1", "$40.00", "$20.00"], note: "50% of it counts" });
  });

  it("keeps card fees in two currencies apart", () => {
    const paid = (id: string, currency: string, fee: number) => ({ id, paidAt: "2026-03-04T15:00:00Z", paymentStatus: "paid", currency, stripeFee: fee, stripeFeeCurrency: currency, fee });
    const s = feesSheet([paid("a", "CAD", 1), paid("b", "USD", 2)], "2026", "2026-12-24", (n, c) => `${c} ${n}`);
    expect(new Set(s.rows.map((r) => r.id)).size).toBe(s.rows.length);
  });

  it("signs money ahead and marks what is late", () => {
    const s = cashSheet({ start: "2026-12-24", end: "2027-03-23", notes: [], items: [{ date: "2026-12-01", label: "Bill B-1", amount: 10, kind: "out", source: "bill", late: true }, { date: "2027-01-02", label: "INV-2", amount: 5, kind: "in", source: "invoice" }, { date: "2027-01-02", label: "x", amount: 5, kind: "in", source: "sales" }] } as never, money, "");
    expect(s.rows.map((r) => r.cells)).toEqual([["Late", "Bill B-1", "−$10.00"], ["Jan 2, 2027", "INV-2", "+$5.00"]]);
  });

  it("shows the accountant the years the owner's page saved", () => {
    const s = savedProfitSheet([{ year: "2026", revenue: 100, cogs: 20, opex: 30, shares: 0, profit: 50 }], "2026-12-24", money);
    expect(s.rows.map((r) => r.cells)).toEqual([["Sold", "$100.00"], ["Making what was sold", "−$20.00"], ["Running costs and card fees", "−$30.00"], ["Profit", "$50.00"]]);
  });
});
