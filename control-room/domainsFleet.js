// Fleet-wide custom domain, SSL state, expiry, and external pipes summary (P1 + P6).
import { payoutsPaused } from "./today.js";
import { switchWaiting } from "./providerSwitch.js";

export const EXPIRY_SOON_DAYS = 30;
const DAY_MS = 86_400_000;
/** Whole days since `at`, or 0. */
const daysSince = (at, nowMs) => Math.max(0, Math.floor((nowMs - Date.parse(at ?? "")) / DAY_MS)) || 0;

function waiting(d, nowMs) {
  const stuckDays = daysSince(d.switchReadyAt ?? d.connect?.askedAt ?? d.addedAt, nowMs);
  const told = [d.switchEmailedAt, ...Object.values(d.reminded?.sent ?? {})].filter(Boolean).sort().at(-1) ?? null;
  return { needs: d.needs ?? null, stuckDays, remindedAt: told };
}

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
        seller: d.connect?.seller ?? d.seller ?? null,
        // An address that hasn't opened a day after the owner started: why, for how long, and whether we wrote to them.
        ...(state === "connecting" || state === "securing" ? waiting(d, nowMs) : {}),
        expiresAt: d.expiresAt ?? null,
        daysUntilExpiry,
        expiringSoon,
      });
    }
    // A name the owner went to buy: it has an owner now, and a day on it still isn't connected.
    const wanted = row.wantedDomain;
    const boughtDays = wanted?.boughtAt ? daysSince(wanted.boughtAt, nowMs) : 0;
    if (wanted?.name && boughtDays >= 1 && !custom.some((d) => d?.name === wanted.name)) {
      domains.push({ shopId: row.shopId, pressName: row.pressName ?? row.shopId, testShop: row.testShop === true, domain: wanted.name, state: "connecting", seller: null, expiresAt: null, daysUntilExpiry: null, expiringSoon: false,
        needs: { kind: "bought", left: 0 }, stuckDays: boughtDays, remindedAt: wanted.emailedAt ?? null });
    }
  }

  const rank = (d) => (d.state === "down" ? 0 : d.expiringSoon ? 1 : d.stuckDays ? 2 : d.state !== "live" ? 3 : 4);
  domains.sort((a, b) => rank(a) - rank(b) || (b.stuckDays ?? 0) - (a.stuckDays ?? 0) || a.domain.localeCompare(b.domain));

  const counts = {
    total: domains.length,
    live: domains.filter((d) => d.state === "live").length,
    pending: domains.filter((d) => d.state === "connecting" || d.state === "securing").length,
    stuck: domains.filter((d) => d.stuckDays).length,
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
