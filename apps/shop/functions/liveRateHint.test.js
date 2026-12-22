import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const { liveRateCountries, tellWebsiteLiveRates } = createRequire(import.meta.url)("./liveRateHint.js");

function website(data) {
  const writes = [];
  const ref = { get: async () => ({ exists: !!data, data: () => data }), set: async (v, o) => { writes.push([v, o]); } };
  return { writes, db: { collection: () => ({ doc: () => ref }) } };
}

describe("where checkout shows live carrier prices, told to the website", () => {
  it("lists the ticked countries only while live prices are on", () => {
    expect(liveRateCountries({ dynamicRatesEnabled: true, dynamicRateCountries: ["US", "CA", "US", "x"] })).toEqual(["CA", "US"]);
    expect(liveRateCountries({ dynamicRatesEnabled: false, dynamicRateCountries: ["US"] })).toEqual([]);
    expect(liveRateCountries(undefined)).toEqual([]);
  });
  it("writes only a change, beside the other settings", async () => {
    const on = { dynamicRatesEnabled: true, dynamicRateCountries: ["US"] };
    const a = website({}); await tellWebsiteLiveRates(a.db, on);
    expect(a.writes).toEqual([[{ liveRateCountries: ["US"] }, { merge: true }]]);
    const b = website({ liveRateCountries: ["US"] }); await tellWebsiteLiveRates(b.db, on);
    const c = website(null); await tellWebsiteLiveRates(c.db, {});
    expect([...b.writes, ...c.writes]).toEqual([]);
    const d = website({ liveRateCountries: ["US"] }); await tellWebsiteLiveRates(d.db, {});
    expect(d.writes[0][0]).toEqual({ liveRateCountries: [] });
  });
  it("never fails the owner's change", async () => {
    await expect(tellWebsiteLiveRates({ collection: () => { throw new Error("down"); } }, {})).resolves.toBeUndefined();
  });
});
