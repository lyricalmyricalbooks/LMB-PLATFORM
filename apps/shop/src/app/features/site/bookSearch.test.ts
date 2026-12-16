import { describe, expect, it } from "vitest";
import { searchVariantId, matchesSearch, searchScore } from "./bookSearch";

const hobbit = { title: "The Hobbit", authorName: "J. R. R. Tolkien", isbn: "978-0-261-10221-7", categories: ["Fantasy"] };
const cafe = { title: "Café Society", subtitle: "Poems", authorName: "Zoë Ng" };

describe("bookSearch", () => {
  it("needs every word, in any order", () => {
    expect(matchesSearch(hobbit, "tolkien hobbit")).toBe(true);
    expect(matchesSearch(hobbit, "hobbit dragon")).toBe(false);
  });
  it("ignores accents and case", () => {
    expect(matchesSearch(cafe, "CAFE")).toBe(true);
    expect(matchesSearch(cafe, "zoe")).toBe(true);
  });
  it("finds ISBNs with or without hyphens", () => {
    expect(matchesSearch(hobbit, "9780261102217")).toBe(true);
    expect(matchesSearch(hobbit, "978-0-261-10221-7")).toBe(true);
  });
  it("forgives one typo in longer words only", () => {
    expect(matchesSearch(hobbit, "hobbbit")).toBe(true);
    expect(matchesSearch(hobbit, "tolkein")).toBe(true);
    expect(matchesSearch(hobbit, "hobt")).toBe(false);
  });
  it("ranks title starts above author matches", () => {
    expect(searchScore(hobbit, "hobbit")).toBeGreaterThan(searchScore(hobbit, "tolkien"));
  });
  it("matches everything when empty", () => {
    expect(matchesSearch(hobbit, "  ")).toBe(true);
  });
});

it("matches a single made option and ranks exact identifiers first", () => {
  const item = { title: "Cœur", variants: [
    { id: "a", sku: "BL-001", options: { Colour: "Blue", Size: "Medium" } },
    { id: "b", isbn: "978-1234567890", options: { Colour: "Red", Size: "Large" } },
    { id: "c", sku: "ZZ-432", notMade: true },
  ] };
  expect(matchesSearch(item, "coeur blue medium")).toBe(true);
  expect(matchesSearch(item, "blue large")).toBe(false);
  expect(searchVariantId(item, "bl001")).toBe("a");
  expect(searchVariantId(item, "9781234567890")).toBe("b");
  expect(searchVariantId(item, "ZZ432")).toBeNull();
  expect(searchVariantId({ variants: [item.variants[0], item.variants[0]] }, "BL-001")).toBeNull();
  expect(searchScore(item, "bl001")).toBeGreaterThan(searchScore({ title: "BL001" }, "bl001"));
});
