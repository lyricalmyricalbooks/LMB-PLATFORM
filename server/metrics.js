// Rolling 60-minute per-route RED (Rate, Errors, Duration) metrics ring buffer.
const WINDOW_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const MAX_SAMPLES_PER_BUCKET = 256;

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx]);
}

function normalizeRoute(path) {
  const clean = String(path ?? "/").split("?")[0].replace(/\/+$/, "") || "/";
  if (clean.startsWith("/api/payments/")) return "/api/payments/*";
  if (clean.startsWith("/api/apps/v1/")) return "/api/apps/v1/*";
  if (clean.startsWith("/.well-known/")) return "/.well-known/*";
  if (clean.startsWith("/api/control/")) return clean.split("/").slice(0, 4).join("/");
  if (clean.startsWith("/api/shop-billing/")) return "/api/shop-billing/*";
  return clean;
}

/**
 * Creates a rolling 60-minute RED metrics collector.
 */
export function createMetrics({ now = () => Date.now(), windowMs = WINDOW_MS } = {}) {
  const buckets = new Map(); // minuteKey -> { minuteMs, total, errors4xx, errors5xx, routes: Map<route, {...}> }

  function prune(nowMs) {
    const cutoff = nowMs - windowMs;
    for (const [key, bucket] of buckets) {
      if (bucket.minuteMs < cutoff) buckets.delete(key);
    }
  }

  function record({ route, status, durationMs }) {
    const nowMs = now();
    const minuteMs = Math.floor(nowMs / MINUTE_MS) * MINUTE_MS;
    prune(nowMs);

    let bucket = buckets.get(minuteMs);
    if (!bucket) {
      bucket = { minuteMs, total: 0, errors4xx: 0, errors5xx: 0, routes: new Map() };
      buckets.set(minuteMs, bucket);
    }

    const r = normalizeRoute(route);
    let rStats = bucket.routes.get(r);
    if (!rStats) {
      rStats = { count: 0, errors4xx: 0, errors5xx: 0, durations: [] };
      bucket.routes.set(r, rStats);
    }

    bucket.total += 1;
    rStats.count += 1;
    if (status >= 500) {
      bucket.errors5xx += 1;
      rStats.errors5xx += 1;
    } else if (status >= 400) {
      bucket.errors4xx += 1;
      rStats.errors4xx += 1;
    }

    const ms = Number(durationMs);
    if (Number.isFinite(ms) && ms >= 0 && rStats.durations.length < MAX_SAMPLES_PER_BUCKET) {
      rStats.durations.push(ms);
    }
  }

  function snapshot() {
    const nowMs = now();
    prune(nowMs);

    let total = 0;
    let errors4xx = 0;
    let errors5xx = 0;
    const allDurations = [];
    const byRoute = new Map();

    for (const bucket of buckets.values()) {
      total += bucket.total;
      errors4xx += bucket.errors4xx;
      errors5xx += bucket.errors5xx;
      for (const [route, stats] of bucket.routes) {
        let agg = byRoute.get(route);
        if (!agg) {
          agg = { route, count: 0, errors4xx: 0, errors5xx: 0, durations: [] };
          byRoute.set(route, agg);
        }
        agg.count += stats.count;
        agg.errors4xx += stats.errors4xx;
        agg.errors5xx += stats.errors5xx;
        for (const d of stats.durations) {
          allDurations.push(d);
          agg.durations.push(d);
        }
      }
    }

    allDurations.sort((a, b) => a - b);
    const availabilityPct = total > 0 ? Number((((total - errors5xx) / total) * 100).toFixed(2)) : 100;

    const routes = [...byRoute.values()]
      .map((agg) => {
        agg.durations.sort((a, b) => a - b);
        return {
          route: agg.route,
          count: agg.count,
          errors4xx: agg.errors4xx,
          errors5xx: agg.errors5xx,
          p50Ms: percentile(agg.durations, 50),
          p95Ms: percentile(agg.durations, 95),
          p99Ms: percentile(agg.durations, 99),
        };
      })
      .sort((a, b) => b.p95Ms - a.p95Ms || b.count - a.count)
      .slice(0, 25);

    return {
      windowMinutes: Math.round(windowMs / MINUTE_MS),
      capturedAt: new Date(nowMs).toISOString(),
      total,
      errors4xx,
      errors5xx,
      availabilityPct,
      p50Ms: percentile(allDurations, 50),
      p95Ms: percentile(allDurations, 95),
      p99Ms: percentile(allDurations, 99),
      routes,
    };
  }

  return { record, snapshot };
}
