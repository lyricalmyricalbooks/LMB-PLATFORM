import { expect, test } from "vitest";
import { journalInstant, journalMatches, journalState } from "./journalDesk";
import { cleanPost } from "../../../shared/journalPosts";

test("uses shop time and preserves an existing instant across a repeated wall hour", () => {
  expect(journalInstant("2026-01-10T09:00")).toBe("2026-01-10T14:00:00.000Z");
  expect(journalInstant("2026-07-10T09:00")).toBe("2026-07-10T13:00:00.000Z");
  expect(journalInstant("2026-03-08T02:15")).toBeNull();
  const original = "2026-11-01T06:30:34.321Z";
  expect(journalInstant("2026-11-01T01:30", original)).toBe(original);
  expect(journalInstant("")).toBeNull();
});

test("matches translated titles and tags and changes status at publication", () => {
  const post = { id: "p", ...cleanPost({ title: "Summer", translations: { fr: { title: "Été" } }, status: "scheduled", publishedAt: "2030-01-02T10:00Z", tags: ["Livres"] }) };
  const instant = Date.parse(post.publishedAt);
  expect(journalMatches(post, "livres ete", "scheduled", instant - 1)).toBe(true);
  expect(journalMatches(post, "été", "live", instant)).toBe(true);
  expect(journalState({ ...post, status: "draft" }, instant)).toBe("draft");
  expect(journalMatches(post, "winter", "all", instant)).toBe(false);
});
