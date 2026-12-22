import { expect, it } from "vitest";
import { comparedText, placeText, rarelyOpened, searchedPlace, searchedRange, wordsTyped } from "./searchedWords";

const shop = { books: [{ id: "b1", slug: "night-songs", title: "Night Songs", status: "published" }], pages: [{ slug: "gift-guide", title: "Gift guide" }] };
const row = (key: string, impressions: number, clicks: number, position = 8) => ({ key, impressions, clicks, ctr: 0, position });

it("asks for full days only, and the same number of days before", () => {
  expect(searchedRange(28, Date.UTC(2026, 11, 22, 12))).toEqual({ startDate: "2026-11-22", endDate: "2026-12-19", prevStartDate: "2026-10-25", prevEndDate: "2026-11-21" });
});
it("names each page as the shop does, and drops pages that are gone", () => {
  expect(searchedPlace("https://a.example/", shop)).toMatchObject({ title: "Home page", place: { kind: "home" } });
  expect(searchedPlace("https://a.example/books/night-songs?ref=x", shop)).toMatchObject({ title: "Night Songs", place: { kind: "product", id: "b1" } });
  expect(searchedPlace("https://a.example/page/gift-guide", shop)).toMatchObject({ title: "Gift guide", place: { kind: "page", slug: "gift-guide" } });
  expect(searchedPlace("https://a.example/book/cut-and-style", shop)).toMatchObject({ title: "Cut and style", place: { kind: "services" } });
  expect(searchedPlace("https://a.example/books/gone", shop)).toBeNull();
  expect(searchedPlace("https://a.example/%E0", shop)).toBeNull();
});
it("lists pages seen often and rarely opened, adding up a page's addresses", () => {
  const rare = rarelyOpened([
    row("https://a.example/books/night-songs", 300, 1), row("https://a.example/products/night-songs", 320, 3), // one product, two addresses
    row("https://a.example/page/gift-guide", 20, 0), // too few to say anything
    row("https://a.example/", 900, 60), // opened plenty
    row("https://a.example/book", 500, 0, 48), // too far down: its place is the reason
  ], shop);
  expect(rare).toEqual([{ key: "product:b1", title: "Night Songs", seen: 620, opened: 4, place: { kind: "product", id: "b1" } }]);
});
it("puts the words that bring people in first", () => {
  expect(wordsTyped([row("a", 50, 0), row("b", 10, 2), row("c", 90, 0), row(" ", 9, 9)]).map((r) => r.key)).toEqual(["b", "c", "a"]);
});
it("says places and changes in plain words", () => {
  expect([1, 2.4, 3, 8.2, 11, 12, 13, 21, 22, 111, 0].map(placeText)).toEqual(["1st", "2nd", "3rd", "8th", "11th", "12th", "13th", "21st", "22nd", "111th", ""]);
  const total = (clicks: number, impressions = 10) => ({ clicks, impressions, ctr: 0, position: 1 });
  expect(comparedText(total(148), total(117), "the 28 days before")).toBe("31 more than the 28 days before");
  expect(comparedText(total(3), total(5), "the 7 days before")).toBe("2 fewer than the 7 days before");
  expect(comparedText(total(3), total(0, 0), "the 7 days before")).toBe("");
});
