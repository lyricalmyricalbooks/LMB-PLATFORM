import { expect, it } from "vitest";
import { buyerRows, hourBars, soldLine, takingsWords } from "./resultWords";
import type { LaunchResults } from "./launchesApi";

const RESULTS: LaunchResults = {
  over: true, money: 3192, pieces: 84, orders: 64, left: 36, early: { who: "best", first: 0, of: 38, people: 14, money: 722 },
  list: { of: 186, people: 41, money: 2090 }, others: { people: 9, money: 380 }, hours: [22, 9, 0, 1], waiting: 145,
};
it("says what sold, and what is left only when the shop counts it", () => {
  expect(soldLine(RESULTS)).toBe("84 sold in 64 orders. 36 are left.");
  expect(soldLine({ ...RESULTS, pieces: 1, orders: 1, left: null })).toBe("1 sold in 1 order.");
  expect(soldLine({ ...RESULTS, left: 0 })).toContain("None are left.");
  expect(soldLine({ ...RESULTS, orders: 0, over: false, left: null })).toMatch(/^No orders yet/);
  expect([takingsWords(3192, "$"), takingsWords(12.5, "$")]).toEqual(["$3,192", "$12.50"]);
});
it("splits the buyers, and leaves out what this launch didn't have", () => {
  expect(buyerRows(RESULTS).map((r) => [r.name, r.of])).toEqual([["Early access", "14 of 38 best customers"], ["The list", "41 of 186 people waiting"], ["Everyone else", "found it on your website"]]);
  expect(buyerRows({ ...RESULTS, early: { who: "first", first: 50, of: 50, people: 3, money: 9 } })[0].of).toBe("3 of the first 50 to join");
  expect(buyerRows({ ...RESULTS, early: null, list: { of: 0, people: 0, money: 0 } }).map((r) => r.name)).toEqual(["Everyone"]);
});
it("names the busiest hour", () => {
  const bars = hourBars([2, 9, 0], "2026-12-04T15:00:00.000Z");
  expect(bars.map((b) => b.strong)).toEqual([false, true, false]);
  expect(bars[1].label).toMatch(/^9 orders from \d+\u00a0[ap]m$/);
  expect(hourBars([3, 1], "2026-12-04T15:00:00.000Z")[0].label).toBe("3 orders in the first hour");
  expect(hourBars([0, 0], "2026-12-04T15:00:00.000Z").some((b) => b.strong || b.label)).toBe(false);
});
