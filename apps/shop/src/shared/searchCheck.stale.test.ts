import { describe, expect, it } from "vitest";
import { searchCheck } from "./searchCheck";

describe("pages not updated in 90 days", () => {
  const now = "2026-12-22T00:00:00.000Z";
  const page = (id: string, extra: object) => ({ id, slug: id, title: `Page ${id}`, status: "published", metaDescription: "A small press in Toronto publishing poetry, zines and artists' books since 2019.", ...extra });
  it("notes old pages without counting them against ready, and leaves posts and undated pages alone", () => {
    const check = searchCheck([], [page("old", { updatedAt: "2026-06-01T00:00:00Z" }), page("new", { updatedAt: "2026-12-01T00:00:00Z" }), page("post", { kind: "post", updatedAt: "2026-01-01T00:00:00Z" }), page("undated", {})], { now });
    expect(check.items.map((i) => [i.id, i.problems.map((p) => p.id)])).toEqual([["old", ["stale"]]]);
    expect(check.ready).toBe(4);
  });
});
