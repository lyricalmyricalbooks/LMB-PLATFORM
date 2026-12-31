import type { DeliveryZone, LocalFulfillmentConfig, PickupLocation } from "../../shared/localFulfillment";

type Entry = PickupLocation | DeliveryZone;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** One list: what this page changed since it opened, on top of what is saved now. */
function mergeList<T extends Entry>(base: T[], mine: T[], saved: T[]): T[] {
  const was = new Map(base.map((r) => [r.id, r])), now = new Map(mine.map((r) => [r.id, r])), there = new Map(saved.map((r) => [r.id, r]));
  // Changed here: this page's words. Untouched here: whatever is saved now, gone included. Taken off here: gone.
  const keep = (id: string): T | undefined => {
    const here = now.get(id), before = was.get(id);
    if (!here) return before ? undefined : there.get(id);
    return before && same(here, before) ? there.get(id) : here;
  };
  const moved = !same(mine.filter((r) => was.has(r.id)).map((r) => r.id), base.filter((r) => now.has(r.id)).map((r) => r.id));
  const [first, then] = moved ? [mine, saved] : [saved, mine];
  return [...new Set([...first, ...then].map((r) => r.id))].map(keep).filter((r): r is T => !!r);
}

/**
 * Pickup and local delivery saved from a page that opened a while ago. Somebody else may have added a spot since, so only what
 * was changed here is changed there. `base` is what this page opened with (or last saved), `saved` what the shop has now.
 */
export function mergeLocal(base: LocalFulfillmentConfig, mine: LocalFulfillmentConfig, saved: LocalFulfillmentConfig): LocalFulfillmentConfig {
  return {
    ...mine,
    enabled: mine.enabled === base.enabled ? saved.enabled : mine.enabled,
    pickupLocations: mergeList(base.pickupLocations, mine.pickupLocations, saved.pickupLocations),
    deliveryZones: mergeList(base.deliveryZones, mine.deliveryZones, saved.deliveryZones),
  };
}
