// Custom per-order fee audit (P4).
import { feeForShop } from "../services/payments/fees.js";

/** Summarizes custom per-order fee overrides across shops. */
export function summarizePricingAudit({ rows = [], feeDefaults = { basisPoints: 0, refunded: false }, now = new Date() } = {}) {
  const customFees = [];

  for (const row of rows) {
    if (!row || row.testShop === true || row.closing?.stage === "deleted") continue;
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

  return {
    customFees,
    defaultFee: feeDefaults,
  };
}
