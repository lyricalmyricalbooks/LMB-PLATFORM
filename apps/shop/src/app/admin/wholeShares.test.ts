import { describe, expect, it } from "vitest";
import { wholeShares } from "./wholeShares";

describe("wholeShares", () => {
  it("adds up to 100", () => {
    expect(wholeShares([12, 3, 2]).reduce((a, b) => a + b)).toBe(100);
    expect(wholeShares([44, 21, 21, 13].map((n) => n + 0.4))).toHaveLength(4);
    expect(wholeShares([1, 1, 1])).toEqual([34, 33, 33]);
  });
  it("keeps the share of a part when the rest is not listed", () => {
    expect(wholeShares([1, 1], 4)).toEqual([25, 25]);
    expect(wholeShares([0, 0])).toEqual([0, 0]);
  });
});
