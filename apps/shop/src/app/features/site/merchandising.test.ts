import { describe, expect, it } from "vitest";
import { recommendedBooks, editionFacts, sectionBookQuery, selectBooks, withProductsOnHome } from "./merchandising";
const catalog = [{ id: "a", title: "A", status: "published", categories: ["Poetry"] }, { id: "b", title: "B", status: "published" }, { id: "c", title: "C", status: "draft" }, { id: "test", title: "test", status: "published" }, { id: "sss", title: "sss", status: "published" }, { id: "copy", title: "Altrove (Copy)", status: "published" }, { id: "copy2", title: "Copy", status: "published" }];
describe("publisher recommendations", () => {
  it("keeps curator order and excludes missing, duplicate, current and unpublished books", () => {
    expect(recommendedBooks({ id: "a", relatedBookIds: ["c", "missing", "b", "b", "a"] }, catalog).map(b => b.id)).toEqual(["b"]);
  });
  it("uses publication status rather than title guesses for recommendations", () => {
    expect(recommendedBooks({ id: "a", categories: ["Poetry"] }, catalog).map(b => b.id)).toEqual(["b", "test", "sss", "copy"]);
    expect(recommendedBooks({ id: "a", relatedBookIds: ["test", "sss", "copy", "copy2", "b"] }, catalog).map(b => b.id)).toEqual(["test", "sss", "copy", "copy2"]);
  });
  it("an explicitly empty selection hides automatic recommendations", () => {
    expect(recommendedBooks({ id: "a", relatedBookIds: [] }, catalog)).toEqual([]);
  });
  it("fills itself from a hand-picked collection first, then the category (goes well with)", () => {
    const collections = [{ productIds: ["copy2", "a", "c", "sss"] }, { productIds: ["test"], rules: { conditions: [] } }, { productIds: ["b"] }];
    expect(recommendedBooks({ id: "a", categories: ["Poetry"] }, catalog, 4, collections).map(b => b.id)).toEqual(["copy2", "sss", "b", "test"]);
    expect(recommendedBooks({ id: "a", relatedBookIds: ["b"] }, catalog, 4, collections).map(b => b.id)).toEqual(["b"]);
  });
  it("preserves automatic matches for older records without a selection", () => {
    expect(recommendedBooks({ id: "a", categories: ["Poetry"] }, catalog).map(b => b.id)).toEqual(["b", "test", "sss", "copy"]);
  });
});
describe("real edition details", () => {
  it("renders supplied values only, without inventing edition facts", () => {
    expect(editionFacts({ edition: "Second printing", pageCount: 48, publisher: "LM", publishDate: "2026-10-07" })).toEqual([
      { key: "specEdition", value: "Second printing" }, { key: "specPages", value: "48" }, { key: "specPublisher", value: "LM" }, { key: "specPublished", value: "2026-10-07" },
    ]);
    expect(editionFacts({ pageCount: 0 })).toEqual([]);
  });
});

describe("withProductsOnHome", () => {
  const words = { title: "New in the shop", link: "Shop all" };
  const books = [{ id: "1", slug: "mug", title: "Mug", categories: ["Mugs"] }];
  const row = (category: string) => ({ id: category, type: "ProductShowcaseGridSection", settings: { title: category, productSource: "category", productCategory: category } });
  it("fills the first row when the website's categories aren't the shop's", () => {
    const [text, first, second] = withProductsOnHome([{ id: "t", type: "TextSection" }, row("Candles"), row("Tools")], books, [], words);
    expect(text.type).toBe("TextSection");
    expect(first.settings).toMatchObject({ title: "New in the shop", productSource: "newest", linkUrl: "/collections/all", __standIn: "Candles" });
    expect(selectBooks(books, sectionBookQuery(first.settings, []))).toHaveLength(1);
    expect(second.settings.title).toBe("Tools");
  });
  it("leaves a home page alone when a row has products, or the shop has none", () => {
    const list = [row("Candles"), row("Mugs")];
    expect(withProductsOnHome(list, books, [], words)).toBe(list);
    expect(withProductsOnHome([row("Candles")], [], [], words)[0].settings.title).toBe("Candles");
  });
});
