import { describe, expect, it } from "vitest";
import { seoItem, seoPlan, seoReport } from "./seo";

const WORDS = "A stoneware mug glazed in moss green and thrown by hand";
const book = (id: string, over = {}) => ({ id, title: `Mug ${id}`, slug: id, status: "published", retailPrice: 20, description: WORDS, photos: [{ url: "u", altText: "A green mug" }], ...over });
const GOOD = "A hand-thrown stoneware mug in a moss green glaze, for tea, coffee and slow mornings at home.";
const settings = { info: { name: "Kiln" } };
const plan = (books: any[], over = {}, written?: Set<string>) => seoPlan({ books, pages: [], settings, ...over }, written);
const ids = (p: ReturnType<typeof plan>) => p.picks.map((x) => x.book.id);

describe("which products get Google words", () => {
  it("leaves good words, hidden and unpublished products alone, and never writes about a product with nothing said", () => {
    const p = plan([book("good", { metaDescription: GOOD }), book("hidden", { seoNoindex: true }), book("draft", { status: "draft" }), book("thin", { description: "Nice mug" }), book("needs")]);
    expect(ids(p)).toEqual(["needs"]);
    expect(p.picks[0]).toMatchObject({ title: false, description: true });
    expect(p.thin.map((i) => i.id)).toEqual(["thin"]);
  });

  it("starts with what Google shows and nobody opens, then what sells, five at a time", () => {
    const books = ["a", "b", "c", "d", "e", "f"].map((id) => book(id)).concat(book("seen", { metaDescription: GOOD }));
    const orders = [{ paymentStatus: "paid", items: [{ id: "f", quantity: 3 }] }, { paymentStatus: "unpaid", items: [{ id: "e", quantity: 9 }] }];
    const searched = [{ key: "https://x.example/products/seen", clicks: 0, impressions: 400, ctr: 0, position: 6 }];
    const p = plan(books, { orders, searched });
    expect(ids(p)).toEqual(["seen", "f", "a", "b", "c"]);
    expect(p.picks[0]).toMatchObject({ title: true, description: true, seen: 400 });
    expect(p.more).toBe(2);
    expect(ids(plan(books, { orders, searched }, new Set(ids(p))))).toEqual(["d", "e"]);
  });
});

describe("what the AI wrote", () => {
  const pick = { book: book("a", { metaTitle: "Old" }), title: true, description: true };
  const facts = { title: "Mug a", description: `${WORDS}, 350 ml` };
  it("is used only where it was asked for, fits, and says no number the product doesn't", () => {
    expect(seoItem(pick, { metaTitle: "Moss green mug", metaDescription: `${GOOD} 350 ml.` }, facts)).toEqual({ productId: "a", set: { metaTitle: "Moss green mug", metaDescription: `${GOOD} 350 ml.` } });
    expect(seoItem({ ...pick, title: false }, { metaTitle: "Moss green mug", metaDescription: GOOD }, facts)!.set).toEqual({ metaDescription: GOOD });
    expect(seoItem(pick, { metaTitle: "Old", metaDescription: `${GOOD} Only $12.` }, facts)).toBeNull();
    for (const stock of ["It is currently sold out.", "Get it while it is in stock.", "Only a few left."]) expect(seoItem(pick, { metaTitle: "Old", metaDescription: `${GOOD} ${stock}` }, facts)).toBeNull();
    expect(seoItem(pick, { metaTitle: "x".repeat(61), metaDescription: "Short." }, facts)).toBeNull();
  });
});

it("lists only what the owner has to do, each with the page to do it on", () => {
  const report = seoReport(plan([book("pic", { photos: [], metaDescription: GOOD }), book("thin", { description: "Nice mug" })]));
  expect(report.title).toBe("0 of 3 pages ready for Google");
  expect(report.groups[0].rows.map((r) => r.open)).toEqual(["searchCheck", "products/pic", "products/thin"]);
  expect(seoReport(seoPlan({ books: [], pages: [], settings: { info: { name: "Kiln", description: GOOD }, design: { copy: { siteDefaultTitle: "Kiln: mugs made by hand" } } } })).groups).toEqual([]);
});
