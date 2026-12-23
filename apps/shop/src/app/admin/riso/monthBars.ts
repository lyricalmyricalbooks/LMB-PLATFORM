// The last six months as bars for a money tile. Pure.
import type { Bar } from "./board";

/** Six months of money (minor units), newest last. Empty until two of them hold something: one bar says nothing. */
export function monthBars(rows: Array<{ at: string; minor: number }>, money: (minor: number) => string, now = new Date()): Bar[] {
  const bars = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1))).map((m, i) => {
    const key = m.toISOString().slice(0, 7);
    const value = rows.reduce((sum, r) => (r.at.slice(0, 7) === key ? sum + r.minor : sum), 0);
    const name = (month: "short" | "long") => m.toLocaleDateString("en-CA", { month, timeZone: "UTC" }).replace(".", "");
    return { key, value, axis: name("short"), tip: `${name("long")}: ${money(value)}`, strong: i === 5 };
  });
  return bars.filter((b) => b.value > 0).length > 1 ? bars : [];
}
