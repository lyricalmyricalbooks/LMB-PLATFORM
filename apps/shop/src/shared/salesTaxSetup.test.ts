import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as shop from "./salesTaxSetup";
import { taxPartsByKind } from "./taxByKind";
import { matchTaxRate } from "../app/features/site/taxRate";

const server = createRequire(import.meta.url)("../../functions/shared/salesTaxSetup.js") as typeof shop;

const ca = (over: Partial<shop.SalesTaxSetup> = {}): shop.SalesTaxSetup => ({ country: "CA", registered: true, method: "regular", frequency: "quarterly", ...over });
const find = (rates: shop.SetupRate[], region: string, kind = "") => rates.find((r) => r.region === region && (r.kinds?.[0] || "") === kind);

describe.each([["shop", shop], ["server", server]])("sales tax setup (%s copy)", (_n, rules) => {
  it("gives every province its general rate, with provincial tax only where registered", () => {
    const rates = rules.ratesFromSetup(ca());
    expect(find(rates, "Ontario")?.rate).toBe("13");
    expect(find(rates, "Nova Scotia")?.rate).toBe("14");
    expect(find(rates, "New Brunswick")?.rate).toBe("15");
    expect(find(rates, "Alberta")?.rate).toBe("5");
    expect(find(rates, "British Columbia")?.rate).toBe("5");
    expect(find(rates, "Quebec")?.rate).toBe("5");
    const withPst = rules.ratesFromSetup(ca({ provinces: ["BC", "QC"] }));
    expect(find(withPst, "British Columbia")?.rate).toBe("12");
    expect(find(withPst, "Quebec")?.rate).toBe("14.975");
    expect(find(withPst, "Saskatchewan")?.rate).toBe("5");
    expect(rates.every((r) => r.auto && r.country === "Canada")).toBe(true);
  });

  it("adds group rates only where they differ from the general one", () => {
    const rates = rules.ratesFromSetup(ca({ provinces: ["BC", "QC"] }));
    expect(find(rates, "Ontario", "group:books")?.rate).toBe("5");
    expect(find(rates, "Alberta", "group:books")).toBeUndefined();
    expect(find(rates, "Quebec", "group:books")?.rate).toBe("5");
    expect(find(rates, "Ontario", "group:digital")).toBeUndefined();
    expect(find(rates, "British Columbia", "group:digital")?.rate).toBe("5");
    expect(find(rates, "Ontario", "group:kids-clothing")?.rate).toBe("5");
    expect(find(rates, "New Brunswick", "group:kids-clothing")).toBeUndefined();
    expect(find(rates, "Quebec", "group:kids-clothing")).toBeUndefined();
    expect(find(rates, "Yukon", "group:grocery")?.rate).toBe("0");
    expect(find(rates, "Ontario", "group:grocery")?.bookName).toBe("Exempt");
    expect(find(rates, "Ontario")?.bookName).toBe("HST ON");
    expect(find(rates, "Quebec")?.bookName).toBe("GST + QST");
  });

  it("charges each province's total on a printed book, an e-book and other goods (all provinces registered)", () => {
    const rates = rules.ratesFromSetup(ca({ provinces: ["BC", "SK", "MB", "QC"] }));
    const at = (region: string, group: string) => (find(rates, region, group) || find(rates, region))?.rate;
    const expected: Record<string, [string, string, string]> = {
      Ontario: ["5", "13", "13"], "Nova Scotia": ["5", "14", "14"], "New Brunswick": ["5", "15", "15"], "Newfoundland and Labrador": ["5", "15", "15"],
      "Prince Edward Island": ["5", "15", "15"], Quebec: ["5", "14.975", "14.975"], "British Columbia": ["5", "5", "12"],
      Saskatchewan: ["5", "5", "11"], Manitoba: ["5", "5", "12"], Alberta: ["5", "5", "5"], Yukon: ["5", "5", "5"],
      "Northwest Territories": ["5", "5", "5"], Nunavut: ["5", "5", "5"],
    };
    for (const [region, [book, digital, goods]] of Object.entries(expected)) {
      expect([region, at(region, "group:books"), at(region, "group:digital"), at(region, "")]).toEqual([region, book, digital, goods]);
    }
  });

  it("makes no rates for a shop that isn't registered", () => {
    expect(rules.ratesFromSetup(ca({ registered: false }))).toEqual([]);
    expect(rules.ratesFromSetup(null)).toEqual([]);
  });

  it("gives a US shop its permit states' statewide rates", () => {
    const rates = rules.ratesFromSetup({ country: "US", registered: true, homeState: "TX", permits: [{ code: "TX" }, { code: "CA" }, { code: "OR" }, { code: "ZZ" }] });
    expect(rates.map((r) => [r.region, r.rate])).toEqual([["Texas", "6.25"], ["California", "7.25"], ["Oregon", "0"]]);
    expect(Object.keys(rules.US_STATE_RATES)).toHaveLength(52);
  });

  it("keeps the owner's own rates and swaps the automatic ones", () => {
    const hand = { country: "Canada", region: "Ontario", rate: "13" };
    const odd = { country: "Canada", region: "Alberta", rate: "6" };
    const own = { country: "Canada", region: "Yukon", rate: "5", kinds: ["clothing"] };
    const old = { country: "Canada", region: "Manitoba", rate: "5", auto: true };
    const taxes = { collect: false, duties: { on: true }, rates: [hand, odd, own, old] };
    const next = rules.applySalesTaxSetup(taxes, ca(), { now: "2026-12-05T12:00:00Z" });
    expect(next.collect).toBe(true);
    expect(next.gstRegistered).toBe(true);
    expect(next.duties).toEqual({ on: true });
    expect(next.setup.ratesChecked).toBe(rules.RATES_CHECKED);
    expect(next.rates.filter((r: any) => r.region === "Ontario" && !r.kinds)).toEqual([expect.objectContaining({ rate: "13", auto: true })]);
    expect(next.rates.filter((r: any) => r.region === "Alberta" && !r.kinds)).toEqual([odd]);
    expect(next.rates).toContainEqual(own);
    expect(rules.differingOwnRates(taxes, ca()).map((d) => d.own)).toEqual([odd]);
    const replaced = rules.applySalesTaxSetup(taxes, ca(), { replace: true });
    expect(replaced.rates.filter((r: any) => r.region === "Alberta" && !r.kinds)).toEqual([expect.objectContaining({ rate: "5", auto: true })]);
    // Running it twice changes nothing.
    expect(rules.applySalesTaxSetup(next, ca(), { now: "2026-12-05T12:00:00Z" })).toEqual(next);
  });

  it("starts from what the shop already told us", () => {
    expect(rules.startingSetup({ taxes: { gstRegistered: true, rates: [{ country: "Canada", region: "British Columbia", rate: "12" }] } }, "CA"))
      .toMatchObject({ registered: true, provinces: ["BC"] });
    expect(rules.startingSetup({ taxes: { gstRegistered: false } }, "CA").registered).toBe(false);
    expect(rules.startingSetup({ taxes: { rates: [{ country: "United States", region: "Texas", rate: "6.25" }] } }, "US"))
      .toMatchObject({ registered: true, homeState: "TX", permits: [{ code: "TX", frequency: "quarterly" }] });
  });

  it("names the tax offices and spots out-of-date rates", () => {
    expect(rules.taxOffices(ca({ provinces: ["QC"] })).map((o) => o.name)).toEqual(["Canada Revenue Agency", "Revenu Québec"]);
    expect(rules.taxOffices({ country: "US", registered: true, permits: [{ code: "NY" }] })).toEqual([{ id: "us-NY", name: "New York", tax: "Sales tax" }]);
    expect(rules.setupRatesOutOfDate({ ...ca(), ratesChecked: "2026-01-01" })).toBe(true);
    expect(rules.setupRatesOutOfDate({ ...ca(), ratesChecked: rules.RATES_CHECKED })).toBe(false);
  });
});

describe("checkout charges the setup's rates", () => {
  const rates = shop.ratesFromSetup(ca({ provinces: ["BC"] }));
  const at = (region: string) => (list: shop.SetupRate[]) => matchTaxRate(list, "Canada", region);
  it("matches the province's general rate", () => {
    expect(at("Ontario")(rates)?.rate).toBe("13");
    expect(at("British Columbia")(rates)?.rate).toBe("12");
  });
  it("taxes a printed book at 5% and a shirt at 13% in Ontario", () => {
    const parts = taxPartsByKind([{ kind: "book", group: "group:books", value: 100 }, { kind: "clothing", value: 100 }], 200, rates, at("Ontario"));
    expect(parts.map((p) => Math.round(p.amount))).toEqual([5, 13]);
  });
});
