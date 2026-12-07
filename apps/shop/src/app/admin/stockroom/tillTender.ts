import type { TillSale } from "./till";

export const QUICK_TIP_PERCENTS = [0, 10, 15, 20] as const;

export type TenderMethod =
  | "Cash"
  | "Card"
  | "Stripe QR"
  | "Gift Card"
  | "Store Credit"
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

export interface TillReceiptOutput {
  receiptNumber: string;
  receiptUrl: string;
  qrPayload: string;
  emailSubject: string;
  emailBody: string;
  smsText: string;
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
 * Validates split-tender payments (Cash, Card, Gift Card, Store Credit, etc.) and calculates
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

function formatMoney(cents: number, currency: string): string {
  const code = String(currency || "CAD").toUpperCase();
  return `${code} ${(cents / 100).toFixed(2)}`;
}

/**
 * Builds QR, email, and SMS receipts for an in-person sale.
 */
export function buildTillReceipt(opts: {
  sale: Pick<TillSale, "num" | "day" | "lines">;
  shopName: string;
  shopUrl: string;
  currency: string;
  subtotalCents: number;
  tipCents: number;
  tenders: SplitTenderEntry[];
}): TillReceiptOutput {
  const baseUrl = String(opts.shopUrl || "").replace(/\/+$/, "");
  const receiptUrl = `${baseUrl}/receipt/${encodeURIComponent(opts.sale.num)}`;
  const totalCents = Math.max(0, Math.round(opts.subtotalCents)) + Math.max(0, Math.round(opts.tipCents));
  const totalLabel = formatMoney(totalCents, opts.currency);

  const linesText = opts.sale.lines
    .map((l) => `- ${l.qty} x ${l.title} (${formatMoney(Math.round(l.price * 100), l.cur)})`)
    .join("\n");
  const tenderText = opts.tenders
    .map((t) => `${t.method}: ${formatMoney(t.amountCents, opts.currency)}`)
    .join(", ");

  const emailSubject = `${opts.shopName} receipt ${opts.sale.num}`;
  const emailBody = [
    `Thank you for visiting ${opts.shopName} on ${opts.sale.day}.`,
    `Receipt: ${opts.sale.num}`,
    linesText,
    `Tip: ${formatMoney(opts.tipCents, opts.currency)}`,
    `Total: ${totalLabel}`,
    `Paid via: ${tenderText}`,
    `View receipt: ${receiptUrl}`,
  ].join("\n");

  const smsBase = `${opts.shopName} ${opts.sale.num}: ${totalLabel}. Receipt: ${receiptUrl}`;
  const smsText = smsBase.length <= 160 ? smsBase : `${opts.sale.num} (${totalLabel}): ${receiptUrl}`.slice(0, 160);

  return {
    receiptNumber: opts.sale.num,
    receiptUrl,
    qrPayload: receiptUrl,
    emailSubject,
    emailBody,
    smsText,
  };
}
