import { describe, it, expect } from "vitest";
import { autoRedirectOnSlugChange, flattenRedirectChains } from "./redirects";
import {
  canonicalizeStorefrontUrl,
  buildFacetedRobotsDisallow,
  rankTop404Paths,
  findOrphanPages,
} from "./crawlBudget";

describe("crawlBudget & redirect hygiene (Pillar 5)", () => {
  it("auto-creates chain-free 301 redirects on slug edits and flattens existing chains", () => {
    const moved = autoRedirectOnSlugChange({
      oldSlug: "winter-notes",
      newSlug: "winter-notes-2nd-ed",
      prefix: "books",
      existingRedirects: [{ from: "/books/early-draft", to: "/books/winter-notes" }],
    });
    expect(moved).toEqual([
      { from: "/books/early-draft", to: "/books/winter-notes-2nd-ed" },
      { from: "/books/winter-notes", to: "/books/winter-notes-2nd-ed" },
    ]);

    const flat = flattenRedirectChains([
      { from: "/a", to: "/b" },
      { from: "/b", to: "/c" },
      { from: "/loop1", to: "/loop2" },
      { from: "/loop2", to: "/loop1" },
    ]);
    expect(flat.collapsedCount).toBe(1);
    expect(flat.loopsRemoved).toBe(2);
    expect(flat.flattened.find((r) => r.from === "/a")?.to).toBe("/c");
  });

  it("canonicalizes URLs, blocks faceted filters in robots, ranks 404s, and detects orphans", () => {
    expect(canonicalizeStorefrontUrl("https://press.example/books/winter/?utm_source=ig&sort=price&ok=1")).toBe(
      "https://press.example/books/winter?ok=1",
    );
    expect(buildFacetedRobotsDisallow("/shop")).toContain("Disallow: /shop/*?*sort=");

    const top404 = rankTop404Paths([
      { path: "/wp-login.php", count: 500 },
      { path: "/books/missing-title/", count: 14 },
      { path: "/books/missing-title", count: 6 },
    ]);
    expect(top404).toEqual([{ path: "/books/missing-title", hits: 20 }]);

    const orphans = findOrphanPages({
      books: [{ slug: "a", status: "published" }, { slug: "orphan-book", status: "published" }],
      linkedPaths: ["/books/a"],
    });
    expect(orphans).toEqual(["/books/orphan-book"]);
  });
});
