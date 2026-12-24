import { expect, test } from "vitest";
import type { CountryPrice } from "../../../shared/countryPrices";
import { abroad, ownLine, priceRows, rowPrice, ruleLine, typedPrice } from "./countriesView";

const rule = (extra: Partial<CountryPrice> = {}): CountryPrice => ({ on: true, percent: 0, ending: "none", own: {}, ...extra });

test("the words on a country's tile", () => {
  expect(ruleLine(rule({ percent: 5, ending: "whole" }))).toBe("5% more than at home, rounded up");
  expect(ruleLine(rule({ percent: -10 }))).toBe("10% less than at home");
  expect(ruleLine(rule({ ending: "90" }))).toBe("Same as at home, ends in .90");
  expect(ownLine(rule())).toBe("");
  expect(ownLine(rule({ own: { a: 5, "a:v1": 6, b: 3 } }))).toBe("Your own price on 2 products");
});

test("a shop's own country is never offered", () => {
  expect(abroad("CAD")).not.toContain("CAD");
  expect(abroad("USD")).toContain("CAD");
});

test("a row for each price a country can change", () => {
  const rows = priceRows([
    { id: "a", title: "Mug", retailPrice: 20, variants: [{ id: "big", name: "Large", price: 28 }, { id: "same", name: "Small" }] },
    { id: "b", title: "Free", retailPrice: 0 }, { id: "c", title: "Tip", retailPrice: 5, payWhatYouWant: true }, { id: "d", title: "Old", retailPrice: 5, status: "archived" },
  ]);
  expect(rows.map((r) => [r.key, r.size, r.home])).toEqual([["a", "", 20], ["a:big", "Large", 28]]);
  expect(rowPrice(rows[0], 0.73, rule({ ending: "whole" }))).toBe(15);
  expect(rowPrice(rows[0], 0.73, rule({ own: { a: 12.5 } }))).toBe(12.5);
});

test("typing a price", () => {
  expect(typedPrice("12.5", 15)).toBe(12.5);
  expect(typedPrice("1,250", 15)).toBe(1250);
  expect(typedPrice("", 15)).toBeNull();
  expect(typedPrice("15.00", 15)).toBeNull();
  expect([typedPrice("0", 15), typedPrice("abc", 15), typedPrice("-4", 15)]).toEqual(["wrong", "wrong", "wrong"]);
});
