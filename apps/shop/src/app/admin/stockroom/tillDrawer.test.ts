import { describe, expect, it } from "vitest";
import { openCashDrawer, reconcileCashDrawer, recordDrawerMovement } from "./tillDrawer";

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

});
