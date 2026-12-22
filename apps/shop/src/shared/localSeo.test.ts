import { describe, it, expect } from "vitest";
import { buildLocalInventoryFeedXml } from "./localSeo";

describe("local inventory feed", () => {
  it("generates Google Local Product Inventory XML with pickup availability", () => {
    const xml = buildLocalInventoryFeedXml({
      storeCode: "STORE_TORONTO_01",
      siteUrl: "https://press.example",
      currency: "CAD",
      pickupEnabled: true,
      books: [
        { id: "b1", price: 24, stock: 8, status: "published" },
        { id: "b2", price: 18, stock: 2, status: "published" },
        { id: "b3", price: 12, stock: 10, isDigital: true, status: "published" },
      ],
    });
    expect(xml).toContain("<g:store_code>STORE_TORONTO_01</g:store_code>");
    expect(xml).toContain("<g:availability>in_stock</g:availability>");
    expect(xml).toContain("<g:availability>limited_availability</g:availability>");
    expect(xml).toContain("<g:pickup_sla>same_day</g:pickup_sla>");
    expect(xml).not.toContain("<g:id>b3</g:id>");
  });
});
