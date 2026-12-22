// What search engines are told about delivery, returns, sales and categories (best possible search plan, round 1 piece 2).
import { afterEach, describe, expect, it, vi } from "vitest";
import { bookStructuredData, categoryData, returnPolicyData, saleData, shippingDetailsList, shopReturnsFrom, siteStructuredData } from "./bookSeo";
import { returnsPromise } from "../../shared/returnRequests";

const url = "https://x.test/products/cup";
const base = "https://x.test/";
afterEach(() => { vi.useRealTimers(); });

describe("returns: only what the owner promised", () => {
  it("the returns setting decides while it is on, else the older box, else nothing", () => {
    const older = { design: { copy: { seoReturnDays: "14" } } };
    expect(returnsPromise({ ...older, returns: { enabled: true, windowDays: 45, postage: "shop" } })).toEqual({ days: 45, postage: "shop" });
    expect(returnsPromise({ ...older, returns: { enabled: false, windowDays: 45, postage: "shop" } })).toEqual({ days: 14, postage: "" });
    expect(returnsPromise({ design: { copy: { seoReturnDays: "0" } } })).toEqual({ days: 0, postage: "" });
    for (const s of [undefined, {}, { returns: { enabled: false, windowDays: 30 } }, { design: { copy: { seoReturnDays: "900" } } }]) expect(returnsPromise(s).days).toBeNull();
  });
  it("says who pays the postage only when the owner did", () => {
    expect(returnPolicyData(30, "CA")).not.toHaveProperty("returnFees");
    expect(returnPolicyData(30, "CA", "shop")).toMatchObject({ returnFees: "https://schema.org/FreeReturn" });
    expect(returnPolicyData(30, "CA", "shopper")).toMatchObject({ returnFees: "https://schema.org/ReturnFeesCustomerResponsibility" });
    expect(returnPolicyData(0, "CA", "shop")).not.toHaveProperty("returnFees");
    expect(returnPolicyData(null, "CA")).toBeNull();
  });
  it("the whole shop's rule links the written policy, alone when no days were set", () => {
    const location = { country: "Canada" };
    expect(shopReturnsFrom({ location, returns: { enabled: true, windowDays: 30 }, policies: { returns: "Send it back." } }, base))
      .toMatchObject({ merchantReturnDays: 30, applicableCountry: "CA", merchantReturnLink: "https://x.test/page/policy-returns" });
    expect(shopReturnsFrom({ location, policies: { returns: "Ask us." } }, base)).toEqual({ "@type": "MerchantReturnPolicy", merchantReturnLink: "https://x.test/page/policy-returns" });
    expect(shopReturnsFrom({ location, policies: { returns: "  " } }, base)).toBeNull();
    const [org]: any[] = siteStructuredData({ name: "S", url: base, returnPolicy: shopReturnsFrom({ location, returns: { enabled: true, windowDays: 30 } }, base) });
    expect(org.hasMerchantReturnPolicy.merchantReturnDays).toBe(30);
    expect(siteStructuredData({ name: "S", url: base })[0]).not.toHaveProperty("hasMerchantReturnPolicy");
  });
});

describe("sales: the old price and the last day", () => {
  const sale = { isOnSale: true, salePrice: 20, retailPrice: 30, saleEndsAt: "2026-12-31" };
  const now = new Date("2026-12-22T15:00:00Z");
  it("gives both while a dated sale is on", () => {
    expect(saleData(sale, 20, 30, "CAD", now)).toEqual({
      priceValidUntil: "2026-12-31T23:59:59-05:00",
      priceSpecification: { "@type": "UnitPriceSpecification", priceType: "https://schema.org/StrikethroughPrice", price: "30.00", priceCurrency: "CAD" },
    });
    expect(saleData({ ...sale, saleEndsAt: "" }, 20, 30, "CAD", now)).not.toHaveProperty("priceValidUntil");
  });
  it("gives neither when nothing is off", () => {
    expect(saleData(sale, 30, 30, "CAD", now)).toEqual({});
    expect(saleData(sale, 30, undefined, "CAD", now)).toEqual({});
  });
  it("lands on a plain product, a book and each size on sale", () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const options = { currency: "CAD", price: 20, regularPrice: 30, url };
    const cup: any = bookStructuredData({ id: "c", title: "Cup", slug: "cup", kind: "other", ...sale } as any, options);
    const book: any = bookStructuredData({ id: "b", title: "B", slug: "b", ...sale } as any, options);
    for (const d of [cup, book]) expect(d.offers).toMatchObject({ price: "20.00", priceValidUntil: "2026-12-31T23:59:59-05:00", priceSpecification: { price: "30.00" } });
    const sizes: any = bookStructuredData({ id: "s", title: "Tee", slug: "tee", kind: "clothing", isOnSale: true, saleEndsAt: "2026-12-31", options: [{ name: "Size", values: ["S", "M"] }], variants: [
      { id: "s", name: "S", price: 40, salePrice: 25, stock: 1, options: { Size: "S" } }, { id: "m", name: "M", price: 40, stock: 1, options: { Size: "M" } }] } as any, { ...options, regularPrice: undefined });
    expect(sizes["@type"]).toBe("ProductGroup");
    expect(sizes.hasVariant[0].offers).toMatchObject({ price: "25.00", priceSpecification: { price: "40.00" } });
    expect(sizes.hasVariant[1].offers).not.toHaveProperty("priceSpecification");
    // Versions with only a name used to be listed at their full price during a sale.
    const named: any = bookStructuredData({ id: "n", title: "Soap", slug: "soap", kind: "other", isOnSale: true, variants: [{ id: "a", name: "Bar", price: 10, salePrice: 7, stock: 2 }] } as any, { ...options, regularPrice: undefined });
    expect(named.offers).toMatchObject({ lowPrice: "7.00" });
    expect(named.offers.offers[0]).toMatchObject({ price: "7.00", priceSpecification: { price: "10.00" } });
  });
});

