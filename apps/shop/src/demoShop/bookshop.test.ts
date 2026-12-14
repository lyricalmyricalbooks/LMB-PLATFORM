import { describe, it, expect } from "vitest";
import { demoChoice, demoDesign } from "./demoShop";
import { frenchSample } from "./sampleFrench";

describe("bookshops and independent presses", () => {
  it.each(["juniper-catalogue", "aurel-editorial", "starter-gallery"])("turns %s into a book catalogue in either language", starter => {
    const choice = demoChoice({ starter, sells: "books", kind: "products" });
    const en = demoDesign(choice, "/demo/");
    const fr = frenchSample(demoDesign(choice, "/demo/", undefined, true));
    expect(en.books[0].title).toBe("The Inlet");
    expect(fr.books[0].title).toBe("La baie");
    expect(fr.design.copy.siteName).not.toMatch(/ceramics/i);
    expect(fr.design.categories.map((c: any) => c.name)).toEqual(["Romans", "Essais", "Poésie"]);
    expect(fr.design.globalSections.every((s: any) => s.settings.title.includes("lecture"))).toBe(true);
    expect(demoDesign(choice, "/", "Les livres de Jo", true).shopName).toBe("Les livres de Jo");
    for (const sample of [en, fr]) {
      expect(sample.books).toHaveLength(6);
      expect(sample.books.filter(b => !b.stockLevel)).toHaveLength(1);
      expect(new Set(sample.books.map(b => b.photos[0].url)).size).toBe(6);
      expect(sample.books.every(b => b.authorName && b.pageCount && b.format && b.publisher)).toBe(true);
      expect(sample.design.heroPage.sections[0].settings.imageUrl).toMatch(/^\/demo\/samples\/books\//);
      expect(sample.collections.flatMap(c => c.productIds).sort()).toEqual(sample.books.map(b => b.id).sort());
      expect(sample.pages.some(p => p.slug === "about" && p.status === "published")).toBe(true);
      expect(sample.bookingSamples.starterServices).toEqual([]);
    }
    const inventory = (s: typeof en) => s.books.map(b => [b.id, b.slug, b.stockLevel, b.retailPrice]);
    expect(inventory(fr)).toEqual(inventory(en));
  });
});
