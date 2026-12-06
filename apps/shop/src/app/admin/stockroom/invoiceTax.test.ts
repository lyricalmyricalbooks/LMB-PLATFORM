import { describe, expect, it } from "vitest";
import { inPersonTaxFrom, invoiceTaxFor, resaleCertificate } from "./invoiceTax";
import { stockistRecord } from "./invoiceMake";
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

describe("a stockist's resale certificate", () => {
  it("is good until it expires, and says so a month before", () => {
    expect(resaleCertificate(null, "2026-12-06").state).toBe("none");
    expect(resaleCertificate({ resaleNumber: "  " }, "2026-12-06").state).toBe("none");
    expect(resaleCertificate({ resaleNumber: "WA-123" }, "2026-12-06")).toEqual({ state: "valid", number: "WA-123", expires: "" });
    expect(resaleCertificate({ resaleNumber: "WA-123", resaleExpires: "2027-06-01" }, "2026-12-06").state).toBe("valid");
    expect(resaleCertificate({ resaleNumber: "WA-123", resaleExpires: "2027-01-05" }, "2026-12-06").state).toBe("soon");
    expect(resaleCertificate({ resaleNumber: "WA-123", resaleExpires: "2026-12-05" }, "2026-12-06").state).toBe("expired");
  });
  it("is read from the stockist's own record in any title they hold", () => {
    const records = { books: [{ id: "a" }, { id: "b" }], states: { a: { stores: [{ name: "Corner Books" }] }, b: { stores: [{ name: "corner books", resaleNumber: "X1" }] } } } as any;
    expect(stockistRecord(records, "Corner Books")).toMatchObject({ resaleNumber: "X1" });
    expect(stockistRecord(records, "Nobody")).toBeNull();
  });
});
