import { describe, expect, it } from "vitest";
import { forwards } from "./missedPages";
import { ownIdeas, postIdeas } from "./postIdeas";
import { introPicks } from "./collectionIntros";
import { liveEventPages } from "./sectionPages";

const shop = {
  books: [
    { id: "a", slug: "nesting-bowls", title: "Nesting bowls", status: "published", description: "<p>Three bowls.</p>" },
    { id: "b", slug: "blue-mug", title: "Blue mug", status: "published" }, { id: "c", slug: "green-mug", title: "Green mug", status: "published" },
    { id: "d", slug: "wedding-list", title: "Wedding list", status: "draft" },
  ],
  pages: [{ id: "p", slug: "care", title: "Looking after stoneware", status: "published" }],
  settings: { info: { name: "Harbour Clay" }, collections: [{ id: "t", name: "Table", slug: "table" }, { id: "x", name: "Said", slug: "said", description: "Words." }, { id: "h", name: "Hidden", hidden: true }] },
};
const missed = (path: string, times = 3) => ({ path, times, last: "2026-12-23T00:00:00Z" });
const seen = (key: string, impressions: number) => ({ key, impressions, clicks: 0, ctr: 0, position: 9 });

describe("addresses that lead nowhere", () => {
  it("suggests the page most like it, most asked for first", () => {
    expect(forwards([missed("/books/blue-mugs", 2), missed("/products/nesting-bowl", 9)], shop).map((f) => [f.path, f.to])).toEqual([["/products/nesting-bowl", "/books/nesting-bowls"], ["/books/blue-mugs", "/books/blue-mug"]]);
  });
  it("suggests nothing when two pages are as close, none is, or the page isn't public", () => {
    expect(forwards([missed("/books/mug"), missed("/careers"), missed("/wedding-list")], shop).every((f) => !f.to)).toBe(true);
  });
  it("leaves out an address asked for once", () => expect(forwards([missed("/books/blue-mugs", 1)], shop)).toEqual([]));
});

describe("what to write about", () => {
  it("puts questions first, and leaves out the shop's name, products it has and the same post twice", () => {
    expect(postIdeas([seen("handmade wedding gift bowls", 90), seen("how to wash linen napkins", 20), seen("washing linen napkins", 60), seen("harbour clay studio halifax", 500), seen("blue mug", 400), seen("what is raku", 5)], shop).map((i) => i.topic))
      .toEqual(["how to wash linen napkins", "handmade wedding gift bowls"]);
  });
  it("starts from the shop's own things before Google has anything to say", () => {
    expect(ownIdeas(shop).map((i) => i.topic)).toEqual(["The story behind Nesting bowls", "How to choose from our Table", "Questions people ask about Blue mug"]);
    expect(ownIdeas({ books: [] })).toEqual([]);
  });
});

describe("introductions for collections", () => {
  it("picks only shown collections with nothing said and enough inside", () => {
    expect(introPicks(shop, () => shop.books.slice(0, 2))).toEqual([{ id: "t", name: "Table", products: "Nesting bowls: Three bowls.\nBlue mug" }]);
    expect(introPicks(shop, () => shop.books.slice(0, 1))).toEqual([]);
  });
});

it("lists only events still to come", () => {
  const now = Date.parse("2026-12-23T00:00:00Z");
  expect(liveEventPages({ eventsLive: true, eventPages: [{ id: "evt_new", until: "2027-01-01T00:00:00Z" }, { id: "evt_old", until: "2026-01-01T00:00:00Z" }] } as any, now).map((e: any) => e.id ?? e)).toEqual(["evt_new"]);
});
