// The guides' own words and shape (guides.ts). That each one finds its buttons is scripts/guide-check.mjs, in a browser.
import { describe, expect, it } from "vitest";
import { ARTICLES } from "../../../../../../help/articles.js";
import { asDrawn, firstGuides, GUIDES, TOUR } from "./guides";

/** Every guide, and again as its redrawn page has it. */
const drawn = GUIDES.flatMap((g) => (g.redrawn ? [g, asDrawn(g, [g.redrawn.on])] : [g]));

describe("the guides", () => {
  it("are short: at most five stops, a title and a sentence or two each", () => {
    expect(new Set(GUIDES.map((g) => g.id)).size).toBe(GUIDES.length);
    for (const g of drawn) {
      expect(g.stops.length, g.id).toBeLessThanOrEqual(5);
      for (const s of g.stops) {
        expect(s.at?.length, `${g.id}: ${s.title}`).toBeGreaterThan(0);
        expect(s.text.split(/\s+/).length, `${g.id}: ${s.title}`).toBeLessThanOrEqual(26);
      }
    }
  });
  it("never say book as a verb: a shop that sells other things reads it as product", () => {
    for (const g of drawn) for (const words of [g.name, ...g.stops.flatMap((s) => [s.title, s.text])]) expect(words, g.id).not.toMatch(/\bbook\b/i);
  });
  it("name real help answers", () => {
    const ids = new Set(ARTICLES.map((a: { id: string }) => a.id));
    for (const g of GUIDES) for (const a of g.answers) expect(ids.has(a), `${g.id} → ${a}`).toBe(true);
  });
  it("a new shop is offered the tour and three guides for what it sells", () => {
    expect(TOUR.stops.length).toBe(5);
    for (const kind of ["products", "services", "both", null] as const) expect(firstGuides(kind)).toHaveLength(3);
    expect(firstGuides("services").some((g) => g.side === "products")).toBe(false);
    expect(firstGuides("products").some((g) => g.side === "services")).toBe(false);
  });
});
