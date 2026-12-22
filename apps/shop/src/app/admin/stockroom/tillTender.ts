export const QUICK_TIP_PERCENTS = [0, 10, 15, 20] as const;

export type TenderMethod =
  | "Cash"
  | "Card"
  | "Stripe QR"
  | "Bank Transfer";

export interface SplitTenderEntry {
  method: TenderMethod;
  amountCents: number;
  reference?: string;
}

export interface SplitTenderValidation {
  valid: boolean;
  error?: string;
  totalDueCents: number;
  paidCents: number;
  remainingCents: number;
  changeDueCents: number;
  covered: boolean;
  breakdown: Record<string, number>;
}

/**
 * Computes integer tip cents from either a custom cent amount or a quick tip percentage.
 */
export function computeTipCents(
  subtotalCents: number,
  choice: { percent?: number; customCents?: number },
): number {
  const sub = Math.max(0, Math.round(subtotalCents));
  if (typeof choice.customCents === "number" && Number.isFinite(choice.customCents)) {
    return Math.max(0, Math.round(choice.customCents));
  }
  const pct = typeof choice.percent === "number" && Number.isFinite(choice.percent)
    ? Math.max(0, choice.percent)
    : 0;
  return Math.round(sub * (pct / 100));
}

/**
 * Validates split-tender payments (Cash, Card, QR) and calculates
 * cash change due while rejecting non-cash overpayment.
 */
export function validateSplitTender(
  totalDueCents: number,
  tenders: SplitTenderEntry[],
): SplitTenderValidation {
  const due = Math.max(0, Math.round(totalDueCents));
  const breakdown: Record<string, number> = {};
  let paidCents = 0;
  let nonCashCents = 0;

  for (const t of tenders) {
    if (!Number.isInteger(t.amountCents) || t.amountCents < 0) {
      return {
        valid: false,
        error: "Tender amounts must be whole non-negative cents.",
        totalDueCents: due,
        paidCents: 0,
        remainingCents: due,
        changeDueCents: 0,
        covered: false,
        breakdown: {},
      };
    }
    paidCents += t.amountCents;
    if (t.method !== "Cash") nonCashCents += t.amountCents;
    breakdown[t.method] = (breakdown[t.method] || 0) + t.amountCents;
  }

  if (nonCashCents > due) {
    return {
      valid: false,
      error: "Non-cash tender cannot exceed the total due.",
      totalDueCents: due,
      paidCents,
      remainingCents: 0,
      changeDueCents: 0,
      covered: false,
      breakdown,
    };
  }

  const remainingCents = Math.max(0, due - paidCents);
  const changeDueCents = Math.max(0, paidCents - due);
  return {
    valid: true,
    totalDueCents: due,
    paidCents,
    remainingCents,
    changeDueCents,
    covered: remainingCents === 0,
    breakdown,
  };
}
