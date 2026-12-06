import { describe, it, expect } from "vitest";
import { assignExperimentVariant, evaluateExperimentSignificance } from "./experiments";

describe("experiments", () => {
  it("deterministically buckets visitors into control or variant", () => {
    const v1 = assignExperimentVariant("hero-cta-test", "visitor-abc");
    const v2 = assignExperimentVariant("hero-cta-test", "visitor-abc");
    expect(v1).toBe(v2);
    expect(["control", "variant"]).toContain(v1);
  });

  it("detects statistically significant winner and guards small samples", () => {
    const small = evaluateExperimentSignificance({
      controlViews: 10,
      controlConversions: 1,
      variantViews: 10,
      variantConversions: 8,
    });
    expect(small.verdict).toBe("inconclusive");

    const sig = evaluateExperimentSignificance({
      controlViews: 1000,
      controlConversions: 30,
      variantViews: 1000,
      variantConversions: 65,
    });
    expect(sig.verdict).toBe("winner_variant");
    expect(sig.pValue).toBeLessThan(0.05);
    expect(sig.liftPct).toBeGreaterThan(100);
  });
});
