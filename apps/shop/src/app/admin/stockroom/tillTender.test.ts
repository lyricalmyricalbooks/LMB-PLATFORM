import { describe, expect, it } from "vitest";
import { computeTipCents, QUICK_TIP_PERCENTS, validateSplitTender } from "./tillTender";

describe("tillTender", () => {
  it("computes quick percentage and custom tip cents", () => {
    expect(QUICK_TIP_PERCENTS).toEqual([0, 10, 15, 20]);
    expect(computeTipCents(2500, { percent: 15 })).toBe(375);
    expect(computeTipCents(2500, { customCents: 500 })).toBe(500);
  });

  it("validates split tender and computes cash change due while blocking non-cash overpayment", () => {
    const split = validateSplitTender(3500, [
      { method: "Card", amountCents: 1500 },
      { method: "Cash", amountCents: 3000 },
    ]);
    expect(split.valid).toBe(true);
    expect(split.covered).toBe(true);
    expect(split.changeDueCents).toBe(1000);
    expect(split.breakdown).toEqual({ Card: 1500, Cash: 3000 });

    const invalid = validateSplitTender(2000, [
      { method: "Card", amountCents: 2500 },
    ]);
    expect(invalid.valid).toBe(false);
  });

});
