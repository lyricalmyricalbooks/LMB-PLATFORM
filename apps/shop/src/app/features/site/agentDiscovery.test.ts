import { describe, it, expect } from "vitest";
import { buildAgentCatalogManifest, buildEnhancedLlmsTxt } from "./agentDiscovery";

describe("agentDiscovery", () => {
  it("builds structured agent-commerce.json manifest and respects bookshop ISBN gating", () => {
    const manifest = buildAgentCatalogManifest({
      shopName: "Moth Press",
      siteUrl: "https://mothpress.example/",
      currency: "CAD",
      sellsBooks: "books",
      returnDays: 14,
      books: [{ id: "b1", slug: "winter-notes", title: "Winter Notes", isbn13: "9781234567897", price: 24, stock: 5 }],
    });

    expect(manifest.schemaVersion).toBe("1.0");
    expect(manifest.shop.checkoutUrl).toBe("https://mothpress.example/checkout");
    expect(manifest.policies.returnDays).toBe(14);
    expect(manifest.products[0]).toMatchObject({
      id: "b1",
      isbn13: "9781234567897",
      availability: "in_stock",
      url: "https://mothpress.example/books/winter-notes",
    });
  });

  it("builds enhanced llms.txt linking to agent-commerce.json", () => {
    const txt = buildEnhancedLlmsTxt({
      shopName: "Moth Press",
      siteUrl: "https://mothpress.example",
      currency: "CAD",
      books: [{ title: "Winter Notes", price: 24 }],
      collections: ["Poetry"],
    });
    expect(txt).toContain("# Moth Press");
    expect(txt).toContain("https://mothpress.example/agent-commerce.json");
    expect(txt).toContain("- Poetry");
    expect(txt).toContain("- Winter Notes (24.00 CAD)");
  });
});
