// Counts a page knows about its own work (Bookkeeping: bank lines to review, costs to check, receipts missing), shown
// as a badge on that page's tab (Tax centre + Bookkeeping mockup, 5 December 2026). A page sets its parts as it reads
// them; the tab shows their sum, and nothing at 0. Kept in memory for the visit only.
import { useSyncExternalStore } from "react";

let parts: Record<string, Record<string, number>> = {};
let sums: Record<string, number> = {};
const listeners = new Set<() => void>();

/** One part of a page's count (e.g. "stockroom/expenses" › "gaps"); a negative or missing number counts as 0. */
export function setPageCount(page: string, part: string, n: number): void {
  const value = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  if ((parts[page]?.[part] ?? 0) === value) return;
  parts = { ...parts, [page]: { ...parts[page], [part]: value } };
  sums = { ...sums, [page]: Object.values(parts[page]).reduce((a, b) => a + b, 0) };
  listeners.forEach((l) => l());
}

export function usePageCounts(): Record<string, number> {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => sums, () => sums);
}

/** For tests. */
export function resetPageCounts(): void { parts = {}; sums = {}; listeners.forEach((l) => l()); }
