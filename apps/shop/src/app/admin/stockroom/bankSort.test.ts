import { describe, expect, it } from "vitest";
import { costChoices, partsProblem, PERSONAL, refundChoices, withBillPaid, withCosts, withoutRefund, withRefund } from "./bankSort";
const now = new Date("2026-12-24T15:00:00Z"), line = { id: "l1", date: "2026-12-20", cents: -10000, currency: "CAD", name: "PAPER MILL 0042" };
const tc = (rows: any[], more = {}) => ({ settings: { baseCurrency: "CAD" }, businessExpenses: rows, ...more });

describe("a bank line sorted into the books", () => {
  it("one line split between two costs and the owner: only the shop's parts are logged, once", () => {
    const parts = [{ id: 1, cat: "Office Supplies", amount: "60.00" }, { id: 2, cat: "Packaging Materials", amount: "30.00" }, { id: 3, cat: PERSONAL, amount: "10.00" }];
    expect(partsProblem(parts, 10000)).toBe("");
    const once = withCosts(tc([]), line, "Paper mill", parts, { now, rule: { match: "paper mill", id: "r1" } });
    expect(once.businessExpenses.map((e: any) => [e.cat, e.amount, e.baseAmount])).toEqual([["Packaging Materials", 30, 30], ["Office Supplies", 60, 60]]);
    expect(once.expenseRules).toMatchObject([{ match: "paper mill", cat: "Office Supplies" }]);
    expect(withCosts(once, line, "Paper mill", parts, { now }).businessExpenses).toHaveLength(2);
  });
  it("says what is missing before saving", () => {
    expect(partsProblem([{ id: 1, cat: "", amount: "100" }], 10000)).toBe("Pick a category first.");
    expect(partsProblem([{ id: 1, cat: "Travel", amount: "60" }, { id: 2, cat: "Travel", amount: "30" }], 10000)).toContain("don't add up");
    expect(partsProblem([{ id: 1, cat: "Travel", amount: "100" }, { id: 2, cat: "Travel", amount: "" }], 10000)).toContain("amount");
  });
  it("a bill paid for a little less is logged at what the bank shows, on its day", () => {
    const paid = withBillPaid(tc([], { bills: [{ id: "b1", supplier: "Clay Co", desc: "Clay", cat: "Printing & Production", amount: 101, currency: "CAD", status: "open", billDate: "2026-12-01", dueDate: "2026-12-20" }] }), "b1", { date: "2026-12-20", cents: 10000, expenseId: 9, now });
    expect(paid.bills[0]).toMatchObject({ status: "paid", expenseId: 9, paidDate: "2026-12-20" });
    expect(paid.businessExpenses[0]).toMatchObject({ id: 9, amount: 100, baseAmount: 100, date: "2026-12-20", vendor: "Clay Co" });
  });
  it("a refund lowers its cost and the tax on it, once, and comes off again exactly", () => {
    const before = tc([{ id: 5, desc: "Shelves", cat: "Other", amount: 113, origAmount: 113, currency: "CAD", origCurrency: "CAD", fxRate: 1, baseAmount: 113, taxPaid: 13, date: "2026-12-01" }]);
    const after = withRefund(before, "5", { lineId: "l9", date: "2026-12-10", cents: 5650 });
    expect(after.businessExpenses[0]).toMatchObject({ amount: 56.5, baseAmount: 56.5, taxPaid: 6.5, refunds: [{ lineId: "l9", amount: 56.5 }] });
    expect(withRefund(after, "5", { lineId: "l9", date: "2026-12-10", cents: 5650 })).toBe(after);
    expect(withoutRefund(after, "l9")).toEqual(before);
    expect(() => withRefund(before, "5", { lineId: "l9", date: "2026-12-10", cents: 20000 })).toThrow("more than the cost");
  });
  it("a refund in full and back again keeps the tax", () => {
    const before = tc([{ id: 5, desc: "Shelves", cat: "Other", amount: 113, origAmount: 113, currency: "USD", origCurrency: "USD", fxRate: 1.4, baseAmount: 158.2, taxPaid: 13, date: "2026-12-01" }]);
    const none = withRefund(before, "5", { lineId: "l9", date: "2026-12-10", cents: 11300 });
    expect(none.businessExpenses[0]).toMatchObject({ amount: 0, baseAmount: 0, taxPaid: 0 });
    expect(withoutRefund(none, "l9")).toEqual(before);
  });
  it("offers costs that could be the line, never one another line took", () => {
    const rows = [{ id: 1, desc: "Close", amount: 98, currency: "CAD", date: "2026-12-18" }, { id: 2, desc: "Taken", amount: 100, currency: "CAD", date: "2026-12-20" }, { id: 3, desc: "Far", amount: 900, currency: "CAD", date: "2026-12-20" }, { id: 4, desc: "US", amount: 100, currency: "USD", date: "2026-12-20" }];
    expect(costChoices(tc(rows), line, new Set(["2"])).map((e) => e.id)).toEqual([1]);
    expect(refundChoices(tc([...rows, { id: 6, desc: "Paper order", amount: 60, currency: "CAD", date: "2026-11-01" }]), { ...line, cents: 5000 }).map((e) => e.id)).toEqual([6, 2, 3, 1]);
  });
});
