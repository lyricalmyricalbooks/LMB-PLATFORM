// The money year (Tax centre + Bookkeeping mockups, 12 November 2026): one year for both pages, picked in the header
// with ‹ 2023 2024 2025 2026 ›. Kept for this tab (sessionStorage), so moving between the two pages keeps it.
import { useSyncExternalStore } from "react";
import { ActionMenu } from "../riso/components";
import { QUARTERS, quarterWords, type Quarter } from "./moneyPeriod";

const KEY = "lm:money-year";
const listeners = new Set<() => void>();
let picked: string | null = (() => { try { return sessionStorage.getItem(KEY); } catch { return null; } })();

/**
 * The years the switcher offers, oldest first: the earliest year with a record (or last year) through next year, so a
 * shop can open next year's books in December and a bill dated after New Year shows up. A record dated further ahead
 * keeps its own year. Computed from `now`, never a fixed list, so it rolls over by itself. Pure.
 */
export function moneyYears(dates: Array<string | null | undefined>, now: Date = new Date()): string[] {
  const thisYear = now.getFullYear();
  let first = thisYear - 1;
  const later = new Set<number>();
  for (const d of dates) {
    const y = Number(String(d || "").slice(0, 4));
    if (!Number.isInteger(y) || y < 2000 || y > 2999) continue;
    if (y < first) first = y;
    if (y > thisYear + 1) later.add(y);
  }
  const years = Array.from({ length: thisYear + 1 - first + 1 }, (_, i) => first + i);
  return [...years, ...[...later].sort((a, b) => a - b)].map(String);
}

/**
 * The year both money pages show, and a way to change it. Falls back to this year when the pick isn't offered (or, if
 * this year isn't offered either, the newest year).
 */
export function useMoneyYear(years: string[], now: Date = new Date()): [string, (y: string) => void] {
  const value = useSyncExternalStore((on) => { listeners.add(on); return () => { listeners.delete(on); }; }, () => picked);
  const year = value && years.includes(value) ? value : defaultMoneyYear(years, now);
  const set = (y: string) => {
    picked = y;
    try { sessionStorage.setItem(KEY, y); } catch { /* storage blocked */ }
    listeners.forEach((l) => l());
  };
  return [year, set];
}

/** This year when it is offered, else the newest offered year. Pure. */
export function defaultMoneyYear(years: string[], now: Date = new Date()): string {
  const thisYear = String(now.getFullYear());
  return years.includes(thisYear) ? thisYear : years[years.length - 1];
}

const SHOWN = 4;

/** ‹ 2023 2024 2025 2026 ›: up to four years ending at the pick (next year waits behind ›, so the switch is no busier
 * than before it was offered); the arrows step one year (and clamp). */
export function YearSwitch({ years, year, onYear }: { years: string[]; year: string; onYear: (y: string) => void }) {
  const at = Math.max(0, years.indexOf(year));
  const end = at + 1;
  const shown = years.slice(Math.max(0, end - SHOWN), end);
  return (
    <div className="rp-yearswitch" role="group" aria-label="Year">
      <button type="button" className="rp-yearswitch-arrow" aria-label="Year before" disabled={at === 0} onClick={() => onYear(years[at - 1])}>‹</button>
      {shown.map((y) => (
        <button key={y} type="button" className="rp-yearswitch-year" aria-pressed={y === year} onClick={() => onYear(y)}>{y}</button>
      ))}
      <button type="button" className="rp-yearswitch-arrow" aria-label="Year after" disabled={at === years.length - 1} onClick={() => onYear(years[at + 1])}>›</button>
    </div>
  );
}

// Tax & Bookkeeping (plan v3, 5 December 2026): the year opens whole; the owner can narrow it to one quarter. Kept for the
// tab like the year, and cleared when the year changes, so a new year always opens whole.
const QKEY = "lm:money-quarter";
const qListeners = new Set<() => void>();
let pickedQuarter: Quarter = (() => { try { const q = sessionStorage.getItem(QKEY) || ""; return (QUARTERS as string[]).includes(q) ? q as Quarter : ""; } catch { return ""; } })();

export function useMoneyQuarter(): [Quarter, (q: Quarter) => void] {
  const value = useSyncExternalStore((on) => { qListeners.add(on); return () => { qListeners.delete(on); }; }, () => pickedQuarter);
  const set = (q: Quarter) => {
    pickedQuarter = q;
    try { sessionStorage.setItem(QKEY, q); } catch { /* storage blocked */ }
    qListeners.forEach((l) => l());
  };
  return [value, set];
}

/** "2026 · Whole year ▾": the whole year, its four quarters, then the other years (each opening whole). */
export function MoneyPeriodMenu({ years, year, quarter, onYear, onQuarter }: {
  years: string[]; year: string; quarter: Quarter; onYear: (y: string) => void; onQuarter: (q: Quarter) => void;
}) {
  return <ActionMenu label="Year and quarter" text={<><span className="rp-period-long">{`${year} · ${quarter || "Whole year"}`}</span><span className="rp-period-short">{quarter ? `${quarter} ${year}` : year}</span></>} actions={[
    { label: "Whole year", hint: year, checked: !quarter, onSelect: () => onQuarter("") },
    ...QUARTERS.map((q) => ({ label: q, hint: quarterWords(q), checked: quarter === q, onSelect: () => onQuarter(q) })),
    ...[...years].reverse().filter((y) => y !== year).map((y) => ({ label: `Go to ${y}`, onSelect: () => { onQuarter(""); onYear(y); } })),
  ]} />;
}

/** "2026 ▾": only the year, for a page whose figures are always a whole one (Tax centre). */
export function YearMenu({ years, year, onYear }: { years: string[]; year: string; onYear: (y: string) => void }) {
  return <ActionMenu label="Year" text={year} actions={[...years].reverse().map((y) => ({ label: y, checked: y === year, onSelect: () => onYear(y) }))} />;
}
