import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createUsLocalRates } = require("./usLocalRates");
const { ratesWithLocal } = require("./shared/usLocalTax");

const WA_RATES = { state: "WA", asOf: "2026-12-01", rates: { state: [[20000101, 99991231, 0.065, 0.065, 0, 0]], "p:63000": [[20000101, 99991231, 0.0405, 0.0405, 0, 0]], "p:57745": [[20000101, 99991231, 0.04, 0.04, 0, 0]] }, names: { "p:63000": "Seattle", "p:57745": "Renton" } };
const SITE = {
  "https://rates.example/us/index.json": { states: { WA: { zips: 2 } } },
  "https://rates.example/us/WA/rates.json": WA_RATES,
  "https://rates.example/us/WA/z/98101.json": { u: ["p:63000"] },
  "https://rates.example/us/WA/z/98056.json": { sets: [["p:57745"], ["p:63000"]], z: [[0], [1]] },
};

function fakeFetch(extra = {}) {
  const calls = [];
  const fetch = async (url) => {
    calls.push(String(url));
    const key = Object.keys(extra).find((k) => String(url).startsWith(k));
    const body = key ? extra[key] : SITE[String(url)];
    if (body instanceof Error) throw body;
    return { ok: body !== undefined, status: body === undefined ? 404 : 200, json: async () => body };
  };
  return { fetch, calls };
}
const quiet = { warn: () => {} };
const seattle = { street: "1301 2nd Ave", city: "Seattle", state: "Washington", zip: "98101", country: "United States" };

describe("usLocalRates", () => {
  it("reads the state files once and remembers the answer", async () => {
    const { fetch, calls } = fakeFetch();
    const rates = createUsLocalRates({ fetch, base: "https://rates.example", log: quiet });
    const first = await rates.rateFor(seattle, { state: "OR", zip: "97201", country: "United States" });
    expect(first).toMatchObject({ rate: 10.55, how: "zip", source: "state-files" });
    await rates.rateFor(seattle, null);
    await rates.rateFor(seattle, null);
    expect(calls.filter((u) => u.endsWith("98101.json"))).toHaveLength(1);
  });

  it("asks the Census which city a split ZIP code address is in", async () => {
    const census = { result: { addressMatches: [{ geographies: { Counties: [{ COUNTY: "033" }], "Incorporated Places": [{ PLACE: "57745" }] } }] } };
    const { fetch, calls } = fakeFetch({ "https://geocoding.geo.census.gov/": census });
    const rates = createUsLocalRates({ fetch, base: "https://rates.example", log: quiet });
    const found = await rates.rateFor({ street: "9 Elm St", city: "Renton", state: "WA", zip: "98056", country: "US" }, null);
    expect(found).toMatchObject({ rate: 10.5, how: "place" });
    expect(calls.some((u) => u.includes("geocoding.geo.census.gov"))).toBe(true);
  });

  it("charges the highest rate in the ZIP code when the Census can't say", async () => {
    const { fetch } = fakeFetch({ "https://geocoding.geo.census.gov/": new Error("down") });
    const rates = createUsLocalRates({ fetch, base: "https://rates.example", log: quiet });
    expect(await rates.rateFor({ street: "9 Elm St", state: "WA", zip: "98056", country: "US" }, null)).toMatchObject({ rate: 10.55, how: "highest" });
  });

  it("uses California's own lookup, at the shop's address for a sale inside California", async () => {
    const { fetch, calls } = fakeFetch({ "https://services.maps.cdtfa.ca.gov/": { taxRateInfo: [{ rate: 0.08625, city: "SAN FRANCISCO", county: "SAN FRANCISCO" }] } });
    const rates = createUsLocalRates({ fetch, base: "https://rates.example", log: quiet });
    const shop = { street: "1 Dr Carlton B Goodlett Pl", city: "San Francisco", state: "CA", zip: "94102", country: "United States" };
    const found = await rates.rateFor({ street: "5 Main St", city: "Fresno", state: "CA", zip: "93721", country: "US" }, shop);
    expect(found).toMatchObject({ rate: 8.625, source: "california" });
    expect(found.parts.map((p) => p.name)).toEqual(["CA", "San Francisco"]);
    expect(calls[0]).toContain("zip=94102");
  });

  it("keeps the statewide rate outside the US, in a state with no files, and when the files can't be reached", async () => {
    const { fetch } = fakeFetch();
    const rates = createUsLocalRates({ fetch, base: "https://rates.example", log: quiet });
    expect(await rates.rateFor({ state: "ON", zip: "M6G 3H1", country: "Canada" }, null)).toBeNull();
    expect(await rates.rateFor({ state: "TX", zip: "73301", country: "US" }, null)).toBeNull();
    const broken = createUsLocalRates({ fetch: async () => { throw new Error("offline"); }, base: "https://rates.example", log: quiet });
    expect(await broken.rateFor(seattle, null)).toBeNull();
  });

  it("raises only the rates the Sales tax questions made", () => {
    const rates = [
      { country: "United States", region: "Washington", rate: "6.5", auto: true, bookName: "Sales tax Washington" },
      { country: "United States", region: "Oregon", rate: "0", auto: true },
      { country: "United States", region: "Washington", rate: "0", auto: true, kinds: ["group:grocery"] },
    ];
    const local = { rate: 10.55, food: 0, how: "zip", parts: [{ key: "state", name: "WA", rate: 6.5 }, { key: "p:63000", name: "Seattle", rate: 4.05 }] };
    const out = ratesWithLocal(rates, "WA", local);
    expect(out[0]).toMatchObject({ rate: "10.55", place: "Seattle, Washington", bookName: "Sales tax Washington" });
    expect(out[1]).toBe(rates[1]);
    expect(out[2]).toBe(rates[2]);
    const own = [{ ...rates[0], auto: false, rate: "9", reason: "My accountant's figure" }];
    expect(ratesWithLocal(own, "WA", local)[0].rate).toBe("9");
  });
});
