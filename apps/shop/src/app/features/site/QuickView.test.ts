import { describe, expect, it } from "vitest";
import { quickViewBlurb, quickViewNeedsChoice } from "./QuickView";

describe("quick view helpers", () => {
  it("turns an HTML description into a short plain blurb cut on a word", () => {
    expect(quickViewBlurb("<p>Hello&nbsp;<b>world</b></p>")).toBe("Hello world");
    const long = quickViewBlurb(`<p>${"word ".repeat(200)}</p>`, 50);
    expect(long.endsWith("…")).toBe(true);
    expect(long.length).toBeLessThanOrEqual(51);
    expect(quickViewBlurb(undefined)).toBe("");
  });
  it("keeps products with add-ons, gift cards, or bundles on their own page while allowing in-modal variants", () => {
    expect(quickViewNeedsChoice({ variants: [{}, {}] })).toBe(false);
    expect(quickViewNeedsChoice({ addOns: [{}] })).toBe(true);
    expect(quickViewNeedsChoice({ productType: "giftCard" })).toBe(true);
    expect(quickViewNeedsChoice({ bundleItems: [{}] })).toBe(true);
    expect(quickViewNeedsChoice({ variants: [{}] })).toBe(false);
  });
});
