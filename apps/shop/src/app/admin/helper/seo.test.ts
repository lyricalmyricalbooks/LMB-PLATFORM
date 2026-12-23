import { describe, expect, it } from "vitest";
import { seoItem, seoKey, seoPlan, seoReport, type SeoPick } from "./seo";

const WORDS = "A stoneware mug glazed in moss green and thrown by hand";
const book = (id: string, over = {}) => ({ id, title: `Mug ${id}`, slug: id, status: "published", retailPrice: 20, description: WORDS, photos: [{ url: "u", altText: "A green mug" }], ...over });
const GOOD = "A hand-thrown stoneware mug in a moss green glaze, for tea, coffee and slow mornings at home.";
const settings = { info: { name: "Kiln" } };
const plan = (books: any[], over = {}, written?: Set<string>) => seoPlan({ books, pages: [], settings, ...over }, written, NOW);
const NOW = "2026-12-23T12:00:00Z";
const ids = (p: ReturnType<typeof plan>) => p.picks.filter((x) => x.kind !== "home").map((x) => x.id);
const DONE = { info: { name: "Kiln", description: GOOD }, design: { copy: { siteDefaultTitle: "Kiln: mugs made by hand" } } };

describe("which pages get Google words", () => {
  it("leaves good words, hidden and unpublished products alone, and never writes about a product with nothing said", () => {
    const p = plan([book("good", { metaDescription: GOOD }), book("hidden", { seoNoindex: true }), book("draft", { status: "draft" }), book("thin", { description: "Nice mug" }), book("needs")]);
    expect(ids(p)).toEqual(["needs"]);
    expect(p.picks.find((x) => x.id === "needs")).toMatchObject({ kind: "product", title: false, description: true });
    expect(p.thin.map((i) => i.id)).toContain("thin");
  });

  it("starts with the home page, then what Google shows and nobody opens, then what sells, eight at a time", () => {
    const books = ["a", "b", "c", "d", "e", "f", "g", "h"].map((id) => book(id)).concat(book("seen", { metaDescription: GOOD }));
    const orders = [{ paymentStatus: "paid", items: [{ id: "f", quantity: 3 }] }, { paymentStatus: "unpaid", items: [{ id: "e", quantity: 9 }] }];
    const searched = [{ key: "https://x.example/products/seen", clicks: 0, impressions: 400, ctr: 0, position: 6 }];
    const p = plan(books, { orders, searched });
    expect(p.picks.map(seoKey)).toEqual(["home:home", "product:seen", "product:f", "product:a", "product:b", "product:c", "product:d", "product:e"]);
    expect(p.picks[1]).toMatchObject({ title: true, description: true, seen: 400 });
    expect(p.more).toBe(2);
    expect(ids(plan(books, { orders, searched }, new Set(p.picks.map(seoKey))))).toEqual(["g", "h"]);
  });

  it("covers collections, services, pages and posts, and writes only from what each one says", () => {
    const body = "<p>We are two potters and a kiln by the harbour in Halifax.</p>";
    const p = seoPlan({
      books: [book("a", { metaDescription: GOOD, onSale: true }), book("b", { metaDescription: GOOD })], settings: DONE,
      pages: [{ id: "about", slug: "about", title: "About", status: "published", body }, { id: "empty", slug: "empty", title: "Empty", status: "published", body: "" }, { id: "n", slug: "n", kind: "post", title: "News", status: "published", body }],
      places: {
        collections: [{ id: "table", name: "For the table", productIds: ["a", "b"] }, { id: "bare", name: "Bare", productIds: [] }],
        services: [{ id: "wheel", name: "Wheel lesson", active: true, minutes: 90, description: "Your first time at the wheel, one to one, with two pots to keep.", searchTitle: "x".repeat(80) }] as any,
        events: [{ id: "e", title: "Kiln night", status: "live", start: "2027-01-01T20:00:00Z", description: "" }] as any,
      },
    }, new Set(), NOW);
    expect(p.picks.map(seoKey).sort()).toEqual(["collection:table", "page:about", "post:n", "service:wheel"]);
    expect(p.picks.find((x) => x.kind === "collection")!.text).toContain("Mug a, Mug b");
    expect(p.picks.find((x) => x.kind === "service")).toMatchObject({ title: true, description: false, now: { title: "x".repeat(80) } });
    expect(p.thin.map(seoKey).sort()).toEqual(["collection:bare", "page:empty"]);
    // An event's own words are all Google shows, so it is the owner's to write.
    expect(seoReport(p).groups[0].rows.map((r) => r.open)).toContain("events");
  });
});

describe("what the AI wrote", () => {
  const pick: SeoPick = { kind: "product", id: "a", name: "Mug a", book: book("a"), title: true, description: true, now: { title: "Old", description: "" } };
  const facts = { title: "Mug a", description: `${WORDS}, 350 ml` };
  it("is used only where it was asked for, fits, and says no number the page doesn't", () => {
    expect(seoItem(pick, { title: "Moss green mug", description: `${GOOD} 350 ml.` }, facts)).toEqual({ kind: "product", id: "a", title: "Moss green mug", description: `${GOOD} 350 ml.` });
    expect(seoItem({ ...pick, title: false }, { title: "Moss green mug", description: GOOD }, facts)).toEqual({ kind: "product", id: "a", description: GOOD });
    expect(seoItem(pick, { title: "Old", description: `${GOOD} Only $12.` }, facts)).toBeNull();
    for (const stock of ["It is currently sold out.", "Get it while it is in stock.", "Only a few left."]) expect(seoItem(pick, { title: "Old", description: `${GOOD} ${stock}` }, facts)).toBeNull();
    expect(seoItem(pick, { title: "x".repeat(61), description: "Short." }, facts)).toBeNull();
  });
  it("names the shop in the home page's title, or keeps the title as it is", () => {
    const home: SeoPick = { ...pick, kind: "home", id: "home", book: undefined };
    expect(seoItem(home, { title: "Handmade mugs in Halifax", description: GOOD }, facts, "Kiln")).toEqual({ kind: "home", id: "home", description: GOOD });
    expect(seoItem(home, { title: "Kiln: handmade mugs", description: GOOD }, facts, "Kiln")).toMatchObject({ title: "Kiln: handmade mugs" });
  });
});

it("lists only what the owner has to do, each with the page to do it on", () => {
  const report = seoReport(plan([book("pic", { photos: [], metaDescription: GOOD }), book("thin", { description: "Nice mug" })], { settings: DONE }));
  expect(report.title).toBe("1 of 3 pages ready for Google");
  expect(report.groups[0].rows.map((r) => r.open)).toEqual(["products/pic", "products/thin"]);
  expect(seoReport(plan([], { settings: DONE })).groups).toEqual([]);
});
