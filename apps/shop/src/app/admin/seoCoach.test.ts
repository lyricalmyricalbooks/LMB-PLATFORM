import { describe, it, expect } from "vitest";
import {
  auditShopSeoHealth,
  buildSerpPreview,
  buildDynamicOgCardSvg,
  zeroResultSearchOpportunities,
} from "./seoCoach";

describe("seoCoach (Pillar 7)", () => {
  it("audits store SEO health in plain English and scores issues cleanly", () => {
    const report = auditShopSeoHealth({
      books: [
        { id: "b1", title: "Winter Notes", seoTitle: "Winter Notes", seoDescription: "A book.", description: "Short.", photos: [{ url: "https://x.com/a.jpg", altText: "IMG_1234.jpg" }], status: "published", updatedAt: "2026-01-01T00:00:00Z" },
      ],
      pages: [],
      settings: { info: { location: { city: "Toronto", country: "CA" } } },
      redirects: [{ from: "/a", to: "/b" }, { from: "/b", to: "/c" }],
      nowMs: Date.parse("2026-12-06T00:00:00Z"),
    });

    expect(report.score).toBeLessThan(100);
    expect(report.issues.some((i) => i.id === "missing-alt")).toBe(true);
    expect(report.issues.some((i) => i.id === "thin-descriptions")).toBe(true);
    expect(report.issues.some((i) => i.id === "redirect-chains")).toBe(true);
    expect(report.issues.some((i) => i.id === "stale-content")).toBe(true);
  });

  it("builds SERP previews, dynamic OG SVG cards, and zero-result search opportunities", () => {
    const serp = buildSerpPreview({
      title: "Winter Notes — Independent Press",
      description: "Smyth-sewn poetry collection printed on archival paper in Toronto.",
      url: "https://press.example/books/winter-notes",
      price: 28,
      currency: "CAD",
      inStock: true,
      rating: 4.9,
      reviewCount: 18,
      returnDays: 30,
    });
    expect(serp.badges).toEqual(["4.9 ★ (18)", "28.00 CAD", "In stock", "30-day returns"]);

    const svg = buildDynamicOgCardSvg({
      title: "Winter & Snow",
      subtitle: "Ada Lovelace",
      priceText: "CA$ 28.00",
      shopName: "Moth Press",
      badge: "NEW EDITION",
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain("Winter &amp; Snow");
    expect(svg).toContain("CA$ 28.00");

    const ops = zeroResultSearchOpportunities([
      { query: "Risograph Calendar", resultCount: 0 },
      { query: "risograph calendar", resultCount: 0 },
      { query: "Notebook", resultCount: 4 },
    ]);
    expect(ops).toEqual([{ query: "risograph calendar", searches: 2 }]);
  });
});
