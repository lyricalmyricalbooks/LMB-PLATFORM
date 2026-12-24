import { expect, it } from "vitest";
import { agoWords, clockWords, dateProblem, dayWords, suggestedLocal, untilWords } from "./launchDates";
import { peopleCsv } from "./launchesApi";

const NOW = Date.parse("2026-12-24T18:00:00Z");
it("says a launch's day and how far off it is", () => {
  expect(`${dayWords("2027-01-15T15:00:00Z", NOW)}, ${clockWords("2027-01-15T15:00:00Z")}`).toBe("Friday, January 15, 10\u00a0am");
  expect(untilWords("2027-01-15T15:00:00Z", NOW)).toBe("in 22 days");
  // The shop's calendar decides, not 24 hours: late tonight is today, early tomorrow is tomorrow.
  expect(untilWords("2026-12-25T04:59:00Z", NOW)).toBe("today");
  expect(untilWords("2026-12-25T05:01:00Z", NOW)).toBe("tomorrow");
  expect(agoWords("2026-12-23T12:00:00Z", NOW)).toBe("Yesterday");
  expect(dayWords("2028-01-15T15:00:00Z", NOW)).toContain("2028");
});
it("only takes a time still ahead", () => {
  expect(dateProblem(suggestedLocal(NOW), NOW)).toBe("");
  expect(dateProblem("2026-12-24T09:00", NOW)).toMatch(/still ahead/);
  expect(dateProblem("", NOW)).toMatch(/Pick a day/);
});
it("never lets a typed name run as a sum in a spreadsheet", () => {
  expect(peopleCsv([{ name: "=1+1", email: "a@example.com", joinedAt: "2026-12-01T00:00:00Z", best: true }])).toContain("'=1+1,a@example.com,2026-12-01,Yes");
});
