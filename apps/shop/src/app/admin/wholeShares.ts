/** Whole percentages of each part that always add up to 100 (largest remainder), so a key never reads 71, 18 and 12. */
export function wholeShares(parts: number[], total = parts.reduce((n, p) => n + p, 0)): number[] {
  if (!(total > 0)) return parts.map(() => 0);
  const exact = parts.map((p) => (p / total) * 100);
  const shares = exact.map(Math.floor);
  const spare = Math.round(exact.reduce((n, e) => n + e, 0)) - shares.reduce((n, s) => n + s, 0);
  exact.map((e, i) => i).sort((a, b) => (exact[b] - shares[b]) - (exact[a] - shares[a])).slice(0, spare).forEach((i) => { shares[i] += 1; });
  return shares;
}
