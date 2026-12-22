import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { fillSummary, fillWrites, needsWords, searchCheck } from "./searchCheck";

const NOW = "2026-12-03T12:00:00.000Z";
const LONG = "A risograph zine of night-bus poems, printed in two colours on recycled paper. Thirty-two pages, stapled by hand in Toronto.";

const book = (over: Record<string, any> = {}) => ({
  id: "b1", title: "Night Buses", slug: "night-buses", status: "published", description: LONG,
  photos: [{ url: "https://img.example/1.jpg", altText: "Night Buses cover" }], ...over,
});
const page = (over: Record<string, any> = {}) => ({
  id: "p1", title: "About the press", slug: "about", status: "published",
  body: "<p>We are a small press in Toronto publishing poetry, zines and artists' books since 2019. Everything is printed in our studio.</p>", ...over,
});

describe("Search check", () => {
  it("gives the shop's server the same answer as the admin", () => {
    const server = createRequire(import.meta.url)("../../functions/shared/searchCheck.js");
    const books = [book({ description: "Short.", photos: [{ url: "u", altText: "IMG_1.jpg" }] }), book({ id: "b2" })];
    expect(server.searchCheck(books, [page()], { now: NOW })).toEqual(searchCheck(books, [page()], { now: NOW }));
  });


  it("counts a well-made product and page as ready, with nothing to show", () => {
    const out = searchCheck([book()], [page({ metaDescription: "A small press in Toronto publishing poetry, zines and artists' books since 2019, printed in our own studio." })], { now: NOW });
    expect(out).toMatchObject({ checked: 2, ready: 2, items: [], fillable: 0 });
  });

  it("checks only what Google may list: live products and published pages, never drafts, gift cards or later posts", () => {
    const out = searchCheck(
      [book({ id: "d", status: "draft", description: "" }), book({ id: "g", productType: "giftCard", description: "" }), book({ id: "s", scheduleDate: "2027-01-01", description: "" })],
      [page({ id: "x", status: "draft" }), page({ id: "m", status: "members" }), page({ id: "later", kind: "post", publishedOn: "2026-12-31" })],
      { now: NOW },
    );
    expect(out.checked).toBe(0);
  });

  it("a Services shop has only its pages checked, as its products stay off Google", () => {
    expect(searchCheck([book({ description: "" })], [page()], { now: NOW, servicesOnly: true }).checked).toBe(1);
  });

  it("fills a product's description and photo descriptions from its own words", () => {
    const b = book({ description: "<p>Poems about the 300 bus, the 505 streetcar and the last train home at night.</p>", photos: [{ url: "u1", altText: "IMG_1234.jpg" }, { url: "u2", altText: "", choice: "Red" }, { url: "u3", altText: "Back cover" }] });
    const out = searchCheck([b], [], { now: NOW, siteName: "Your Press" });
    const [item] = out.items;
    expect(item.problems.map((p) => p.id)).toEqual(["noDescription", "photoAlt"]);
    expect(item.problems[1].text).toBe("2 photos with no description");
    expect(item.fill?.words).toEqual(["Google description", "2 photo descriptions"]);
    expect(item.fill?.patch.metaDescription).toContain("Poems about the 300 bus");
    expect(item.fill?.patch.photos.map((p: any) => p.altText)).toEqual(["Night Buses", "Night Buses in red", "Back cover"]);
    expect(out.counts.photoAlt).toBe(2);
    expect(out.fillable).toBe(1);
    const writes = fillWrites(out, [b], []);
    expect(writes[0].before.metaDescription).toBe("");
    expect(writes[0].before.photos).toBe(b.photos);
    expect(fillSummary(writes)).toBe("1 Google description and 2 photo descriptions");
  });

  it("never pins a description that says too little: the product needs the owner's own words", () => {
    const out = searchCheck([book({ description: "", title: "Tote" })], [], { now: NOW });
    expect(out.items[0].fill).toBeNull();
    expect(needsWords(out.items[0])).toBe(true);
  });

  it("never replaces the owner's own words", () => {
    const b = book({ metaDescription: "My own words.", description: "", photos: [{ url: "u", altText: "A blue tote on a chair" }] });
    const out = searchCheck([b], [], { now: NOW });
    // Short, so it's noted, but it still counts as ready and there is nothing to fill in.
    expect(out.items.map((i) => [i.problems, i.fill])).toEqual([[[{ id: "shortDescription", level: "note", text: "Google description is short" }], null]]);
    expect(out.ready).toBe(1);
  });

  it("flags a missing photo, a long title, a long description and a product hidden from search as a note", () => {
    const out = searchCheck([
      book({ id: "a", photos: [] }),
      book({ id: "b", slug: "b", metaTitle: "An extremely long search title that runs well past what Google shows in results", metaDescription: "x".repeat(170) }),
      book({ id: "c", slug: "c", title: "Hidden one", seoNoindex: true }),
    ], [], { now: NOW });
    const byId = Object.fromEntries(out.items.map((i) => [i.id, i.problems.map((p) => p.id)]));
    expect(byId).toEqual({ a: ["noPhoto"], b: ["longTitle", "longDescription"], c: ["hidden"] });
    expect(out.ready).toBe(1);
    expect(out.items.at(-1)?.id).toBe("c");
  });

  it("notes two pages Google would list with the same title, products and pages alike", () => {
    const out = searchCheck([book({ id: "a" }), book({ id: "b", slug: "night-buses-2" })], [page({ title: "Night buses" })], { now: NOW });
    expect(out.counts.sameTitle).toBe(3);
  });

  it("fills a page's search title and description from its words, but leaves an empty page to the owner", () => {
    const out = searchCheck([], [page(), page({ id: "p2", slug: "empty", title: "Stockists", body: "" })], { now: NOW });
    const filled = out.items.find((i) => i.id === "p1")!;
    expect(filled.fill?.words).toEqual(["Google title", "Google description"]);
    expect(filled.fill?.patch).toEqual({ seoTitle: "About the press", metaDescription: expect.stringContaining("We are a small press") });
    const empty = out.items.find((i) => i.id === "p2")!;
    expect(empty.fill).toBeNull();
    expect(needsWords(empty)).toBe(true);
    expect(fillSummary(fillWrites(out, [], [page()]))).toBe("1 Google description and 1 Google title");
  });
});
