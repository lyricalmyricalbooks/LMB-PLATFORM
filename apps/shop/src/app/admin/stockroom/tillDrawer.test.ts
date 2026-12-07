import { describe, expect, it } from "vitest";
import { FREE_COPY, type TillSale } from "./till";
import { buildDailyZReport, openCashDrawer, reconcileCashDrawer, recordDrawerMovement } from "./tillDrawer";

describe("tillDrawer", () => {
  it("tracks float, cash sales, refunds, drops, payouts, and variance status", () => {
    let drawer = openCashDrawer({
      id: "drawer-1",
      openingFloatCents: 10000,
      currency: "CAD",
      openedBy: "staff_1",
      openedAt: "2026-12-06T09:00:00Z",
    });
    drawer = recordDrawerMovement(drawer, { kind: "cash_sale", amountCents: 5000, note: "POS-1", at: "2026-12-06T10:00:00Z" });
    drawer = recordDrawerMovement(drawer, { kind: "cash_refund", amountCents: 1000, note: "Refund", at: "2026-12-06T11:00:00Z" });
    drawer = recordDrawerMovement(drawer, { kind: "cash_drop", amountCents: 2000, note: "Safe drop", at: "2026-12-06T12:00:00Z" });
    drawer = recordDrawerMovement(drawer, { kind: "payout", amountCents: 500, note: "Tape", at: "2026-12-06T13:00:00Z" });

    // Expected: 10000 + 5000 - 1000 - 2000 - 500 = 11500
    const balanced = reconcileCashDrawer(drawer, { actualCashCents: 11500, closedBy: "staff_1", closedAt: "2026-12-06T18:00:00Z" });
    expect(balanced.expectedCashCents).toBe(11500);
    expect(balanced.varianceCents).toBe(0);
    expect(balanced.status).toBe("balanced");

    const short = reconcileCashDrawer(drawer, { actualCashCents: 11200, closedBy: "staff_1", closedAt: "2026-12-06T18:00:00Z" });
    expect(short.status).toBe("short");
    expect(short.varianceCents).toBe(-300);

    const over = reconcileCashDrawer(drawer, { actualCashCents: 11700, closedBy: "staff_1", closedAt: "2026-12-06T18:00:00Z" });
    expect(over.status).toBe("over");
    expect(over.varianceCents).toBe(200);
  });

  it("builds daily Z-report and bookkeeping rows while keeping free copies at zero income", () => {
    const drawer = openCashDrawer({
      id: "drawer-2",
      openingFloatCents: 5000,
      currency: "CAD",
      openedBy: "staff_1",
      openedAt: "2026-12-06T09:00:00Z",
    });
    const rec = reconcileCashDrawer(drawer, { actualCashCents: 5000, closedBy: "staff_1", closedAt: "2026-12-06T18:00:00Z" });
    const sales: TillSale[] = [
      {
        num: "POS-1",
        at: 1000,
        day: "2026-12-06",
        method: "Card",
        fair: "Fair",
        lines: [{ bookId: "b1", title: "Book 1", qty: 2, price: 20, cur: "CAD", rowId: "r1" }],
      },
      {
        num: "POS-2",
        at: 2000,
        day: "2026-12-06",
        method: FREE_COPY,
        fair: "Fair",
        lines: [{ bookId: "b2", title: "Zine", qty: 1, price: 0, cur: "CAD", rowId: "r2" }],
      },
    ];

    const z = buildDailyZReport({ drawer, reconciliation: rec, sales, day: "2026-12-06", currency: "CAD" });
    expect(z.saleCount).toBe(2);
    expect(z.freeCopiesCount).toBe(1);
    expect(z.grossSalesCents).toBe(4000);
    expect(z.byMethodCents).toEqual({ Card: 4000, [FREE_COPY]: 0 });
    expect(z.bookkeepingRows).toHaveLength(2);
  });
});
