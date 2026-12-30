import { describe, expect, it } from "vitest";
import { STARTER_SITES } from "../app/admin/lookGallery";
import { demoChoice, demoDesign } from "./demoShop";
import { frenchSample } from "./sampleFrench";

describe("Canadian French sample shops", () => {
  it.each(STARTER_SITES)("localizes %s without changing the source design or its commerce data", starter => {
    const original = demoDesign(demoChoice({ starter }), "/demo/", "Studio");
    const before = JSON.stringify(original);
    const french = frenchSample(original);
    expect(JSON.stringify(original)).toBe(before);
    expect(french.design.language).toBe("fr");
    expect(french.design.copy.siteName).toBe("Studio");
    expect(french.design.copy.cartLabel).toBe("Panier");
    expect(french.design.cartLabel.toLowerCase()).toBe("panier");
    expect(french.design.productCTA).not.toMatch(/add/i);
    expect(french.design.soldOutLabel.toLowerCase()).toBe("épuisé");
    const hero = (sample: typeof original) => sample.design.heroPage.sections[0].settings;
    // Ritual opens on tiles, which carry their own words.
    // Spectrum's opening word is a colour, and Orange is orange in both.
    if (hero(original).title && hero(original).title !== "Orange") expect(hero(french).title).not.toEqual(hero(original).title);
    expect(hero(french).ctaUrl).toEqual(hero(original).ctaUrl);
    const stock = (sample: typeof original) => sample.books.map(({ id, retailPrice, stockLevel }) => [id, retailPrice, stockLevel]);
    expect(stock(french)).toEqual(stock(original));
    const booking = (sample: typeof original) => sample.bookingSamples.starterServices.map(({ id, priceMinor, minutes }) => [id, priceMinor, minutes]);
    expect(booking(french)).toEqual(booking(original));
  });
  it("localizes service descriptions and appointment labels", () => {
    const salon = frenchSample(demoDesign(demoChoice({ starter: "starter-salon", kind: "services" })));
    expect(salon.bookingSamples.starterServices[0]).toMatchObject({ name: "Coupe et mise en plis", group: "Coupes" });
    expect(salon.bookingSamples.starterServices[0].description).toContain("Shampoing");
  });
});
