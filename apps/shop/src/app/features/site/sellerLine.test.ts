import { describe, expect, it } from "vitest";
import { sellerName, sellerPlace, sellerWithPlace, soldByWords } from "./sellerLine";
import { getCopy } from "./storeCopy";

describe("the seller line", () => {
  it("names the legal name first, then the shop name, then the site name", () => {
    expect(sellerName({ info: { legalName: " Moth Press Inc. ", name: "Moth" } })).toBe("Moth Press Inc.");
    expect(sellerName({ info: { name: "Moth" } })).toBe("Moth");
    expect(sellerName({}, "Your Press")).toBe("Your Press");
  });
  it("adds the town and province or state when they are saved", () => {
    const s = { info: { name: "Moth" }, location: { city: "Toronto", state: "Ontario", street: "1 Example St" } };
    expect(sellerPlace(s)).toBe("Toronto, Ontario");
    expect(sellerWithPlace(s)).toBe("Moth, Toronto, Ontario");
    expect(sellerWithPlace({ info: { name: "Moth" } })).toBe("Moth");
  });
  it("the words are in Text & labels, in English and French", () => {
    expect(getCopy({}, "footerSoldBy", { seller: "Moth" })).toBe("Sold by Moth");
    expect(getCopy({ language: "fr" }, "footerSoldBy", { seller: "Moth" })).toBe("Vendu par Moth");
    expect(getCopy({}, "coSoldBy", { seller: "Moth" })).toMatch(/buying from Moth/);
    expect(getCopy({ language: "fr" }, "coSoldBy", { seller: "Moth" })).toMatch(/auprès de Moth/);
  });
  it("a blank override can't hide who sells", () => {
    expect(soldByWords({ copy: { footerSoldBy: "" } }, "footerSoldBy", "Moth")).toBe("Sold by Moth");
    expect(soldByWords({ copy: { footerSoldBy: "Made and sold by {seller}" } }, "footerSoldBy", "Moth")).toBe("Made and sold by Moth");
    expect(soldByWords({}, "coSoldBy", "")).toBe("");
    expect(soldByWords({}, "coSoldBy", "Moth Press Inc.")).toBe("You\u2019re buying from Moth Press Inc.");
  });
});