describe("category", () => {
  it("uses Google's own list and the shop's fuller kind", () => {
    expect(categoryData({ kind: "clothing", standardKind: { id: "aa-1-13-8", path: "Apparel & Accessories > Clothing > Clothing Tops > T-Shirts" } }).category).toEqual([
      { "@type": "CategoryCode", inCodeSet: "https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt", codeValue: "Apparel & Accessories > Clothing" },
      "Apparel & Accessories > Clothing > Clothing Tops > T-Shirts",
    ]);
    expect(categoryData({ format: "Paperback" }).category.codeValue).toBe("Media > Books > Print Books");
    expect(categoryData({ kind: "other" })).toEqual({});
  });
});

describe("delivery to other countries", () => {
  const rate = (base: number, days: string) => [{ id: "r", name: "Post", type: "flat", enabled: true, base, additional: 0, deliveryDays: days }];
  const profiles = [{ id: "general-profile", zones: [
    { id: "ca", region: "Canada", countries: ["CA"], rates: rate(10, "3-5") },
    { id: "us", region: "US", countries: ["US"], rates: rate(20, "5-9") },
  ] }];
  const item = { price: 30, quantity: 1 };
  it("lists the shop's own country first, then only countries its rules reach", () => {
    const list = shippingDetailsList(item, { country: "Canada", state: "Ontario" }, profiles, { currency: "CAD" });
    expect(list.map(d => [d.shippingDestination.addressCountry, d.shippingRate.value])).toEqual([["CA", 10], ["US", 20]]);
    expect(list[1].deliveryTime).toMatchObject({ transitTime: { minValue: 5, maxValue: 9 } });
  });
  it("leaves out a country with live carrier prices", () => {
    const only = shippingDetailsList(item, { country: "Canada" }, profiles, { liveCountries: ["CA"] });
    expect(only.map(d => d.shippingDestination.addressCountry)).toEqual(["US"]);
    const data: any = bookStructuredData({ id: "b", title: "B", slug: "b" } as any, { currency: "CAD", price: 30, url, shipping: shippingDetailsList(item, { country: "Canada" }, profiles, { liveCountries: ["CA", "US"] }) });
    expect(data.offers).not.toHaveProperty("shippingDetails");
  });
});

describe("product facts for Google (search plan, round 2)", () => {
  const url = "https://shop.example/products/tee";
  const kindFacets = {
    fabric: { name: "Fabric", values: [["cotton", "Cotton"]] }, neckline: { name: "Neckline", values: [["crew", "Crew"]] },
    color: { name: "Colour", values: [["black", "Black"]] }, "target-gender": { name: "Target gender", values: [["unisex", "Unisex"]] },
  };
  const named = (data: any) => Object.fromEntries((data.additionalProperty || []).map((p: any) => [p.name, p.value]));
  it("names what schema.org names, and lists every fact the page shows", () => {
    const data: any = bookStructuredData({ id: "t", title: "Tee", slug: "tee", kind: "clothing", kindFacets, detailRows: [{ key: "kind:neckline", hidden: true }] } as any, { currency: "CAD", price: 30, url });
    expect(data).toMatchObject({ material: "Cotton", color: "Black", audience: { suggestedGender: "unisex" } });
    expect(named(data)).toEqual({ Fabric: "Cotton", Colour: "Black", "Target gender": "Unisex" });
  });
  it("keeps each version's own colour, and says shared facts once", () => {
    const data: any = bookStructuredData({ id: "t", title: "Tee", slug: "tee", kind: "clothing", kindFacets, options: [{ name: "Colour", values: ["Bone"] }],
      variants: [{ id: "v", name: "Bone", options: { Colour: "Bone" }, price: 30, stockLevel: 1 }] } as any, { currency: "CAD", price: 30, url });
    expect(data["@type"]).toBe("ProductGroup");
    expect(data.color).toBeUndefined();
    expect(named(data)).toEqual({ Fabric: "Cotton", Neckline: "Crew", "Target gender": "Unisex" });
    expect(data.hasVariant[0]).toMatchObject({ color: "Bone", material: "Cotton" });
    expect(data.hasVariant[0].additionalProperty).toBeUndefined();
  });
  it("adds nothing to a product with no facts, or a book", () => {
    for (const kind of ["clothing", "book"]) expect(bookStructuredData({ id: "x", title: "X", slug: "x", kind, ...(kind === "book" ? { kindFacets } : {}) } as any, { currency: "CAD", price: 5, url })).not.toHaveProperty("additionalProperty");
  });
});
