import { expect, test } from "vitest";
import { shippingTerms } from "./shippingSelection";

const rate = { id: "air", name: "Express", price: 0, deliveryDays: "2" };
const selected = shippingTerms([rate], rate.id);

test("keeps the choice when fresh carrier data has the same displayed terms", () => {
  expect(selected).toBeTruthy();
  const refreshed = { ...rate, deliveryDays: 2, requestId: "new" };
  expect(shippingTerms([{ ...rate, id: "other" }, refreshed], rate.id)).toBe(selected);
});

test("requires review for a changed amount, service or transit estimate", () => {
  for (const change of [{ price: 10 }, { name: "Ground" }, { deliveryDays: "3" },
    { deliveryDays: undefined }, { durationTerms: "Weekdays" }, { carrierEstimate: true }]) {
    expect(shippingTerms([{ ...rate, ...change }], rate.id)).not.toBe(selected);
  }
});

test("rejects unavailable, ambiguous or invalid options", () => {
  for (const rates of [[], [rate, rate], [{ ...rate, price: NaN }], [{ ...rate, price: -1 }]]) {
    expect(shippingTerms(rates, rate.id)).toBeNull();
  }
});
