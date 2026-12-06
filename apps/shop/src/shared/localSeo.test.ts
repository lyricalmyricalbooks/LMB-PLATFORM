import { describe, it, expect } from "vitest";
import { buildLocalInventoryFeedXml, auditNapConsistency, buildLocalReviewPrompt } from "./localSeo";

describe("localSeo (Pillar 3)", () => {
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

  it("audits NAP consistency and builds valid Google review prompts", () => {
    const ok = auditNapConsistency({
      footer: { name: "Moth Press", phone: "416-555-0100", city: "Toronto" },
      schema: { name: "Moth Press", phone: "+1 416 555 0100", city: "Toronto" },
      profile: { name: "Moth Press", phone: "(416) 555-0100", city: "Toronto" },
    });
    // +1 vs 416 differs in digits, let's verify clean mismatch detection
    expect(ok.issues.some((i) => i.field === "phone")).toBe(true);
    expect(ok.issues.some((i) => i.field === "name")).toBe(false);

    expect(buildLocalReviewPrompt({ shopName: "Moth Press", googlePlaceId: "bad" })).toBeNull();
    const prompt = buildLocalReviewPrompt({
      shopName: "Moth Press",
      googlePlaceId: "ChIJpTvG15DL1IkRd8S0KlBVNTI",
      customerName: "Ada",
      itemTitle: "Winter Notes",
    });
    expect(prompt?.url).toBe("https://search.google.com/local/writereview?placeid=ChIJpTvG15DL1IkRd8S0KlBVNTI");
    expect(prompt?.message).toContain("Ada");
  });
});
