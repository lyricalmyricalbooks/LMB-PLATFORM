import { checkSignup } from "../signup/form.js";
import test from "node:test";
import assert from "node:assert/strict";
import { regionalReview } from "./region.js";
import { realTimeZone } from "./controlRoom.js";

const row = { shopId: "test-press-us", status: "live", accountId: "owner", country: "US", currency: "USD", timeZone: "America/Denver", billing: { currency: "CAD" } };
const profile = { apps: { shop: true, stockroom: true }, currency: row.currency, timeZone: row.timeZone };
const deps = {
  registry: { listShops: async () => [{ ...row, shopId: "test-press", country: "CA", currency: "CAD" }] },
  envFiles: { read: async () => 'SHOP_CURRENCY="USD"\nSHOP_TIME_ZONE="America/Denver"\nSECRET="private"' },
  stockroomData: { ready: async () => true, get: async () => ({ data: JSON.stringify({ settings: { baseCurrency: "USD" } }) }) },
  shopData: { get: async () => ({ taxes: { collect: false } }), list: async () => [{ data: { zones: [{ countries: ["United States"] }] } }] },
  realTimeZone,
};

test("shared billing currency, intentional tax opt-out and matching US settings", async () => {
  assert.deepEqual((await regionalReview(row, profile, deps)).warnings, []);
});
test("flags independent sources without exposing server configuration", async () => {
  const result = await regionalReview({ ...row, currency: "CAD", billing: { currency: "USD" }, timeZone: "bad" }, profile, {
    ...deps, shopData: { get: async () => ({}), list: async () => [{ data: { zones: [{ countries: ["CA"] }] } }] },
  });
  const words = result.warnings.join(" ");
  for (const topic of ["Country", "Time zone", "Storefront", "Stockroom", "Server", "Billing", "shipping", "tax"]) assert.ok(words.includes(topic), topic);
  assert.ok(!JSON.stringify(result).includes("private"));
});
test("legacy Canadian profile omits CAD and Eastern time", async () => {
  const review = await regionalReview({ country: "CA", timeZone: "America/Toronto" }, {}, deps);
  assert.deepEqual(review.warnings, []);
});

test("reads the shared shop's actual server and published profile separately", async () => {
  const recordsFor = async () => ({ get: async () => ({
    server: { SHOP_CURRENCY: "CAD", SHOP_TIME_ZONE: "America/Toronto" },
    profile: { currency: "CAD" },
  }) });
  const review = await regionalReview(row, profile, { ...deps, recordsFor });
  assert.equal(review.warnings.length, 3);
  assert.match(review.warnings.join(" "), /Published shop/);
});

test("signup keeps the chosen country independent of the browser clock", () => {
  for (const [country, currency] of [["CA", "CAD"], ["US", "USD"]]) {
    const input = { country, termsAccepted: true, pressName: "River Press" };
    const valid = checkSignup({ ...input, timeZone: "America/Vancouver" });
    assert.equal(valid.details.currency, currency);
    assert.equal(valid.details.timeZone, "America/Vancouver");
    assert.equal(checkSignup({ ...input, timeZone: "America/Invalid" }).details.timeZone, undefined);
  }
});
