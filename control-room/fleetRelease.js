// Fleet version distribution, release ring overrides, and release window summary (E2).
import { releaseWindowAt } from "../services/release-runner/releaseWindow.js";
import { ControlError } from "./controlRoom.js";

export const RING_RECORD = "releaseRings";
export const RINGS = Object.freeze(["test", "canary", "general", "pinned"]);
export const ASSIGNABLE_RINGS = Object.freeze(["canary", "general", "pinned"]);

/** Reads per-shop release ring overrides from platformState. */
export async function readRingOverrides(platformState) {
  const saved = platformState ? await platformState.get(RING_RECORD) : null;
  return saved?.shops && typeof saved.shops === "object" ? saved.shops : {};
}

/** Saves a release ring assignment ("canary" | "general" | "pinned") for one shop. */
export async function saveShopRing(platformState, { shopId, ring, by, at }) {
  if (!platformState) throw new ControlError(503, "Platform state isn't set up here.");
  if (!ASSIGNABLE_RINGS.includes(ring)) throw new ControlError(400, "Pick canary, general, or pinned.");
  const current = await readRingOverrides(platformState);
  const next = { ...current, [shopId]: { ring, by: by ?? null, at } };
  await platformState.set(RING_RECORD, { shops: next });
  return { shopId, ring };
}

/** Summarizes live fleet versions, ring counts, lagging shops, and the current release window. */
export function summarizeFleet({ rows = [], ringOverrides = {}, now = new Date() } = {}) {
  const live = rows.filter((r) => r && r.status === "live" && r.closing?.stage !== "deleted");
  const versionBuckets = new Map();
  const ringCounts = { test: 0, canary: 0, general: 0, pinned: 0 };
  let latestVersion = null;
  let latestAt = -1;

  for (const row of live) {
    const ring = row.testShop ? "test" : (ringOverrides[row.shopId]?.ring ?? "general");
    ringCounts[RINGS.includes(ring) ? ring : "general"] += 1;

    const ver = row.release?.version || "none";
    const bucket = versionBuckets.get(ver) ?? { version: ver, count: 0, shopIds: [] };
    bucket.count += 1;
    bucket.shopIds.push(row.shopId);
    versionBuckets.set(ver, bucket);

    if (row.release?.version) {
      const updatedMs = Date.parse(row.release.updatedAt ?? "") || 0;
      if (updatedMs > latestAt || (updatedMs === latestAt && String(row.release.version) > String(latestVersion ?? ""))) {
        latestAt = updatedMs;
        latestVersion = row.release.version;
      }
    }
  }

  const totalLive = live.length;
  const versions = [...versionBuckets.values()]
    .map((b) => ({ ...b, pct: totalLive ? Math.round((b.count / totalLive) * 100) : 0 }))
    .sort((a, b) => b.count - a.count || a.version.localeCompare(b.version));

  const laggingShops = latestVersion
    ? live.filter((r) => r.release?.version && r.release.version !== latestVersion).map((r) => ({ shopId: r.shopId, pressName: r.pressName ?? r.shopId, version: r.release.version }))
    : [];

  return {
    totalLive,
    latestVersion,
    laggingCount: laggingShops.length,
    laggingShops: laggingShops.slice(0, 20),
    versions,
    ringCounts,
    window: releaseWindowAt(now),
  };
}
