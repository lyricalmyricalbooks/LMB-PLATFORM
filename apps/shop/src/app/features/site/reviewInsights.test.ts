import { describe, it, expect } from "vitest";
import { ratingHistogram, filterAndSortReviews, sortQuestions } from "./reviewInsights";
import type { Review } from "../../lib/reviews";

const sample: Array<Review & { helpfulCount?: number }> = [
  { id: "r1", bookId: "b1", authorName: "A", rating: 5, body: "Great", status: "approved", createdAt: "2026-10-01T00:00:00Z", verified: true, featured: false, helpfulCount: 2 },
  { id: "r2", bookId: "b1", authorName: "B", rating: 3, body: "Okay", status: "approved", createdAt: "2026-10-03T00:00:00Z", verified: false, featured: true, helpfulCount: 10 },
  { id: "r3", bookId: "b1", authorName: "C", rating: 5, body: "Love it", status: "approved", createdAt: "2026-10-05T00:00:00Z", verified: true, featured: false, helpfulCount: 5 },
];

describe("reviewInsights", () => {
  it("computes 5-star histogram percentages and average", () => {
    const hist = ratingHistogram(sample);
    expect(hist.total).toBe(3);
    expect(hist.average).toBe(4.3);
    expect(hist.buckets[0]).toEqual({ star: 5, count: 2, percent: 67 });
    expect(hist.buckets[2]).toEqual({ star: 3, count: 1, percent: 33 });
  });

  it("filters by star / verifiedOnly and sorts by helpful, highest, featured", () => {
    expect(filterAndSortReviews(sample, { verifiedOnly: true }).map((r) => r.id)).toEqual(["r3", "r1"]);
    expect(filterAndSortReviews(sample, { star: 3 }).map((r) => r.id)).toEqual(["r2"]);
    expect(filterAndSortReviews(sample, { sort: "featured" }).map((r) => r.id)).toEqual(["r2", "r3", "r1"]);
    expect(filterAndSortReviews(sample, { sort: "helpful" }).map((r) => r.id)).toEqual(["r2", "r3", "r1"]);
    expect(filterAndSortReviews(sample, { sort: "lowest" }).map((r) => r.id)).toEqual(["r2", "r3", "r1"]);
  });

  it("sorts answered product questions ahead of unanswered ones", () => {
    const sorted = sortQuestions([
      { id: "q1", answer: "", createdAt: "2026-10-05T00:00:00Z" },
      { id: "q2", answer: "Yes, sewn binding.", createdAt: "2026-10-01T00:00:00Z" },
      { id: "q3", answer: "Acid-free 120gsm.", createdAt: "2026-10-04T00:00:00Z" },
    ]);
    expect(sorted.map((q) => q.id)).toEqual(["q3", "q2", "q1"]);
  });
});
