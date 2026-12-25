// Every action a desk answers in its handlePublic must be in that desk's PUBLIC_*_ACTIONS list, because index.js only
// hands a shopper's request to the desk when the list names it. The Classes timetable (`classTimetable`) was answered by
// bookings.js but missing from the list, so every shop's /classes page said "We couldn't load this" (8 December 2026).
import { describe, expect, test } from "vitest";
import { readFileSync } from "fs";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const DESKS = [
  ["bookings.js", "PUBLIC_BOOKING_ACTIONS"],
  ["events.js", "PUBLIC_EVENT_ACTIONS"],
  ["rentals.js", "PUBLIC_RENTAL_ACTIONS"],
  ["giving.js", "PUBLIC_GIVING_ACTIONS"],
  ["memberships.js", "PUBLIC_MEMBERSHIP_ACTIONS"],
  ["linkPageStats.js", "PUBLIC_LINK_PAGE_ACTIONS"],
];

/** The actions a file's handlePublic answers: every `action === "x"` between its start and the next top-level function. */
function answered(source) {
  const start = source.indexOf("async function handlePublic");
  const body = source.slice(start, source.indexOf("\n  }\n", start));
  return [...new Set([...body.matchAll(/action === "([a-zA-Z]+)"/g)].map((m) => m[1]))];
}

describe("every public action a desk answers reaches it", () => {
  for (const [file, name] of DESKS) {
    test(`${file}: ${name} lists every action handlePublic answers`, () => {
      const list = require(`./${file}`)[name];
      const actions = answered(readFileSync(new URL(`./${file}`, import.meta.url), "utf8"));
      expect(actions.length).toBeGreaterThan(0);
      expect(actions.filter((a) => !list.includes(a))).toEqual([]);
    });
  }
  test("the Classes timetable is one of them", () => {
    expect(require("./bookings.js").PUBLIC_BOOKING_ACTIONS).toContain("classTimetable");
  });
});
