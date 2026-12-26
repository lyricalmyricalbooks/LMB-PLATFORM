/**
 * A typed number with its commas settled: "12,50" is twelve and a half (as people write it in French Canada and Europe),
 * "1,250" and "1,250.50" are thousands. Only the commas change; the caller still checks that it is a number.
 */
export function settleCommas(typed: string): string {
  const s = typed.trim();
  if (/^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s)) return s.replace(/\./g, "").replace(",", ".");
  if (/^-?\d*,\d{1,2}$/.test(s) || /^-?0,\d+$/.test(s)) return s.replace(",", ".");
  return s.replace(/,/g, "");
}
