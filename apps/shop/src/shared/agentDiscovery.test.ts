import { describe, it, expect } from "vitest";
import { buildAgentCatalogManifest } from "./agentDiscovery";

const base = { shopName: "Moth Press", siteUrl: "https://mothpress.example/", currency: "cad", productBase: "books" };

describe("agent-commerce.json", () => {
  it("lists the shop's products, with book numbers only for bookshops", () => {
    const books = [{ id: "b1", slug: "winter-notes", title: "Winter Notes", isbn13: "9781234567897", price: 24, inStock: true }];
    const manifest = buildAgentCatalogManifest({ ...base, sellsBooks: "books", books });
    expect(manifest.shop.checkoutUrl).toBe("https://mothpress.example/checkout");
    expect(manifest.products[0]).toMatchObject({ currency: "CAD", isbn13: "9781234567897", availability: "in_stock", url: "https://mothpress.example/books/winter-notes" });
    const goods = buildAgentCatalogManifest({ ...base, sellsBooks: "clothing", productBase: "products", books });
    expect(goods.products[0]).not.toHaveProperty("isbn13");
  });

  it("states only the policies the shop set", () => {
    expect(buildAgentCatalogManifest({ ...base, books: [] }).policies).toEqual({});
    expect(buildAgentCatalogManifest({ ...base, books: [], shippingCountries: ["us", "CA", "US", "Europe"], returnDays: 14 }).policies)
      .toEqual({ shippingCountries: ["CA", "US"], returnDays: 14 });
  });
});
