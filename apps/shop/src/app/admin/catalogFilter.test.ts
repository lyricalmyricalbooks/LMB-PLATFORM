import { describe, expect, it } from "vitest";
import type { StockInfo } from "./catalogList";
import { catalogFilterCounts, filterCatalogBooks } from "./catalogFilter";

const stock = (kind: StockInfo["kind"]): StockInfo => ({
  kind,
  count: kind === "soldout" ? 0 : kind === "low" ? 2 : 10,
  tone: "neutral",
  text: kind,
  sortValue: 1,
});

describe("catalogFilter", () => {
  const rows = [
    { id: "1", title: "Blue Mug", status: "published", sku: "MUG-1", tags: ["ceramic"] },
    { id: "2", title: "Draft Zine", status: "draft", sku: "ZINE-2" },
    { id: "3", title: "Sold Out Tee", status: "published", sku: "TEE-3" },
  ];
  const reasons = new Map<string, string[]>([
    ["1", ["No photo"]],
    ["2", []],
    ["3", []],
  ]);
  const stockOf = (b: any) => (b.id === "3" ? stock("soldout") : b.id === "1" ? stock("low") : stock("instock"));
  const unsold = new Map<string, number | null>([["3", 120]]);

  it("computes counts for every smart view", () => {
    expect(catalogFilterCounts(rows, { reasons, stockOf, unsold })).toEqual({
      all: 3,
      published: 2,
      draft: 1,
      low: 1,
      soldOut: 1,
      attention: 1,
      noPhoto: 1,
      unsold: 1,
    });
  });

  it("filters by smart view, tag, and inline search query", () => {
    expect(filterCatalogBooks(rows, { view: "draft", query: "", tag: "", reasons, stockOf, unsold }).map((b) => b.id)).toEqual(["2"]);
    expect(filterCatalogBooks(rows, { view: "noPhoto", query: "", tag: "", reasons, stockOf, unsold }).map((b) => b.id)).toEqual(["1"]);
    expect(filterCatalogBooks(rows, { view: "soldOut", query: "", tag: "", reasons, stockOf, unsold }).map((b) => b.id)).toEqual(["3"]);
    expect(filterCatalogBooks(rows, { view: "all", query: "ceramic", tag: "", reasons, stockOf, unsold }).map((b) => b.id)).toEqual(["1"]);
    expect(filterCatalogBooks(rows, { view: "all", query: "", tag: "ceramic", reasons, stockOf, unsold }).map((b) => b.id)).toEqual(["1"]);
  });
});
