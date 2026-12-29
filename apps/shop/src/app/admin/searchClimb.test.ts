import { describe, expect, it } from "vitest";
import { searchFigures, searchSample } from "../../adminFixture/searchSample";
import { homeWords, searchCheck } from "../../shared/searchCheck";
import { searchedRange } from "../../shared/searchedPages";
import { servicePages } from "../../shared/servicePages";
import { climbs, movedUp } from "./searchClimb";
import { deskRows } from "./searchOrder";

const at = Date.parse("2026-12-29T12:00:00Z");
function run(change: (shop: any, report: any) => void = () => {}) {
  const shop: any = searchSample(false), report: any = searchFigures(searchedRange(28, at));
  change(shop, report);
  const places = { collections: shop.settings.collections, services: shop.services, events: shop.events };
  const check = searchCheck(shop.books, shop.pages, { siteName: "Harbour Clay", home: homeWords(shop.settings), places, now: new Date(at).toISOString() });
  return climbs(report, deskRows(check.every, report.pages, shop, new Map(servicePages(shop.services, undefined).map((p) => [p.id, p.slug]))), { ...shop, places }, shop.settings);
}
const find = (list: ReturnType<typeof run>, words: string) => list.find((c) => c.words === words);
const undone = (c: any) => c.steps.filter((s: any) => !s.done).map((s: any) => s.id);

describe("Climb higher", () => {
  it("lists searches just under the top with the page Google shows and its place before", () => {
    const list = run(), bowls = find(list, "nesting bowls")!;
    expect(bowls).toMatchObject({ place: 11, was: 15, row: { item: { id: "s2" } } });
    // Already near the top, hidden from Google, or for a page nobody can name.
    for (const words of ["pottery halifax", "beeswax pillar candle", "gift for a tea drinker"]) expect(find(list, words)).toBeUndefined();
  });
  it("ticks what the shop has, and names what is left", () => {
    const list = run();
    expect(undone(find(list, "linen napkins canada"))).toEqual(["words", "page", "link", "photo"]);
    expect(undone(find(list, "speckled dinner plates"))).toEqual([]);
    const said = run((shop) => { shop.books[2].metaDescription = "Linen napkins, sent across Canada."; shop.pages[0].body += '<a href="/products/linen-napkins">Napkins</a>'; });
    expect(undone(find(said, "linen napkins canada"))).toEqual(["page", "photo"]);
  });
  it("does not count a collection shoppers can't open", () => {
    const list = run((shop) => { shop.settings.collections[0].hidden = true; });
    expect(undone(find(list, "speckled dinner plates"))).toEqual(["link"]);
  });
  it("counts the shop's menus as links, and leaves out hidden ones", () => {
    const page = (change: (shop: any) => void) => {
      const list = run((shop, report) => { change(shop); report.queries.push({ key: "pottery stockists", impressions: 90, clicks: 1, ctr: 1, position: 9 }); report.pageWords.push({ page: "https://shop.example/page/stockists", words: "pottery stockists", impressions: 90, clicks: 1 }); });
      return undone(find(list, "pottery stockists")).includes("link");
    };
    const item = { id: "m1", label: "Stockists", type: "page", value: "stockists" };
    expect(page(() => {})).toBe(true);
    expect(page((shop) => { shop.pages[1].showInNav = true; })).toBe(false);
    expect(page((shop) => { shop.pages[1].showInFooter = true; })).toBe(false);
    for (const where of ["header", "footer"]) {
      expect(page((shop) => { shop.settings.design.menus = { [where]: [item] }; })).toBe(false);
      expect(page((shop) => { shop.settings.design.menus = { [where]: [{ ...item, hidden: true }] }; })).toBe(true);
    }
    expect(page((shop) => { shop.settings.design.menus = { header: [{ id: "m0", label: "More", type: "home", children: [item] }] }; })).toBe(false);
  });
  it("does not take a longer address, or a collection of the same name, for a link", () => {
    const list = run((shop) => { shop.pages[0].body += '<a href="/products/linen-napkins-large">Large</a> <a href="/collections/linen-napkins">All napkins</a>'; });
    expect(undone(find(list, "linen napkins canada"))).toContain("link");
  });
  it("reads the description a page gets by itself", () => {
    const list = run((shop, report) => { shop.pages[1].body = "<p>Our pottery stockists are independent shops across Nova Scotia, from Lunenburg to Wolfville.</p>"; report.queries.push({ key: "pottery stockists", impressions: 90, clicks: 1, ctr: 1, position: 9 }); report.pageWords.push({ page: "https://shop.example/page/stockists", words: "pottery stockists", impressions: 90, clicks: 1 }); });
    expect(undone(find(list, "pottery stockists"))).toEqual(["link"]);
  });
  it("reads what a service and a maker's product say by themselves", () => {
    const list = run((shop, report) => {
      const ask = (words: string, page: string) => { report.queries.push({ key: words, impressions: 90, clicks: 1, ctr: 1, position: 9 }); report.pageWords.push({ page: `https://shop.example/${page}`, words, impressions: 90, clicks: 1 }); };
      Object.assign(shop.books[2], { authorName: "Mara Lind", metaTitle: "" });
      report.pageWords = report.pageWords.filter((p: any) => !/napkins/.test(p.page));
      ask("napkins mara lind", "products/linen-napkins");
      Object.assign(shop.services[0], { searchTitle: "", searchDescription: "" });
      report.pageWords = report.pageWords.filter((p: any) => !/wheel-lesson/.test(p.page));
      ask("wheel lesson halifax", "book/wheel-lesson");
    });
    expect(find(list, "wheel lesson halifax")!.steps[0]).toMatchObject({ id: "words", done: true });
    const words = find(list, "napkins mara lind")!.steps;
    expect(words.filter((s) => s.done).map((s) => s.id)).toEqual(expect.arrayContaining(["words", "page"]));
  });
  it("finds one event at its own address", () => {
    const list = run((shop, report) => {
      shop.events[0] = { ...shop.events[0], id: "kiln-day" };
      report.queries.push({ key: "kiln opening", impressions: 90, clicks: 1, ctr: 1, position: 9 });
      report.pageWords.push({ page: "https://shop.example/events?event=kiln-day", words: "kiln opening", impressions: 90, clicks: 1 });
    });
    expect(find(list, "kiln opening")?.row.item).toMatchObject({ kind: "event", id: "kiln-day" });
  });
  it("takes a link to a product's own id for a link", () => {
    const list = run((shop) => { shop.pages[0].body += `<a href="/products/${shop.books[2].id}">Napkins</a>`; });
    expect(undone(find(list, "linen napkins canada"))).not.toContain("link");
  });
  it("never asks a page to say near me, and leaves the shop's own name alone", () => {
    const list = run((shop, report) => { shop.settings.design.copy.siteDefaultTitle = "Our pottery shop"; report.queries.push({ key: "harbour clay", impressions: 90, clicks: 1, ctr: 1, position: 7 }); report.pageWords.push({ page: "https://shop.example/", words: "harbour clay", impressions: 90, clicks: 1 }); });
    expect(undone(find(list, "pottery shop near me"))).toEqual([]);
    expect(find(list, "harbour clay")).toBeUndefined();
  });
  it("says nothing without Google's words for each page", () => {
    expect(run((_, report) => { delete report.pageWords; })).toEqual([]);
  });
  it("counts places climbed", () => { expect([movedUp(11, 15), movedUp(7, 6), movedUp(7, undefined)]).toEqual([4, -1, 0]); });
});
