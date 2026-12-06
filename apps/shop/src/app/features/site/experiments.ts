export type ExperimentVariant = "control" | "variant";

/** Deterministic FNV-1a bucketing across (experimentId, visitorId) with configurable split weights. */
export function assignExperimentVariant(
  experimentId: string,
  visitorId: string,
  weights: [number, number] = [50, 50],
): ExperimentVariant {
  const key = `${String(experimentId || "")}:${String(visitorId || "")}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const w0 = Math.max(0, Number(weights[0]) || 0);
  const w1 = Math.max(0, Number(weights[1]) || 0);
  const total = w0 + w1;
  if (total <= 0) return "control";
  const bucket = hash % total;
  return bucket < w0 ? "control" : "variant";
}

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-ax * ax);
  return sign * y;
}

/** Evaluates two-proportion A/B experiment significance (two-tailed z-test, alpha = 0.05, min 30 views per arm). */
export function evaluateExperimentSignificance(input: {
  controlViews: number;
  controlConversions: number;
  variantViews: number;
  variantConversions: number;
}): {
  controlRate: number;
  variantRate: number;
  liftPct: number;
  zScore: number;
  pValue: number;
  verdict: "winner_variant" | "winner_control" | "inconclusive";
} {
  const n1 = Math.max(0, Math.floor(input.controlViews));
  const c1 = Math.max(0, Math.min(n1, Math.floor(input.controlConversions)));
  const n2 = Math.max(0, Math.floor(input.variantViews));
  const c2 = Math.max(0, Math.min(n2, Math.floor(input.variantConversions)));

  const p1 = n1 > 0 ? c1 / n1 : 0;
  const p2 = n2 > 0 ? c2 / n2 : 0;
  const liftPct = p1 > 0 ? Math.round(((p2 - p1) / p1) * 1000) / 10 : 0;

  if (n1 < 30 || n2 < 30) {
    return { controlRate: p1, variantRate: p2, liftPct, zScore: 0, pValue: 1, verdict: "inconclusive" };
  }

  const pooled = (c1 + c2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  if (se <= 0) {
    return { controlRate: p1, variantRate: p2, liftPct, zScore: 0, pValue: 1, verdict: "inconclusive" };
  }

  const zScore = (p2 - p1) / se;
  const pValue = Math.max(0, Math.min(1, 1 - erf(Math.abs(zScore) / Math.SQRT2)));
  let verdict: "winner_variant" | "winner_control" | "inconclusive" = "inconclusive";
  if (pValue < 0.05) {
    verdict = p2 > p1 ? "winner_variant" : "winner_control";
  }

  return {
    controlRate: Math.round(p1 * 10000) / 10000,
    variantRate: Math.round(p2 * 10000) / 10000,
    liftPct,
    zScore: Math.round(zScore * 100) / 100,
    pValue: Math.round(pValue * 10000) / 10000,
    verdict,
  };
}
