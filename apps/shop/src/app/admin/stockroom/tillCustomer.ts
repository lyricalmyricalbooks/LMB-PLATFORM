export interface TillGiftCard {
  code: string;
  balanceCents: number;
  currency: string;
}

export interface TillCustomerProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  qrCode?: string;
  storeCreditCents: number;
  loyaltyPoints: number;
  giftCards: TillGiftCard[];
}

export interface CounterBalanceApplication {
  totalCents: number;
  giftCardAppliedCents: number;
  storeCreditAppliedCents: number;
  loyaltyPointsUsed: number;
  loyaltyAppliedCents: number;
  remainingDueCents: number;
  updatedBalances: {
    storeCreditCents: number;
    loyaltyPoints: number;
    giftCards: TillGiftCard[];
  };
}

const digitsOnly = (value: string | undefined) => String(value || "").replace(/\D/g, "");

/**
 * Looks up a customer at the till by QR code, email, name, or phone number.
 */
export function lookupTillCustomer(
  customers: TillCustomerProfile[],
  query: string,
): TillCustomerProfile[] {
  const raw = String(query || "").trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const qrId = lower.startsWith("cust:") ? lower.slice(5).trim() : "";

  const exact = customers.filter(
    (c) =>
      (c.qrCode && c.qrCode.trim().toLowerCase() === lower) ||
      (qrId && c.id.toLowerCase() === qrId) ||
      c.email.trim().toLowerCase() === lower,
  );
  if (exact.length) return exact;

  const qDigits = digitsOnly(raw);
  return customers.filter((c) => {
    if (c.name.toLowerCase().includes(lower)) return true;
    if (c.email.toLowerCase().includes(lower)) return true;
    if (qDigits.length >= 4 && digitsOnly(c.phone).includes(qDigits)) return true;
    return false;
  });
}

/**
 * Applies a shopper's gift card, store credit, and loyalty points against an in-person total
 * using integer cents, without ever overdrafting balances or over-applying past totalCents.
 */
export function applyCounterBalances(opts: {
  totalCents: number;
  currency: string;
  customer: TillCustomerProfile;
  useStoreCredit?: boolean;
  useLoyaltyPoints?: boolean;
  giftCardCode?: string;
  pointValueCents?: number;
}): CounterBalanceApplication {
  const totalCents = Math.max(0, Math.round(opts.totalCents));
  const currency = String(opts.currency || "CAD").toUpperCase();
  const pointValueCents = Math.max(1, Math.round(opts.pointValueCents ?? 1));
  let remaining = totalCents;

  let giftCardAppliedCents = 0;
  const targetCode = String(opts.giftCardCode || "").trim().toLowerCase();
  const updatedGiftCards = opts.customer.giftCards.map((gc) => {
    if (!targetCode || gc.code.trim().toLowerCase() !== targetCode) return { ...gc };
    if (String(gc.currency || "").toUpperCase() !== currency) return { ...gc };
    const available = Math.max(0, Math.floor(gc.balanceCents));
    const take = Math.min(remaining, available);
    giftCardAppliedCents += take;
    remaining -= take;
    return { ...gc, balanceCents: available - take };
  });

  let storeCreditAppliedCents = 0;
  let nextStoreCredit = Math.max(0, Math.floor(opts.customer.storeCreditCents));
  if (opts.useStoreCredit && remaining > 0 && nextStoreCredit > 0) {
    storeCreditAppliedCents = Math.min(remaining, nextStoreCredit);
    nextStoreCredit -= storeCreditAppliedCents;
    remaining -= storeCreditAppliedCents;
  }

  let loyaltyPointsUsed = 0;
  let loyaltyAppliedCents = 0;
  let nextPoints = Math.max(0, Math.floor(opts.customer.loyaltyPoints));
  if (opts.useLoyaltyPoints && remaining > 0 && nextPoints > 0) {
    const maxAffordablePoints = Math.floor(remaining / pointValueCents);
    loyaltyPointsUsed = Math.min(nextPoints, maxAffordablePoints);
    loyaltyAppliedCents = loyaltyPointsUsed * pointValueCents;
    nextPoints -= loyaltyPointsUsed;
    remaining -= loyaltyAppliedCents;
  }

  return {
    totalCents,
    giftCardAppliedCents,
    storeCreditAppliedCents,
    loyaltyPointsUsed,
    loyaltyAppliedCents,
    remainingDueCents: remaining,
    updatedBalances: {
      storeCreditCents: nextStoreCredit,
      loyaltyPoints: nextPoints,
      giftCards: updatedGiftCards,
    },
  };
}
