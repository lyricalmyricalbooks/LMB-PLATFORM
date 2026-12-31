import { describe, expect, it } from "vitest";
import { findingSample, searchSample } from "../../adminFixture/searchSample";
import { homeWords, searchCheck } from "../../shared/searchCheck";
import { servicePages } from "../../shared/servicePages";
import { deskRows } from "./searchOrder";
import { afterGone, brokenLinks, footerTakes, hardToReach, onGoogle, placeAfter, placesToSend, sendOn, typedProblem, whyLeftOut } from "./searchFinding";
import { everyAddress } from "./deleteProduct";

function shopOf(change: (shop: any) => void = () => {}) {
  const shop: any = searchSample(false);
  change(shop);
  shop.places = { collections: shop.settings.collections, services: shop.services, events: shop.events };
  const check = searchCheck(shop.books, shop.pages, { siteName: "Harbour Clay", home: homeWords(shop.settings), places: shop.places, now: "2026-12-29T12:00:00Z" });
  return { shop, rows: deskRows(check.every, [], shop, new Map(servicePages(shop.services, undefined).map((p) => [p.id, p.slug]))) };
}
const named = (rows: any[]) => rows.map((r) => (r.row || r).item.title);

describe("Can Google find you?", () => {
  it("says which pages Google left out, why, and what helps", () => {
    const { shop, rows } = shopOf(), { on, out, waiting } = onGoogle(rows, findingSample(false, false).pages, shop);
    expect(on + out.length + waiting).toBe(rows.length);
    expect(out.find((o) => o.row.item.title === "Linen napkins")).toMatchObject({ fix: "words", why: expect.stringContaining("For the table") });
    expect(out.find((o) => o.row.item.title === "Beeswax tapers, pair")).toMatchObject({ fix: "link" });
    expect(out.find((o) => o.row.item.title === "Pillar candle")).toMatchObject({ fix: "show" });
  });
  it("counts a page Google lists at its other address", () => {
    const { shop, rows } = shopOf();
    const said = [{ url: "https://shop.example/products/moss-mug", verdict: "NEUTRAL", state: "Alternate page with proper canonical tag", as: "https://shop.example/books/moss-mug" }];
    expect(onGoogle(rows, said, shop).on).toBe(1);
    expect(named(onGoogle(rows, said, shop).out)).toEqual(["Pillar candle"]);
  });
  it("never shows Google's own words", () => {
    for (const state of ["", "URL is unknown to Google", "Server error (5xx)", "Excluded by ‘noindex’ tag", "Soft 404", "Not found (404)"]) expect(whyLeftOut(state).why).not.toMatch(/noindex|URL|404|5xx|canonical/i);
  });
  it("finds pages without a link, and leaves products alone in a shop with only its full list", () => {
    const { shop, rows } = shopOf();
    expect(named(hardToReach(rows, shop, shop.settings)).sort()).toEqual(["About the studio", "Beeswax tapers, pair", "Glaze care guide", "Linen napkins", "Stockists"]);
    const bare = shopOf((s) => { s.settings.collections = []; });
    expect(named(hardToReach(bare.rows, bare.shop, bare.shop.settings))).toEqual(["About the studio", "Stockists", "Glaze care guide"]);
    shop.pages[0].showInFooter = true;
    expect(footerTakes("glaze-care", shop.pages, shop.settings)).toBe(true);
    expect(footerTakes("about", shop.pages, shop.settings)).toBe(false);
  });
  it("lists addresses that lead nowhere with a likely page, until they are sent on", () => {
    const { shop } = shopOf(), missed = findingSample(false, false).missed;
    const lost = brokenLinks(missed, [], shop, shop.settings);
    expect(lost.map((l) => [l.path, l.times, l.to])).toEqual([["/products/nesting-bowl", 14, "/books/nesting-bowls"], ["/page/workshops", 6, undefined], ["/products/mug-moss", 4, "/books/moss-mug"]]);
    const { list, problem } = sendOn([], [{ from: "/page/workshops", to: "/page/about" }]);
    expect(problem).toBe("");
    expect(brokenLinks(missed, list, shop, shop.settings).map((l) => l.path)).not.toContain("/page/workshops");
  });
  it("finds a dead link in the shop's own pages, though nobody asked for it", () => {
    const { shop } = shopOf((s) => { s.pages[0].body += '<a href="/page/gone">Our gone page</a>'; });
    expect(brokenLinks([], [], shop, shop.settings)).toEqual([expect.objectContaining({ path: "/page/gone", times: 0, from: "own" })]);
  });
  it("never calls a product's link broken when it opens: two products with one name are linked by their ids", () => {
    const { shop } = shopOf((s) => { s.books.push({ id: "Xk29BqLmA", title: "Twin", slug: "Xk29BqLmA", status: "published" }, { id: "Zp81CrTnB", title: "Twin", slug: "Zp81CrTnB", status: "draft" }); s.pages[0].body += '<a href="/products/Xk29BqLmA">One</a><a href="/books/Zp81CrTnB?x=1">Not on sale</a><a href="/products/Nope">Gone</a>'; });
    expect(brokenLinks([], [], shop, shop.settings).map((l) => l.path)).toEqual(["/books/zp81crtnb", "/products/nope"]);
  });
  it("finds a dead link of any shape, and leaves the shop's own pages, files and other languages alone", () => {
    const { shop } = shopOf((s) => { s.pages[0].body += '<a href="/old-shop/item?x=1">Old</a><a href="/events">Events</a><a href="/journal/news">News</a><a href="/fr/page/about">FR</a><a href="/files/list.pdf">List</a><a href="//other.example/x">Else</a><a href="/">Home</a>'; });
    expect(brokenLinks([], [], shop, shop.settings).map((l) => l.path)).toEqual(["/old-shop/item"]);
    expect(typedProblem("/events", shop, shop.settings)).toBe("");
  });
  it("sends every address a deleted product had to the new place", () => {
    const from = everyAddress({ id: "B1", slug: "moss-mug" }), { list, problem } = afterGone([], from, "/collections/all");
    expect(problem).toBe("");
    expect(list.map((r) => r.from).sort()).toEqual(["/books/b1", "/books/moss-mug", "/products/b1", "/products/moss-mug"]);
  });
  it("sends a deleted product's address, and older ones that led to it, to its collection", () => {
    const { shop } = shopOf(), book = shop.books[0], place = placeAfter(book, shop, shop.settings)!;
    expect(place).toMatchObject({ to: "/collections/for-the-table", name: "For the table" });
    const { list, problem } = afterGone([{ from: "/products/old-mug", to: "/products/moss-mug" }], "/products/moss-mug", place.to);
    expect(problem).toBe("");
    expect(list.map((r) => r.to)).toEqual([place.to, place.to]);
    expect(placeAfter(shop.books[6] || { id: "x" }, shop, shop.settings)).toMatchObject({ to: "/collections/all" });
    expect(placeAfter({ id: "x" }, shop, { ...shop.settings, shopKind: "services" })).toBeNull();
    expect(typedProblem("/page/nope", shop, shop.settings)).toContain("no page at /page/nope");
    for (const fine of ["/page/about", "/", "https://other.example/x"]) expect(typedProblem(fine, shop, shop.settings)).toBe("");
    expect(placesToSend(shop, shop.settings, [{ slug: "wheel-lesson", name: "Wheel lesson" }]).map((g) => g.label)).toEqual(["Your shop", "Collections", "Products", "Services", "Pages"]);
  });
});
