import { describe, expect, it } from "vitest";
import { accountViews, balanceDays, bankMonth, cluesFor, ledgerDays, totalIn } from "./bankAccounts";
import type { AccountLine, BankAccount } from "./bankFeedApi";
const l = (id: string, date: string, cents: number, more: Partial<AccountLine> = {}): AccountLine => ({ id, bankId: "", accountId: "a", date, cents, currency: "CAD", name: id, account: "Chequing", state: "waiting", ...more });
const a: BankAccount = { id: "a", name: "Chequing", kind: "everyday", currency: "CAD", file: true, start: { date: "2026-12-01", cents: 100000 }, said: { date: "2026-12-10", cents: 103000 } };

describe("what is in each account", () => {
  it("adds the lines after the start, leaves out what hasn't settled, and compares with the bank on its own day", () => {
    const [v] = accountViews({ accounts: [a], lines: [l("x", "2026-12-05", 3000), l("y", "2026-12-12", -500), l("p", "2026-12-13", -9999, { pending: true }), l("old", "2026-12-01", 777)] });
    expect(v).toMatchObject({ balance: 102500, off: 0, asOf: "2026-12-12" });
    expect(totalIn([v, { ...v, id: "c", balance: -2500 }, { ...v, currency: "USD" }], "CAD")).toEqual({ cents: 100000, asOf: "2026-12-12" });
    expect(totalIn([{ ...v, balance: null }], "CAD")).toBeNull();
  });
  it("draws every day, from where all the accounts are known", () => {
    const views = accountViews({ accounts: [a, { ...a, id: "b", start: { date: "2026-12-03", cents: 5000 }, said: undefined }], lines: [l("x", "2026-12-05", 3000), l("z", "2026-12-04", -1000, { accountId: "b" })] });
    expect(balanceDays(views, "CAD", "2026-11-01", "2026-12-06")).toEqual([{ day: "2026-12-03", cents: 105000 }, { day: "2026-12-04", cents: 104000 }, { day: "2026-12-05", cents: 107000 }, { day: "2026-12-06", cents: 107000 }]);
  });
  it("without a bank, the books' own in less out", () => {
    const rows = [{ date: "2026-12-01", isIncome: true, baseAmount: 20 }, { date: "2026-12-02", isIncome: false, baseAmount: 5.5 }, { date: "2026-12-02", voided: true, baseAmount: 99 }, { date: "2026-12-02", type: "Transfer", isIncome: true, baseAmount: 99 }];
    expect(ledgerDays(rows, "2026-12-01", "2026-12-03").map((d) => d.cents)).toEqual([2000, 1450, 1450]);
  });
  it("points at what may be off: a line twice, a cost that never reached the bank, a long gap", () => {
    const twice = accountViews({ accounts: [{ ...a, said: { date: "2026-12-10", cents: 98000 } }], lines: [l("1", "2026-12-05", -2000, { name: "Rent" }), l("2", "2026-12-05", -2000, { name: "RENT" })] })[0];
    expect(twice.off).toBe(2000);
    expect(cluesFor(twice, null)[0]).toMatchObject({ kind: "twice" });
    const cost = accountViews({ accounts: [{ ...a, start: { date: "2026-10-01", cents: 0 }, said: { date: "2026-12-10", cents: 180 } }], lines: [l("1", "2026-10-05", 1000), l("2", "2026-12-05", 1000)] })[0];
    expect(cluesFor(cost, { businessExpenses: [{ id: 7, desc: "Parking", amount: 18.2, date: "2026-11-20" }] }).map((c) => c.kind)).toEqual(["cost", "gap"]);
  });
  it("speaks for a month once the bank's figure reaches its last day", () => {
    const lines = [l("x", "2026-12-05", 3000), l("w", "2026-12-06", -500, { state: "personal" }), l("n", "2026-11-05", 100)];
    const of = (said: BankAccount["said"], start = { date: "2026-10-31", cents: 0 }) => bankMonth(accountViews({ accounts: [{ ...a, start, said }], lines }));
    expect(of({ date: "2026-12-10", cents: 2600 })("2026-12")).toEqual({ toSort: 1, agrees: null });
    expect(of({ date: "2026-12-10", cents: 2600 })("2026-11")).toEqual({ toSort: 1, agrees: true });
    expect(of({ date: "2026-12-31", cents: 2000 })("2026-12")).toEqual({ toSort: 1, agrees: false });
  });
});
