import { expect, it } from "vitest";
import { isSectionPage, liveSectionPages, plainSectionQuery } from "./sectionPages";

const NOW = Date.parse("2026-12-22T12:00:00Z");

it("lists only the pages the server switched on, and events until the last one is over", () => {
  expect(liveSectionPages(null, NOW)).toEqual([]);
  expect(liveSectionPages({ bookingsLive: true, classesLive: "true", givingLive: false }, NOW)).toEqual(["book"]);
  expect(liveSectionPages({ eventsLive: true, eventsLiveUntil: "2026-12-23T00:00:00Z" }, NOW)).toEqual(["events"]);
  expect(liveSectionPages({ eventsLive: true, eventsLiveUntil: "2026-12-21T00:00:00Z" }, NOW)).toEqual([]);
});
it("knows its own addresses and nothing borrowed", () => {
  expect(["book", "events", "journal", "links"].every(isSectionPage)).toBe(true);
  expect(["cart", "constructor", ""].some(isSectionPage)).toBe(false);
});
it("treats only what an ad adds as the plain page", () => {
  for (const q of ["", "utm_source=ig&fbclid=1", "ref=x", "from=instagram"]) expect(plainSectionQuery(q), q).toBe(true);
  for (const q of ["booking=1", "utm_source=ig&event=abc", "embed=1"]) expect(plainSectionQuery(q), q).toBe(false);
});
