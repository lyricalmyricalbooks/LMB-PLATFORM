// Fleet-wide custom domain, SSL state, expiry, and external pipes summary (P1 + P6).
import { payoutsPaused } from "./today.js";
import { switchWaiting } from "./providerSwitch.js";

export const EXPIRY_SOON_DAYS = 30;
const DAY_MS = 86_400_000;

/** Summarizes every non-free custom domain across live/non-deleted shops and external-pipe alerts. */
export function summarizeDomainsFleet({ rows = [], now = new Date() } = {}) {
  const nowMs = now.getTime();
  const domains = [];
  let payoutsPausedCount = 0;
  let switchingCount = 0;

  for (const row of rows) {
    if (!row || row.closing?.stage === "deleted") continue;
    if (payoutsPaused(row)) payoutsPausedCount += 1;
    if (switchWaiting(row)) switchingCount += 1;

    const custom = [
      ...(Array.isArray(row.domains) ? row.domains.filter((d) => d && !d.free) : []),
      ...(Array.isArray(row.sampleDomains) ? row.sampleDomains : []),
    ];
    for (const d of custom) {
      if (!d?.name) continue;
      const rawState = String(d.state ?? "connecting").toLowerCase();
      const isDown = Boolean(d.downSince || d.brokeAt) || rawState === "down" || rawState === "failed";
      const state = isDown ? "down" : rawState === "live" ? "live" : rawState === "securing" ? "securing" : "connecting";
      const expMs = d.expiresAt ? Date.parse(d.expiresAt) : NaN;
      const daysUntilExpiry = Number.isFinite(expMs) ? Math.ceil((expMs - nowMs) / DAY_MS) : null;
      const expiringSoon = daysUntilExpiry !== null && daysUntilExpiry <= EXPIRY_SOON_DAYS;
      domains.push({
        shopId: row.shopId,
        pressName: row.pressName ?? row.shopId,
        testShop: row.testShop === true,
        domain: d.name,
        state,
        seller: d.seller ?? null,
        expiresAt: d.expiresAt ?? null,
        daysUntilExpiry,
        expiringSoon,
      });
    }
  }

  const rank = (d) => (d.state === "down" ? 0 : d.expiringSoon ? 1 : d.state !== "live" ? 2 : 3);
  domains.sort((a, b) => rank(a) - rank(b) || a.domain.localeCompare(b.domain));

  const counts = {
    total: domains.length,
    live: domains.filter((d) => d.state === "live").length,
    pending: domains.filter((d) => d.state === "connecting" || d.state === "securing").length,
    down: domains.filter((d) => d.state === "down").length,
    expiringSoon: domains.filter((d) => d.expiringSoon).length,
  };

  return {
    counts,
    domains,
    externalPipes: {
      payoutsPaused: payoutsPausedCount,
      switchingProviders: switchingCount,
      downDomains: counts.down,
      expiringDomains: counts.expiringSoon,
    },
  };
}
