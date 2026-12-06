import { describe, it, expect } from "vitest";
import { buildAnswerFirstSummary, needsFreshnessRefresh } from "./geoAnswerBlocks";

describe("geoAnswerBlocks (Pillar 6)", () => {
  it("builds extractable TL;DR, specs, and freshness flags for AI engines", () => {
    const summary = buildAnswerFirstSummary(
      {
        title: "Winter Notes",
        subtitle: "Ada Lovelace",
        format: "Sewn Paperback",
        isbn13: "9781234567897",
        pages: 144,
        price: 26,
        categories: ["Poetry", "Small Press"],
      },
      { currency: "CAD", returnDays: 30, shipsInDays: 2 },
    );

    expect(summary.tldr).toContain("Winter Notes by Ada Lovelace");
    expect(summary.tldr).toContain("26.00 CAD");
    expect(summary.specs.some((s) => s.label === "ISBN" && s.value === "9781234567897")).toBe(true);
    expect(summary.bestFor).toContain("Readers interested in Poetry");

    const now = Date.parse("2026-12-06T00:00:00Z");
    expect(needsFreshnessRefresh("2026-08-01T00:00:00Z", now, 90)).toBe(true);
    expect(needsFreshnessRefresh("2026-11-20T00:00:00Z", now, 90)).toBe(false);
  });
});
