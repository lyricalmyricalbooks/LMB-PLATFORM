import { describe, expect, it } from "vitest";
import { inPersonTaxFrom, invoiceTaxFor } from "./invoiceTax";
import { ratesFromSetup } from "../../../shared/salesTaxSetup";

const settings = { taxes: { collect: true, rates: ratesFromSetup({ country: "CA", registered: true }) } };

describe("invoice tax follows the Sales tax answers", () => {
  it("uses the customer's province rate", () => {
    expect(invoiceTaxFor(settings, "", "ON")).toEqual({ collecting: true, rate: "13", place: "Ontario" });
    expect(invoiceTaxFor(settings, "Canada", "Alberta").rate).toBe("5");
  });
  it("gives no rate when the place is unknown or the shop doesn't collect", () => {
    expect(invoiceTaxFor(settings, "", "").rate).toBe("");
    expect(invoiceTaxFor({ taxes: { collect: false, rates: settings.taxes.rates } }, "", "ON")).toEqual({ collecting: false, rate: "", place: "" });
    expect(invoiceTaxFor({}, "", "ON").collecting).toBe(false);
  });
});

describe("in-person tax follows the Sales tax answers", () => {
  const shop = { ...settings, location: { country: "Canada", state: "ON" }, taxes: { ...settings.taxes, setup: { country: "CA", registered: true } } };
  it("uses the shop's own province, inside the prices", () => {
    expect(inPersonTaxFrom(shop, null)).toEqual({ rate: "13", bookName: "HST ON", included: true, fromAnswers: true });
  });
  it("lets the Tax centre's own setting win, and gives none to a shop that doesn't collect", () => {
    expect(inPersonTaxFrom(shop, { rate: "5", bookName: "GST", included: false })).toMatchObject({ rate: "5", included: false, fromAnswers: false });
    expect(inPersonTaxFrom({ ...shop, taxes: { ...shop.taxes, setup: { country: "CA", registered: false } } }, { rate: "13" })).toBeNull();
    expect(inPersonTaxFrom(null, null)).toBeNull();
  });
});
