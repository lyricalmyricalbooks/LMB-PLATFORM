// Tax centre › Sales tax: which return leads, its boxes always adding up, and what a sent one shows.
import { describe, expect, it } from "vitest";
import { behindReturn, mainReturn, otherReturns, sentOrNow, taxBoxes, withCostTax } from "./salesTaxFigures";
import type { OfficeReturn } from "./salesTaxReturns";

const ret = (id: string, state: OfficeReturn["state"], due: string, more: any = {}): OfficeReturn => ({ key: `ca-cra:${id}`, office: { id: "ca-cra", name: "Canada Revenue Agency", tax: "GST/HST" },
  period: { id, label: id, start: `${id}-01`, end: `${id}-28`, due, open: false }, lines: [{ id: "collected", cents: 1000 }], netCents: 600, salesCents: 9000, state, daysLeft: 0, saved: {}, paidCents: 0, changedCents: 0, quick: false, carriedFrom: {}, ...more }) as any;

describe("sales tax figures", () => {
  it("leads with what is late, then due, then the one running", () => {
    const running = ret("2026-12", "upcoming", "2027-01-31"), late = ret("2026-06", "overdue", "2026-07-31"), later = ret("2026-09", "overdue", "2026-10-31"), owed = ret("2026-03", "filed", "2026-04-30");
    expect(mainReturn([running, later, late, owed], "2026", "2026")).toBe(late);
    expect(mainReturn([running, owed], "2026", "2026")).toBe(running);
    expect(mainReturn([ret("2025-03", "paid", "2025-04-30"), ret("2025-12", "paid", "2026-01-31"), running], "2025", "2026")?.period.id).toBe("2025-12");
    expect(mainReturn([], "2026", "2026")).toBeNull();
    expect(otherReturns([running, later, late, owed], late, "2026").map((r) => r.state)).toEqual(["overdue", "filed", "upcoming"]);
  });

  it("the boxes add up to the last one, whatever happened", () => {
    for (const net of [600, -400, 1000, 1500]) {
      const boxes = taxBoxes(ret("a", "due", "x", { netCents: net })), total = boxes.at(-1)!;
      const less = boxes.find((b) => b.id === "less");
      const signed = 1000 + (less ? (less.label.startsWith("Plus") ? less.cents : -less.cents) : 0);
      expect(signed).toBe(net); expect(total.cents).toBe(Math.abs(net));
      expect(total.label).toBe(net < 0 ? "Comes back to you" : "You send");
    }
    expect(taxBoxes(ret("a", "due", "x", { office: { id: "us-TX", name: "Texas", tax: "Sales tax" } })).map((b) => b.id)).toEqual(["sold", "net"]);
  });

  it("a sent return shows what was sent", () => {
    expect(sentOrNow(ret("a", "paid", "x", { saved: { filedAt: "2026-04-01", netCents: 512 } }))).toBe(512);
    expect(sentOrNow(ret("a", "due", "x"))).toBe(600);
  });

  it("never saves a tax as big as the price, and leaves other costs alone", () => {
    const tc = { businessExpenses: [{ id: 1, amount: 10 }, { id: 2, amount: 10 }, { id: 3, amount: 10 }] };
    expect(withCostTax(tc, { 1: "10", 2: "1.155" }).businessExpenses).toEqual([{ id: 1, amount: 10 }, { id: 2, amount: 10, taxPaid: 1.16, noTax: false }, { id: 3, amount: 10 }]);
  });

  it("a refund goes back out of both the sales and the tax", () => {
    const b = behindReturn([{ kind: "Refund", orderId: "9", date: "2026-11-02", salesCents: 0, discountsCents: 0, taxes: {}, taxBack: { HST: 130 }, salesBackCents: 1000 } as any], { businessExpenses: [{ id: 1, date: "2026-11-01", desc: "Tape", amount: 10, taxPaid: 1 }, { id: 2, date: "2026-12-01", desc: "x", amount: 10, taxPaid: 1 }] }, "2026-11-01", "2026-11-30");
    expect(b.sales[0]).toMatchObject({ cents: -1000, taxCents: -130 }); expect(b.costs).toHaveLength(1);
  });
});

it("reconciles tax credits to receipts, excluding missing rates and cleared tax", async () => {
  const { taxPaidOnCosts } = await import("./salesTaxReturns");
  const date = "2026-08-10";
  const row = { date, amount: 100, currency: "USD", taxPaid: 4 };
  const tc = withCostTax({ businessExpenses: [
    { ...row, id: 1, fxMissing: true }, { ...row, id: 2, baseAmount: 135 }, { ...row, id: 3, fxRate: 1.4 },
  ] }, { 3: "none" });
  expect(taxPaidOnCosts(tc, date, date)).toBe(540);
  expect(behindReturn([], tc, date, date).costs).toMatchObject([{ id: "2", cents: 13500, taxCents: 540 }]);
});
