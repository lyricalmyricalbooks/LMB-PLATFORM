import { expect, it } from "vitest";
import { tryoutAnswer } from "./tryoutAnswer";

const start = "2026-12-01T12:00:00Z", after = (days: number) => Date.parse(start) + days * 86_400_000;
const counts = (seen: number, boughtA: number, boughtB: number) => ({ seenA: seen, seenB: seen, boughtA, boughtB });

it("says it is too early before a week, before twenty buyers, and with nobody yet", () => {
  expect(tryoutAnswer(counts(900, 10, 90), start, after(6)).state).toBe("early");
  expect(tryoutAnswer(counts(900, 1, 15), start, after(30)).state).toBe("early");
  expect(tryoutAnswer(counts(0, 0, 0), start, after(0))).toMatchObject({ state: "early", weeks: null, rateA: 0, rateB: 0 });
});
it("names the look that sold more once the difference is clear", () => {
  expect(tryoutAnswer(counts(3000, 60, 110), start, after(20)).state).toBe("new");
  expect(tryoutAnswer(counts(3000, 110, 60), start, after(20))).toMatchObject({ state: "old", rateA: 3.7, rateB: 2 });
  expect(tryoutAnswer(counts(3000, 60, 72), start, after(20)).state).toBe("early");
});
it("says there is no real difference when enough shoppers have seen both", () => {
  expect(tryoutAnswer(counts(20_000, 400, 410), start, after(60))).toMatchObject({ state: "same", more: 0, weeks: 0 });
});
it("says how long it could take at today's pace", () => {
  const answer = tryoutAnswer(counts(700, 14, 14), start, after(7));
  expect(answer.more).toBeGreaterThan(5000);
  expect(answer.weeks).toBe(Math.ceil(answer.more / 700));
});
it("seldom finds a winner between two equal looks, however often it is read", () => {
  let seed = 7;
  const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const drawn = (mean: number) => Math.max(0, Math.round(mean + Math.sqrt(mean) * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())));
  let wrong = 0;
  for (let test = 0; test < 400; test++) {
    const c = counts(0, 0, 0);
    for (let day = 1; day <= 120; day++) {
      c.seenA += 200; c.seenB += 200; c.boughtA += drawn(6); c.boughtB += drawn(6);
      const { state } = tryoutAnswer(c, start, after(day));
      if (state === "new" || state === "old") { wrong++; break; }
      if (state === "same") break;
    }
  }
  expect(wrong / 400).toBeLessThan(0.05);
});
