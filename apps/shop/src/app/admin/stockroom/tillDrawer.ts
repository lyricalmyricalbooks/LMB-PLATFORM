export type DrawerMovementKind = "cash_sale" | "cash_refund" | "cash_drop" | "payout";

export interface DrawerMovement {
  kind: DrawerMovementKind;
  amountCents: number;
  note: string;
  at: string;
}

export interface CashDrawerState {
  id: string;
  openingFloatCents: number;
  currency: string;
  openedBy: string;
  openedAt: string;
  movements: DrawerMovement[];
}

export interface DrawerReconciliation {
  drawerId: string;
  openingFloatCents: number;
  cashSalesCents: number;
  cashRefundsCents: number;
  cashDropsCents: number;
  payoutsCents: number;
  expectedCashCents: number;
  actualCashCents: number;
  varianceCents: number;
  status: "balanced" | "over" | "short";
  closedBy: string;
  closedAt: string;
}

export function openCashDrawer(opts: {
  id: string;
  openingFloatCents: number;
  currency: string;
  openedBy: string;
  openedAt: string;
}): CashDrawerState {
  return {
    id: opts.id,
    openingFloatCents: Math.max(0, Math.round(opts.openingFloatCents)),
    currency: String(opts.currency || "CAD").toUpperCase(),
    openedBy: opts.openedBy,
    openedAt: opts.openedAt,
    movements: [],
  };
}

export function recordDrawerMovement(
  drawer: CashDrawerState,
  movement: DrawerMovement,
): CashDrawerState {
  if (!Number.isInteger(movement.amountCents) || movement.amountCents <= 0) {
    throw new Error("Drawer movement amount must be a positive integer in cents.");
  }
  return {
    ...drawer,
    movements: [...drawer.movements, { ...movement }],
  };
}

export function reconcileCashDrawer(
  drawer: CashDrawerState,
  opts: { actualCashCents: number; closedBy: string; closedAt: string },
): DrawerReconciliation {
  let cashSalesCents = 0;
  let cashRefundsCents = 0;
  let cashDropsCents = 0;
  let payoutsCents = 0;

  for (const m of drawer.movements) {
    if (m.kind === "cash_sale") cashSalesCents += m.amountCents;
    else if (m.kind === "cash_refund") cashRefundsCents += m.amountCents;
    else if (m.kind === "cash_drop") cashDropsCents += m.amountCents;
    else if (m.kind === "payout") payoutsCents += m.amountCents;
  }

  const expectedCashCents =
    drawer.openingFloatCents + cashSalesCents - cashRefundsCents - cashDropsCents - payoutsCents;
  const actualCashCents = Math.max(0, Math.round(opts.actualCashCents));
  const varianceCents = actualCashCents - expectedCashCents;
  const status = varianceCents === 0 ? "balanced" : varianceCents > 0 ? "over" : "short";

  return {
    drawerId: drawer.id,
    openingFloatCents: drawer.openingFloatCents,
    cashSalesCents,
    cashRefundsCents,
    cashDropsCents,
    payoutsCents,
    expectedCashCents,
    actualCashCents,
    varianceCents,
    status,
    closedBy: opts.closedBy,
    closedAt: opts.closedAt,
  };
}
