// SaaS revenue intelligence, unit economics, and weekly digest summary for Revenue & Costs (E3).
import { billingCurrency, monthlyCents, todaySummary } from "./today.js";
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

  const currency = String(today.currency ?? "CAD").toUpperCase();
  const mrrCents = today.monthlyIncome;
  let homePaying = 0;
  let comparable = true;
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

    // Registry budget notices use costAmount. Older display rows use amount.
    const amount = row.spending?.costAmount ?? row.spending?.amount;
    const costCurrency = String(row.spending?.currency || currency).toUpperCase();
    const cost = Number.isFinite(amount) ? Math.round(amount * 100) : 0;
    const costCents = costCurrency === currency ? cost : 0;
    totalCostCents += costCents;

    const revCents = monthlyCents(row, settings);
    const planCurrency = billingCurrency(row, settings);
    // A home-currency margin needs both sides of each included shop in that currency.
    const revenueCurrency = revCents ? planCurrency : currency;
    if (cost && costCurrency !== revenueCurrency && [costCurrency, revenueCurrency].includes(currency)) comparable = false;
    if (revCents > 0) {
      payingCount += 1;
      if (isRecent30(row.createdAt)) newPaid30d += 1;
      if (planCurrency !== currency) continue;
      homePaying += 1;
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
  const arpuCents = homePaying ? Math.round(mrrCents / homePaying) : 0;
  const grossMarginPct = comparable && mrrCents > 0 ? Math.round(((mrrCents - totalCostCents) / mrrCents) * 100) : null;
  const denom = payingCount + trialCount;
  const trialConversionPct = denom > 0 ? Math.round((payingCount / denom) * 100) : 0;

  return {
    currency,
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
