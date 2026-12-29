import { describe, expect, it } from "vitest";
import { searchCheck } from "../../shared/searchCheck";
import { changedToday, deskRows, fixPins, nextFix, saysWords, searchDays, waitWords, wordsFor } from "./searchOrder";
import { searchedRange } from "./searchedWords";

const LONG = "Three stoneware bowls that stack inside each other, made by hand in our studio and safe in the dishwasher for every day.";
const book = (id: string, over: any = {}) => ({ id, slug: id, title: id, status: "published", photos: [{ url: "/x.jpg", altText: `A real photo of ${id} on a table` }], description: LONG, metaTitle: `${id} by hand`, metaDescription: LONG, ...over });
const shop = { books: [book("bowls"), book("napkins", { description: "", metaDescription: "" }), book("candle", { description: "", metaDescription: "" }), book("mug")], pages: [] as any[] };
const row = (path: string, impressions: number, clicks: number, position = 8) => ({ key: `https://s.example/${path}`, impressions, clicks, ctr: 0, position });
const every = () => searchCheck(shop.books, shop.pages).every;

describe("which page comes first", () => {
  it("puts the page many people see and few open first, then what is missing, the most seen first", () => {
    const rows = deskRows(every(), [row("books/bowls", 500, 2), row("products/bowls", 120, 2), row("books/candle", 90, 9), row("books/mug", 300, 40)], shop);
    expect(rows.map((r) => [r.item.id, r.seen, r.opened, r.rare, r.fix])).toEqual([["bowls", 620, 4, true, false], ["candle", 90, 9, false, true], ["napkins", 0, 0, false, true], ["mug", 300, 40, false, false]]);
    expect(nextFix(rows)?.item.id).toBe("bowls");
  });
  it("still has a first page before Google is connected, and none when all is well", () => {
    const rows = deskRows(every(), null, shop);
    expect(rows[0]).toMatchObject({ fix: true, seen: null, opened: null });
    expect(nextFix(rows.filter((r) => !r.fix))).toBeNull();
  });
  it("lets a page rest once its words are changed, until there is something to compare", () => {
    const seen = [row("books/bowls", 500, 2)], fix = changedToday("product:bowls", "bowls", Date.parse("2026-12-29T15:00:00Z"));
    expect(fix.ready).toBe("2027-01-29");
    expect(deskRows(every(), seen, shop, undefined, [fix]).find((r) => r.item.id === "bowls")).toMatchObject({ rare: false, changed: fix });
    expect(deskRows(every(), seen, shop, undefined, [{ ...fix, before: 2, after: 2 }])[0]).toMatchObject({ rare: true, changed: null });
  });
  it("finds a service by its own address", () => {
    const { every: all } = searchCheck([], [], { places: { services: [{ id: "abc", name: "Wheel lesson", active: true, description: LONG }] } });
    const rows = deskRows(all, [row("book/wheel-lesson", 40, 5)], shop, new Map([["abc", "wheel-lesson"]]));
    expect(rows.find((r) => r.item.kind === "service")).toMatchObject({ seen: 40, opened: 5 });
  });
});

describe("the chart", () => {
  const now = Date.parse("2026-12-29T15:00:00Z");
  const all = (days: number) => { const r = searchedRange(days, now), list = []; for (let at = Date.parse(`${r.prevStartDate}T12:00:00Z`); at <= Date.parse(`${r.endDate}T12:00:00Z`); at += 86_400_000) list.push({ key: new Date(at).toISOString().slice(0, 10), clicks: at >= Date.parse(`${r.startDate}T00:00:00Z`) ? 2 : 1, impressions: 10 }); return searchDays(list, r); };
  it("sets each day beside the same day before", () => {
    const days = all(28);
    expect(days).toHaveLength(28);
    expect(days[0]).toMatchObject({ key: "2026-11-29", clicks: 2, clicksBefore: 1 });
    expect(days.at(-1)).toMatchObject({ key: "2026-12-26", clicks: 2, clicksBefore: 1 });
  });
  it("groups long periods in whole weeks and months", () => {
    expect(all(90)).toHaveLength(12);
    expect(new Set(all(90).map((d) => `${d.clicks}/${d.clicksBefore}`))).toEqual(new Set(["14/7"]));
    expect(all(365)).toHaveLength(12);
    expect(new Set(all(365).map((d) => d.clicks))).toEqual(new Set([60]));
  });
  it("marks the days words changed, together when they share one", () => {
    const fix = (day: string, name: string) => ({ key: `product:${name}`, name, day, ready: "", before: null, after: null });
    expect(fixPins([fix("2026-12-10", "Mug"), fix("2026-12-10", "Bowl"), fix("2026-12-20", "Cup"), fix("2026-10-01", "Old")], all(28)).map((p) => p.title)).toEqual(["New words on 2 pages", "New words: Cup"]);
  });
  it("draws nothing when Google sent no days", () => { expect(searchDays(undefined, searchedRange(28, now))).toEqual([]); });
});

describe("words", () => {
  it("knows which searches the words already answer", () => {
    expect(saysWords("nesting bowl", "Stoneware nesting bowls")).toBe(true);
    expect(saysWords("café mugs for tea", "Cafe mug, blue")).toBe(true);
    expect(saysWords("handmade bowls", "Stoneware nesting bowls")).toBe(false);
  });
  it("adds up what people typed for one page", () => {
    const report: any = { pageWords: [{ page: "https://s.example/books/mug", words: "mug", clicks: 1, impressions: 5 }, { page: "https://s.example/products/mug", words: "mug", clicks: 1, impressions: 4 }, { page: "https://s.example/books/bowls", words: "bowl", clicks: 0, impressions: 50 }] };
    expect(wordsFor("product:mug", report, shop)).toEqual([{ words: "mug", clicks: 2, impressions: 9 }]);
  });
  it("counts down to the day there is something to compare", () => {
    const now = Date.parse("2026-12-29T15:00:00Z");
    expect([waitWords("2027-01-07", now), waitWords("2026-12-30", now), waitWords("2026-12-29", now)]).toEqual(["Ready in 9 days", "Ready tomorrow", "Counting now"]);
  });
});
