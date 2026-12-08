// Founding offer seat counter and custom per-order fee audit (P4).
import { foundingOfferOf } from "../services/billing/founding.js";
import { feeForShop } from "../services/payments/fees.js";

/** Summarizes founding seats claimed/remaining and custom per-order fee overrides across shops. */
export function summarizePricingAudit({ rows = [], settings = {}, feeDefaults = { basisPoints: 0, refunded: false }, now = new Date() } = {}) {
  const offer = foundingOfferOf(settings);
  const foundingShops = [];
  const customFees = [];

  for (const row of rows) {
    if (!row || row.testShop === true || row.closing?.stage === "deleted") continue;
    const isFounding = row.billing?.founding === true || Number(row.billing?.percentOff) > 0;
    if (isFounding) {
      foundingShops.push({
        shopId: row.shopId,
        pressName: row.pressName ?? row.shopId,
        percentOff: row.billing?.percentOff ?? offer?.percentOff ?? 0,
        status: row.billing?.status ?? null,
      });
    }

    if (row.status === "live") {
      const fee = feeForShop(row, feeDefaults, now);
      const hasOverride = fee.basisPoints !== feeDefaults.basisPoints || fee.refunded !== feeDefaults.refunded || Boolean(row.platformFee?.next);
      if (hasOverride) {
        customFees.push({
          shopId: row.shopId,
          pressName: row.pressName ?? row.shopId,
          basisPoints: fee.basisPoints,
          refunded: fee.refunded,
          next: row.platformFee?.next ?? null,
        });
      }
    }
  }

  const limit = offer?.presses ?? 0;
  return {
    founding: {
      active: Boolean(offer),
      percentOff: offer?.percentOff ?? 0,
      limit,
      claimed: foundingShops.length,
      remaining: Math.max(0, limit - foundingShops.length),
      shops: foundingShops,
    },
    customFees,
    defaultFee: feeDefaults,
  };
}
