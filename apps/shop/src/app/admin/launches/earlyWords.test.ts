import { describe, expect, it } from "vitest";
import { beforeWords, choiceProblem, keepChoices, leadWords, mostWords, reachWords, whoWords, type EarlyChoice } from "./earlyWords";

const choice: EarlyChoice = { on: true, who: "best", groupId: "", first: 50, minutes: 1440, keep: 20, max: 2 };
describe("early access in words", () => {
  it("says how early", () => {
    expect([60, 1440, 2160, 2880, 90].map(leadWords)).toEqual(["1 hour", "1 day", "36 hours", "2 days", "90 minutes"]);
    expect([beforeWords(1440), beforeWords(120)]).toEqual(["the day before", "2 hours before"]);
  });
  it("offers easy amounts to keep back", () => {
    expect(keepChoices(60)).toEqual([10, 20, 30]);
    expect(keepChoices(2)).toEqual([1]);
    expect(keepChoices(1)).toEqual([]);
    expect([0, 1, 5].map(mostWords)).toEqual(["any number", "1", "up to 5"]);
  });
  it("says who gets in and how they hear", () => {
    expect(whoWords("best", 38)).toBe("38 best customers");
    expect(whoWords("first", 50)).toBe("The first 50 to join");
    expect(reachWords({ mailed: 38, others: 7, names: [] }, true)).toBe("get an email with their own link. 7 more can't be emailed, so they get in by signing in on your website.");
    expect(reachWords({ mailed: 0, others: 0, names: [] }, true)).toMatch(/^Nobody fits yet/);
    expect(reachWords({ mailed: 3, others: 0, names: [] }, false)).toMatch(/switched off/);
  });
  it("stops a choice that can't work", () => {
    expect(choiceProblem(choice, 60)).toBe("");
    expect(choiceProblem({ ...choice, minutes: 0 }, 60)).not.toBe("");
    expect(choiceProblem({ ...choice, keep: 60 }, 60)).not.toBe("");
    expect(choiceProblem({ ...choice, on: false, minutes: 0 }, 60)).toBe("");
  });
});
