import { expect, test } from "vitest";
import { cleanLoyalty } from "../../../shared/loyalty";
import { boughtWords, earnLine, headline, matches, nextBonus, toGo, weekDates } from "./pointsView";

const rules = (extra = {}) => ({ ...cleanLoyalty({ on: true, rewardPoints: 100, rewardMinor: 1000, perDollar: 1, perVisit: 0, onOrders: true }), ...extra });
const who = (points: number) => ({ email: "ada@example.com", name: "Ada Moreau", points, buys: 2 });

test("the headline says what they spend and get, and what earns", () => {
  expect(headline(rules())).toMatch(/^Spend \S*100, get \S*10 off$/);
  expect(headline(rules({ perDollar: 3 }))).toMatch(/^Spend \S*34,/);
  expect(headline(rules({ perDollar: 0, perVisit: 30 }))).toMatch(/^4 visits, then/);
  expect(headline(rules({ perDollar: 0 }))).toBe("Nothing earns points yet");
  expect(earnLine(rules({ onOrders: false }))).toContain("of a booking");
});

test("how far someone is, in money while spending is the way there", () => {
  expect(toGo(rules(), who(84))).toMatchObject({ share: 84, left: expect.stringMatching(/16 to go$/) });
  expect(toGo(rules(), who(140))).toEqual({ share: 100, left: "Reward next" });
  expect(toGo(rules({ perDollar: 0, perVisit: 10 }), who(90)).left).toBe("10 points to go");
});

test("the bonus week on now or next, and never one that has passed", () => {
  const s = rules({ bonusWeeks: [{ from: "2027-01-06", to: "2027-01-12", times: 2 }, { from: "2027-03-29", to: "2027-04-04", times: 3 }] });
  expect(nextBonus(s, "2026-12-24")).toMatchObject({ dates: "Jan 6 to 12", on: false, times: 2 });
  expect(nextBonus(s, "2027-01-08")).toMatchObject({ on: true });
  expect(nextBonus(s, "2027-01-13")).toMatchObject({ dates: "Mar 29 to Apr 4", times: 3 });
  expect(nextBonus(s, "2027-05-01")).toBeNull();
  expect(weekDates({ from: "2027-01-06", to: "2027-01-06" })).toBe("Jan 6");
});

test("finding someone by name or email", () => {
  expect(matches(who(1), " moreau ")).toBe(true);
  expect(matches(who(1), "zed")).toBe(false);
  expect(boughtWords(2)).toBe("Bought twice");
});
