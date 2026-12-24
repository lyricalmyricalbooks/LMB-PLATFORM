// What a "Try it first" test can honestly say (designer stage 12). An owner looks at it every day, and a normal one-off
// test read every day finds a winner that isn't there about one time in four. So this uses a sequential test (mixture SPRT:
// Johari, Pekelis and Walsh, "Always valid inference"), whose answer holds however often it is read. Pure.
export type TryoutCounts = { seenA: number; seenB: number; boughtA: number; boughtB: number };
export type TryoutAnswer = {
  state: "early" | "new" | "old" | "same";
  /** Buyers out of a hundred shoppers. */
  rateA: number; rateB: number;
  /** Shoppers a half still needs before a clear difference would show, or 0. */
  more: number;
  /** Weeks that takes at today's pace; null while there is no pace to go by. */
  weeks: number | null;
};
const DAY = 86_400_000, SURE = 20 /* 1 in 20 */, MIN_DAYS = 7, MIN_BUYERS = 20;
/** The difference looked for: four in ten more buyers, or fewer. A smaller one would take a small shop years to prove. */
const WORTH = 0.4;
/** Shoppers a half, over p(1-p)/d², by which such a difference has shown about seven times in ten. */
const NEEDED = 30;

export function tryoutAnswer(counts: TryoutCounts, startedAt: string, now = Date.now()): TryoutAnswer {
  const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
  const seenA = n(counts.seenA), seenB = n(counts.seenB), boughtA = Math.min(seenA, n(counts.boughtA)), boughtB = Math.min(seenB, n(counts.boughtB));
  const a = seenA ? boughtA / seenA : 0, b = seenB ? boughtB / seenB : 0, buyers = boughtA + boughtB;
  const days = Math.max(0, (now - Date.parse(startedAt)) / DAY) || 0, seen = Math.min(seenA, seenB);
  // Before anyone has bought, count on two buyers in a hundred, a usual figure for a small shop.
  const p = Math.min(0.5, buyers >= 5 ? buyers / (seenA + seenB) : 0.02), worth = p * WORTH;
  const needed = Math.ceil(NEEDED * p * (1 - p) / worth ** 2), more = Math.max(0, needed - seen);
  const pace = days >= 1 ? seen / days : 0;
  const out = { rateA: Math.round(a * 1000) / 10, rateB: Math.round(b * 1000) / 10, more, weeks: more && pace > 0 ? Math.max(1, Math.ceil(more / pace / 7)) : more ? null : 0 };
  // A whole week at least, so a busy Saturday can't decide it.
  if (days < MIN_DAYS || buyers < MIN_BUYERS || !seenA || !seenB) return { ...out, state: "early" };
  const spread = p * (1 - p) * (1 / seenA + 1 / seenB), prior = worth ** 2;
  const odds = Math.sqrt(spread / (spread + prior)) * Math.exp((b - a) ** 2 * prior / (2 * spread * (spread + prior)));
  if (odds >= SURE) return { ...out, state: b > a ? "new" : "old" };
  return { ...out, state: more ? "early" : "same" };
}
