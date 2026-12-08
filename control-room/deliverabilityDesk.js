// 7-day email deliverability & newsletter reputation desk (P3).
import { LIMITS } from "../services/email/reputation.js";

/** Summarizes 7-day email bounces, complaints, and paused newsletters across live shops. */
export async function summarizeDeliverability({ rows = [], delivery = null, newsletters = null } = {}) {
  const shops = [];
  let sentTotal = 0;
  let bouncedTotal = 0;
  let complainedTotal = 0;
  let paymentFailedTotal = 0;

  for (const row of rows) {
    if (!row || row.status !== "live" || row.closing?.stage === "deleted") continue;
    if (row.testShop === true && !row.newsletterPaused) continue;

    const counts = delivery ? await delivery(row.shopId).catch(() => null) : null;
    const emailCounts = counts?.email ?? { sent: 0, bounced: 0, complained: 0 };
    const payCounts = counts?.payments ?? { received: 0, failed: 0 };
    const paused = newsletters?.isPaused
      ? await newsletters.isPaused(row.shopId).catch(() => Boolean(row.newsletterPaused))
      : Boolean(row.newsletterPaused);

    const sent = Number(emailCounts.sent) || 0;
    const bounced = Number(emailCounts.bounced) || 0;
    const complained = Number(emailCounts.complained) || 0;
    const bounceRatePct = sent > 0 ? Math.round((bounced / sent) * 1000) / 10 : 0;
    const complaintRatePct = sent > 0 ? Math.round((complained / sent) * 10000) / 100 : 0;
    const atRisk = !paused && ((sent >= 5 && bounceRatePct > 2) || (sent >= 5 && complaintRatePct > 0.15));

    sentTotal += sent;
    bouncedTotal += bounced;
    complainedTotal += complained;
    paymentFailedTotal += Number(payCounts.failed) || 0;

    shops.push({
      shopId: row.shopId,
      pressName: row.pressName ?? row.shopId,
      paused,
      atRisk,
      sent,
      bounced,
      complained,
      bounceRatePct,
      complaintRatePct,
      paymentEventsFailed: Number(payCounts.failed) || 0,
    });
  }

  const rank = (s) => (s.paused ? 0 : s.atRisk ? 1 : 2);
  shops.sort((a, b) => rank(a) - rank(b) || b.bounceRatePct - a.bounceRatePct || b.sent - a.sent);

  return {
    limits: LIMITS,
    totals: {
      sent: sentTotal,
      bounced: bouncedTotal,
      complained: complainedTotal,
      bounceRatePct: sentTotal > 0 ? Math.round((bouncedTotal / sentTotal) * 1000) / 10 : 0,
      complaintRatePct: sentTotal > 0 ? Math.round((complainedTotal / sentTotal) * 10000) / 100 : 0,
      paymentEventsFailed: paymentFailedTotal,
    },
    pausedCount: shops.filter((s) => s.paused).length,
    atRiskCount: shops.filter((s) => s.atRisk).length,
    shops,
  };
}
