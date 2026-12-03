import { describe, expect, it } from "vitest";
import { merchantFeedItems, variantSalePrice as feedVariantSale } from "./merchantFeed.mjs";
import { variantSalePrice as shopVariantSale } from "../../../shared/promotions";
import { bookStructuredData } from "../../lib/bookSeo";

const now = new Date("2026-12-03T12:00:00Z");
const shirt: any = {
  id: "shirt", slug: "linen-shirt", title: "Linen shirt", kind: "clothing", status: "published", retailPrice: 60, trackInventory: true,
  options: [{ name: "Colour", values: ["Oat", "Navy"] }, { name: "Size", values: ["M", "XL"] }],
  photos: [{ url: "https://example.com/oat.jpg" }, { url: "https://example.com/navy.jpg", choice: "Navy" }],
  isOnSale: true, salePrice: 50,
  variants: [
    { id: "o-m", name: "Oat / M", options: { Colour: "Oat", Size: "M" }, price: 60, salePrice: 45, stock: 3 },
    { id: "n-m", name: "Navy / M", options: { Colour: "Navy", Size: "M" }, price: 60, stock: 0 },
    { id: "n-xl", name: "Navy / XL", options: { Colour: "Navy", Size: "XL" }, price: 60, stock: 0, notMade: true },
  ],
};

describe("each size and colour on Google (sizes and colours plan step 15)", () => {
  it("sends every made combination with its own link, photo, sale price and stock", () => {
    const { items } = merchantFeedItems("https://example.com", [shirt], { now, productBase: "products" });
    expect(items.map((i: any) => i.id)).toEqual(["shirt_o-m", "shirt_n-m"]);
    const [oat, navy] = items as any[];
    expect(oat.link).toBe("https://example.com/products/linen-shirt?variant=o-m");
    expect(oat.salePrice).toBe("45.00 CAD");
    expect(oat.color).toBe("Oat");
    expect(navy.image).toBe("https://example.com/navy.jpg");
    expect(navy.availability).toBe("out_of_stock");
    expect(navy.salePrice).toBe("");
  });
  it("works out a combination's sale price the same way as the shop", () => {
    for (const v of shirt.variants) expect(feedVariantSale(shirt, v, now)).toBe(shopVariantSale(shirt, v, now));
    expect(feedVariantSale({ ...shirt, saleEndsAt: "2026-12-01" }, shirt.variants[0], now)).toBeNull();
  });
  it("gives the page a ProductGroup with one Product per made combination", () => {
    const data: any = bookStructuredData(shirt, { currency: "CAD", price: 60, url: "https://example.com/products/linen-shirt" });
    expect(data["@type"]).toBe("ProductGroup");
    expect(data.variesBy).toEqual(["https://schema.org/color", "https://schema.org/size"]);
    expect(data.hasVariant).toHaveLength(2);
    expect(data.hasVariant[0]).toMatchObject({ color: "Oat", size: "M", offers: { url: "https://example.com/products/linen-shirt?variant=o-m", availability: "https://schema.org/InStock" } });
    expect(data.hasVariant[1]).toMatchObject({ image: "https://example.com/navy.jpg", offers: { availability: "https://schema.org/OutOfStock" } });
  });
});
