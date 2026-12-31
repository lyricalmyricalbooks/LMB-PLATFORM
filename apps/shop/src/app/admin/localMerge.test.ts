import { describe, expect, it } from "vitest";
import { mergeLocal } from "./localMerge";
import type { LocalFulfillmentConfig } from "../../shared/localFulfillment";

const spot = (id: string, more = {}) => ({ id, enabled: true, name: id, price: 0, address: { street: "1 Main St", city: "Hamilton", state: "ON", zip: "L8P 1A1", country: "Canada" }, ...more });
const area = (id: string, more = {}) => ({ id, enabled: true, name: id, price: 6, minimumSubtotal: 0, postalPrefixes: ["L8P"], postalCodes: [], ...more });
const config = (more: Partial<LocalFulfillmentConfig> = {}): LocalFulfillmentConfig => ({ enabled: true, pickupLocations: [spot("shop")], deliveryZones: [], ...more });

describe("pickup and delivery saved by two people", () => {
  it("keeps an area somebody else added while this page only changed the pickup hours", () => {
    const opened = config(), mine = config({ pickupLocations: [spot("shop", { hours: "Sat 10 to 4" })] }), saved = config({ deliveryZones: [area("bike")] });
    expect(mergeLocal(opened, mine, saved)).toEqual(config({ pickupLocations: [spot("shop", { hours: "Sat 10 to 4" })], deliveryZones: [area("bike")] }));
  });
  it("takes off only what was taken off here, and never brings back what somebody else took off", () => {
    const opened = config({ pickupLocations: [spot("a"), spot("b"), spot("c")] });
    const out = mergeLocal(opened, config({ pickupLocations: [spot("a"), spot("c")] }), config({ pickupLocations: [spot("b"), spot("c")] }));
    expect(out.pickupLocations.map((r) => r.id)).toEqual(["c"]);
  });
  it("keeps this page's order when it was moved here, and the switch the way it was last pressed", () => {
    const opened = config({ pickupLocations: [spot("a"), spot("b")] });
    const moved = mergeLocal(opened, config({ pickupLocations: [spot("b"), spot("a")] }), config({ enabled: false, pickupLocations: [spot("a"), spot("b"), spot("new")] }));
    expect(moved.pickupLocations.map((r) => r.id)).toEqual(["b", "a", "new"]);
    expect(moved.enabled).toBe(false);
    expect(mergeLocal(opened, { ...opened, enabled: false }, opened).enabled).toBe(false);
  });
  it("changes nothing when nobody else saved", () => {
    const opened = config(), mine = config({ deliveryZones: [area("bike")] });
    expect(mergeLocal(opened, mine, opened)).toEqual(mine);
  });
});
