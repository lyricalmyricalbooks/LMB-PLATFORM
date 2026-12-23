import { describe, expect, it } from "vitest";
import { clock, onDay, shortWhen, weekDays, whenChoices, whenWords } from "./newsletterTimes";

const plain = (s: string) => s.replace(/\u00a0/g, " ");
// Wednesday 23 December 2026, 11:42 pm in Toronto: already Thursday in UTC.
const NIGHT = Date.parse("2026-12-24T04:42:00Z");

describe("when a newsletter can go", () => {
  it("offers mornings on the shop's clock", () => {
    const [now, tomorrow, weekend] = whenChoices(NIGHT);
    expect(now.at).toBe("2026-12-24T04:42:00.000Z");
    expect(tomorrow.at).toBe("2026-12-24T14:00:00.000Z");
    expect(weekend).toMatchObject({ label: "Saturday morning", at: "2026-12-26T15:00:00.000Z" });
  });
  it("offers Monday when Saturday is tomorrow or today", () => {
    for (const day of ["2026-12-25", "2026-12-26"]) expect(whenChoices(Date.parse(`${day}T17:00:00Z`))[2]).toMatchObject({ label: "Monday morning", at: "2026-12-28T14:00:00.000Z" });
  });
  it("keeps 9:00 across the clock change", () => {
    expect(whenChoices(Date.parse("2027-03-13T17:00:00Z"))[1].at).toBe("2027-03-14T13:00:00.000Z");
  });
  it("says the day the way a person would", () => {
    expect(plain(whenWords("2026-12-24T14:00:00Z", NIGHT))).toBe("tomorrow at 9:00 AM");
    expect(plain(whenWords("2026-12-26T15:00:00Z", NIGHT))).toBe("on Saturday, December 26 at 10:00 AM");
    expect(plain(shortWhen("2026-12-26T15:00:00Z"))).toBe("Sat, Dec 26, 10:00 AM");
    expect(plain(shortWhen("2026-12-26T15:00:00Z", true))).toBe("Dec 26, 10:00 AM");
    expect(plain(clock("2026-12-26T05:00:00Z"))).toBe("12:00 AM");
  });
  it("lists the next seven days and keeps a chosen time", () => {
    expect(weekDays(NIGHT).map((d) => `${d.name} ${d.number}`)).toEqual(["Wed 23", "Thu 24", "Fri 25", "Sat 26", "Sun 27", "Mon 28", "Tue 29"]);
    expect(onDay("2026-12-27", "2026-12-24T16:30")).toBe("2026-12-27T16:30");
    expect(onDay("2026-12-27", "")).toBe("2026-12-27T09:00");
  });
});
