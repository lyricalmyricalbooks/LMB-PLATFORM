// SaaS revenue intelligence, unit economics, and weekly digest summary for Revenue & Costs (E3).
import { monthlyCents, todaySummary } from "./today.js";
import { summaryOf } from "./weeklySummary.js";

const DAY = 86_400_000;

/**
 * Computes executive SaaS metrics (MRR, ARPU, trial conversion, platform gross margin, low-margin watch)
 * from registry rows and platform settings without touching billing records.
 */
export function computeRevenueIntel({ rows = [], settings = {}, now = new Date() } = {}) {
  const today = todaySummary({ rows, settings, now });
  const digest = summaryOf(rows, settings, now);
  const shops = rows.filter((r) => r && r.testShop !== true);
  const nowMs = now.getTime();
  const isRecent30 = (iso) => Boolean(iso) && nowMs - Date.parse(iso) <= 30 * DAY;

  let mrrCents = 0;
  let payingCount = 0;
  let trialCount = 0;
  let newPaid30d = 0;
  let churned30d = 0;
  let totalCostCents = 0;
  const lowMarginShops = [];

  for (const row of shops) {
    const status = row.billing?.status;
    if (status === "trialing") trialCount += 1;
    if (isRecent30(row.billing?.leaving?.at) && !row.billing?.leaving?.keptAt) churned30d += 1;

    const costCents = Number.isFinite(row.spending?.amount) ? Math.round(row.spending.amount * 100) : 0;
    totalCostCents += costCents;

    const revCents = monthlyCents(row, settings);
    if (revCents > 0) {
      payingCount += 1;
      mrrCents += revCents;
      if (isRecent30(row.createdAt)) newPaid30d += 1;
      const ratio = costCents / revCents;
      if (ratio >= 0.4) {
        lowMarginShops.push({
          shopId: row.shopId,
          pressName: row.pressName ?? row.shopId,
          revenueCents: revCents,
          costCents,
          marginPct: Math.round((1 - ratio) * 100),
        });
      }
    }
  }

  lowMarginShops.sort((a, b) => a.marginPct - b.marginPct);
  const arpuCents = payingCount ? Math.round(mrrCents / payingCount) : 0;
  const grossMarginPct = mrrCents > 0 ? Math.round(((mrrCents - totalCostCents) / mrrCents) * 100) : 100;
  const denom = payingCount + trialCount;
  const trialConversionPct = denom > 0 ? Math.round((payingCount / denom) * 100) : 0;

  return {
    currency: today.currency ?? "CAD",
    mrrCents,
    payingCount,
    trialCount,
    liveCount: today.counts.live,
    arpuCents,
    newPaid30d,
    churned30d,
    trialConversionPct,
    totalCostCents,
    grossMarginPct,
    lowMarginShops: lowMarginShops.slice(0, 15),
    weeklyDigest: digest,
  };
}
