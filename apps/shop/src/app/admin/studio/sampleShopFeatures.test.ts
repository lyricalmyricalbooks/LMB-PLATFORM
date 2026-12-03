// Products round two, step 17: every starter's sample shop shows collections, a detail filter, a launch countdown and a
// limit per order, from sample data only.
import { describe, expect, it } from "vitest";
import { THEME_LIBRARY } from "./themeLibrary";
import { starterSampleBooks, starterSampleCollections } from "./presetContent";

const NOW = Date.UTC(2026, 11, 3, 12);
const starters = (THEME_LIBRARY as any[]).filter((t) => (t.content?.sampleProducts || []).length > 0);

describe("sample shop features", () => {
  it.each(starters.map((t) => [t.id, t]))("%s has one launch, one limit and two collections", (_id, theme) => {
    const books = starterSampleBooks(theme, NOW);
    const launch = books.filter((b) => b.launchAt);
    const limit = books.filter((b) => b.maxPerOrder);
    expect(launch).toHaveLength(1);
    expect(limit).toHaveLength(1);
    expect(launch[0].comingSoon).toBe(true);
    expect(Date.parse(launch[0].launchAt)).toBeGreaterThan(NOW + 8 * 86_400_000);
    // Never the first product (most screens open it) and never a sold-out one.
    for (const b of [...launch, ...limit]) { expect(books.indexOf(b)).toBeGreaterThan(0); expect(b.trackInventory).not.toBe(true); }
    const cols = starterSampleCollections(books);
    expect(cols.map((c) => c.slug)).toEqual(["new-in", "gift-ideas"]);
    const ids = new Set(books.map((b) => b.id));
    for (const c of cols) { expect(c.productIds.length).toBeGreaterThan(0); expect(c.productIds.every((id: string) => ids.has(id))).toBe(true); }
    // Gift ideas holds only things that can be bought now.
    const gifts = books.filter((b) => cols[1].productIds.includes(b.id));
    expect(gifts.some((b) => b.comingSoon || (b.trackInventory && b.stockLevel <= 0))).toBe(false);
  });

  it.each(starters.map((t) => [t.id, t]))("%s offers a detail row with two or more values", (_id, theme) => {
    const books = starterSampleBooks(theme, NOW);
    const values = new Map<string, Set<string>>();
    for (const b of books) for (const [handle, f] of Object.entries<any>(b.kindFacets || {})) {
      values.set(handle, new Set([...(values.get(handle) || []), ...f.values.map((v: string[]) => v[1])]));
    }
    expect([...values.values()].some((v) => v.size >= 2)).toBe(true);
  });

  it("a shop with too few products gets no collections", () => {
    expect(starterSampleCollections([{ id: "a" }, { id: "b" }])).toEqual([]);
  });
});
