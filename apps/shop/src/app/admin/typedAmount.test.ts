import { expect, it } from "vitest";
import { settleCommas } from "./typedAmount";
import { amountMinor } from "./deskPayment";
import { planPriceFromText } from "./membersView";
import { amountFromText, goalFromText } from "./givingView";
import { typedPrice } from "./countries/countriesView";
import { cleanProfile, normalizeRate } from "./shipping/profilesWorkspace";
import { buildNewProfile } from "./shippingProfileStarters";

it("reads one comma before one or two last digits as the decimal, any other as thousands", () => {
  expect(["12,50", "12,5", ",50", "1,250", "1,250.50", "12,345,678", "1.250,00", "0,125", "7"].map(settleCommas))
    .toEqual(["12.50", "12.5", ".50", "1250", "1250.50", "12345678", "1250.00", "0.125", "7"]);
});

it("never turns 12,50 into 1250 in a money box", () => {
  const words = (n: number) => `$${n / 100}`;
  expect(amountMinor("$12,50")).toBe(1250);
  expect(amountMinor("1,200")).toBe(120000);
  expect(planPriceFromText("12,50", words)).toEqual({ minor: 1250 });
  expect(amountFromText("$ 12,50", words)).toEqual({ minor: 1250 });
  expect(goalFromText("2 500,50")).toEqual({ minor: 250050 });
  expect(typedPrice("12,50", 9)).toBe(12.5);
  expect(normalizeRate({ type: "flat", base: "12,50", additional: "2,5", freeOver: "1,000" })).toMatchObject({ base: 12.5, additional: 2.5, freeOver: 1000 });
  expect(cleanProfile({ freeShippingOver: "99,50", zones: [{ rates: [{ base: "4,25", additional: "" }] }] })).toMatchObject({ freeShippingOver: 99.5, zones: [{ rates: [{ base: 4.25 }] }] });
  const made = buildNewProfile({ name: "A", starter: "world", prices: [{ zone: "Canada", countries: ["CA"], restOfWorld: false, first: "12,50", extra: "" }] } as any, () => "x");
  expect(made.zones[0].rates[0].base).toBe(12.5);
});
