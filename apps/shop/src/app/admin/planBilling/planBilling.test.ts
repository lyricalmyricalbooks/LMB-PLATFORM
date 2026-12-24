import { describe, expect, it } from "vitest";
import type { Bill, CostTracker, UpcomingBill } from "../platformBilling";
import { addBusinessExpense } from "../stockroom/taxExpense";
import { billsCsv, busierBill, nextBill, nextBillLine, whyChanged } from "./planBilling";
import { billsToFile, expenseIdOf, expenseOf, fileBills } from "./billsToBooks";

const $ = (cents: number) => ({ cents, text: `$${(cents / 100).toFixed(2)}` });
const costs = (over: Partial<CostTracker> = {}) => ({
  month: "2026-12", monthWords: "December 2026", monthName: "December", day: 24, days: 31, measured: true, currency: "CAD", plusTax: true, updatedAt: null, soFar: $(240), monthEnd: $(310),
  groups: [{ id: "visitors", words: "Visitors", used: "", ...$(160) }, { id: "storage", words: "Photos and files", used: "", ...$(80) }],
  estimate: { fee: $(500), running: $(310), beforeTax: $(810), freeTrial: false }, trend: [], lastMonth: null, average: null, change: null,
  alert: { ...$(2500), on: true, watched: null, passing: false, used: null, sent: false }, reasons: ["More visitors: heading for 20 GB, 10 GB last month"], ...over,
}) as CostTracker;
const bill = (over: Partial<UpcomingBill> = {}): UpcomingBill => ({ date: "2027-01-12T12:00:00Z", lines: [{ words: "Colophon plan", amount: "$5.00", kind: "fee", cents: 500 }], subtotal: "$5.00", discount: "", tax: "$0.65", total: "$5.65", cents: { beforeTax: 500, tax: 65 }, ...over });

describe("the next bill", () => {
  it("adds this month's running cost while the bill holds only the fee, taxed at the bill's own rate", () => {
    const next = nextBill({ bill: bill(), costs: costs(), plusTax: true });
    expect(next.parts.map((p) => [p.id, p.cents])).toEqual([["fee", 500], ["running", 310], ["tax", 105]]);
    expect(next).toMatchObject({ total: "$9.15", cents: 915, estimate: true });
    expect(nextBillLine(next, 565, costs())).toBe("An estimate until December ends. About $3.50 more than your last bill, mostly from more visitors.");
  });
  it("stands on the platform's own lines once the running cost is on it, and always adds up", () => {
    const next = nextBill({ bill: bill({ lines: [{ words: "Colophon plan", amount: "$5.00", kind: "fee", cents: 500 }, { words: "Free month, Juniper Tea / Mois gratuit, Juniper Tea", amount: "-$5.00", kind: "free-month", cents: -500 }, { words: "Running cost, December 2026", amount: "$3.00", kind: "running-cost", cents: 300 }], total: "$3.39", cents: { beforeTax: 300, tax: 39 } }), costs: costs(), plusTax: true });
    expect(next.parts.map((p) => [p.id, p.cents])).toEqual([["fee", 0], ["running", 300], ["tax", 39]]);
    expect(next.parts[0].detail).toBe("Free month, Juniper Tea");
    expect(next.total).toBe("$3.39");
    expect(next.parts.reduce((n, p) => n + p.cents, 0)).toBe(next.cents);
  });
  it("a trial month's running cost is never added", () => {
    expect(nextBill({ bill: bill(), costs: costs({ estimate: { fee: $(500), running: $(0), beforeTax: $(500), freeTrial: true } }), plusTax: true }).total).toBe("$5.65");
  });
  it("a busier month grows what visitors cost, not the photos already kept", () => {
    const next = nextBill({ bill: bill(), costs: costs(), plusTax: true });
    expect(busierBill(next, costs(), null, "now").cents).toBe(next.cents);
    // $3.10 heading, a third of it photos kept: (207 × 2 + 103) = 517, with the fee and 13% tax.
    expect(busierBill(next, costs(), null, "twice").cents).toBe(Math.round((500 + 517) * 1.13));
  });
});

const paid = (over: Partial<Bill> = {}): Bill => ({ id: "in_1", number: "COL-0001", date: "2026-12-12T17:00:00Z", amount: "$8.68", tax: "$1.00", status: "paid", pdfUrl: null, pageUrl: null, totalCents: 868, taxCents: 100,
  paper: { from: { name: "Colophon", address: "", taxNumbers: [] }, to: { name: "", email: "", address: [], taxNumbers: [] }, currency: "CAD", lines: [{ words: "Fee", amount: "$5.00", kind: "fee", cents: 500 }, { words: "Running", amount: "$2.68", kind: "running-cost", cents: 268 }], subtotal: "$7.68", discount: "", taxes: [], total: "$8.68", paid: "$8.68", due: "$0.00", paidAt: "2026-12-12T17:00:00Z" }, ...over });

describe("past bills", () => {
  it("say why they changed", () => {
    const before = paid({ id: "in_0", totalCents: 565, amount: "$5.65", paper: { ...paid().paper!, lines: [{ words: "Fee", amount: "$5.00", kind: "fee", cents: 500 }] } });
    expect(whyChanged(paid(), before)).toBe("Up $3.03. Your first month of running costs.");
    expect(whyChanged(before, paid())).toMatch(/^Down \$3\.03\./);
    expect(whyChanged(before, undefined, true)).toBe("Your first bill.");
    expect(billsCsv([paid()])).toContain("COL-0001");
  });
});

describe("filing bills in Bookkeeping", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  it("files a paid bill once, with its tax, and never twice", () => {
    const once = fileBills({ settings: { baseCurrency: "CAD" } }, [paid()], now);
    expect(once.businessExpenses).toHaveLength(1);
    expect(once.businessExpenses[0]).toMatchObject({ amount: 8.68, taxPaid: 1, currency: "CAD", date: "2026-12-12", ref: "COL-0001", vendor: "Colophon", cat: "Software & Subscriptions" });
    expect(fileBills(once, [paid()], now).businessExpenses).toHaveLength(1);
    // Deleted by hand: it stays deleted.
    expect(fileBills({ ...once, businessExpenses: [] }, [paid()], now).businessExpenses).toEqual([]);
  });
  it("leaves unpaid and free bills, closed months, and one typed in by hand", () => {
    expect(expenseOf(paid({ status: "open" }))).toBeNull();
    expect(expenseOf(paid({ totalCents: 0 }))).toBeNull();
    expect(billsToFile({ closedMonths: [{ id: "2026-12" }] }, [paid()])).toEqual([]);
    const typed = addBusinessExpense({ settings: { baseCurrency: "CAD" } }, { desc: "Colophon subscription", cat: "Other", date: "2026-12-13", amount: "8.68", currency: "CAD", trip: "", ref: "" }, 8.68, 7, now);
    const after = fileBills(typed, [paid()], now);
    expect(after.businessExpenses).toHaveLength(1);
    expect(after.colophonBills.filed).toEqual(["in_1"]);
  });
  it("gives each bill its own safe number", () => {
    const ids = Array.from({ length: 2000 }, (_, i) => expenseIdOf(`in_1Abc${i}xyz`));
    expect(new Set(ids).size).toBe(2000);
    expect(ids.every(Number.isSafeInteger)).toBe(true);
  });
});
