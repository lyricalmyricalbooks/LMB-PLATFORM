// Home's jobs and layout, as pure rules (Home redesign "The workbench", 24 December 2026): which alerts and jobs show, which
// one leads, and how the tiles fill their rows. HomePage gathers the figures; HomeBoard draws them.
import { useState } from "react";
import type { AdminAlert } from "../adminAlerts";

/** One thing that needs the owner, from the shop's own counts, the stockroom or an alert. */
export type HomeJob = {
  key: string;
  /** What it is about, for its picture ("Orders", "Reviews", "Alert"…). */
  kind: string;
  title: string;
  detail?: string;
  /** How many: 0 or null shows nothing. Mark done hides the line until this changes. */
  count: number | null;
  /** The button's words where the job leads the page; the row itself opens it elsewhere. */
  action: string;
  onOpen: () => void;
  /** Needs the owner before the quieter jobs do. */
  urgent?: boolean;
  /** An alert: money or orders are at risk. */
  danger?: boolean;
  /** An alert hides through the alerts' own rules, so it comes back when the problem changes. */
  onHide?: () => void;
  /** How long hiding lasts, on its button (alertHides.ts). */
  hideWords?: string;
  /** The orders behind it, so a leading job can show whose they are. */
  orderIds?: string[];
  /** Emails that didn't arrive: the lead shows who missed one. */
  emails?: boolean;
};

/** Home's Mark done: a line stays hidden while its count is the one it had when marked (this browser only). */
export const DONE_KEY = "lm:home-done";
type Done = Record<string, number | string>;
export function readDone(): Done {
  try { const v = JSON.parse(localStorage.getItem(DONE_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
/** What was marked done here, and the way to mark one more. */
export function useHomeDone(): [Done, (key: string, value: number | string) => void] {
  const [done, setDone] = useState(readDone);
  const mark = (key: string, value: number | string) => setDone((was) => {
    const next = { ...was, [key]: value };
    try { localStorage.setItem(DONE_KEY, JSON.stringify(next)); } catch { /* hidden for this visit only */ }
    return next;
  });
  return [done, mark];
}

/** The jobs with something to do that weren't marked done: danger first, then urgent, then the rest in their own order. */
export function openJobs(jobs: HomeJob[], done: Done): HomeJob[] {
  const rank = (j: HomeJob) => (j.danger ? 0 : j.urgent ? 1 : 2);
  return jobs.filter((j) => (j.count ?? 0) > 0 && done[j.key] !== j.count).map((j, i) => ({ j, i }))
    .sort((a, b) => rank(a.j) - rank(b.j) || a.i - b.i).map(({ j }) => j);
}

/**
 * The shop's alerts that Home doesn't already say somewhere else: late parcels are the lead tile, low stock is Running out,
 * and a platform test shop's test mode is its pill in the top bar.
 */
export function homeAlerts(alerts: AdminAlert[], { parcels, stock, testShop }: { parcels: boolean; stock: boolean; testShop: boolean }): AdminAlert[] {
  const said = new Set([parcels && "ship-late", stock && "low-stock", testShop && "test-mode"].filter(Boolean));
  return alerts.filter((a) => !said.has(a.id));
}

/** A tile's width on a wide page, in sixths. */
export type Span = 2 | 3 | 4 | 6;
export type HomeCell = { id: string; span: Span };
/**
 * The rows under the lead and the money tile, always full (pure). `work` tiles come first, three to a row; Best sellers is
 * wide and sits beside the last small tile. `fillers` are only used to complete a row, so a busy day never shows them.
 */
export function packHome(work: string[], { best, last, fillers }: { best: boolean; /** "When you have a minute", always the last small tile. */ last: string | null; fillers: string[] }): HomeCell[] {
  const small = last ? [...work, last] : [...work];
  const rest = small.length % 3;
  // Best sellers stands beside the last one or two small tiles, so only an even row of three needs one more; without it the
  // small ones fill rows of three.
  const need = best ? [1, 0, 0][rest] : [0, 2, 1][rest];
  const add = small.length || best ? fillers.slice(0, need) : fillers.slice(0, 3);
  const all = last ? [...work, ...add, last] : [...work, ...add];
  const over = all.length % 3;
  const cells = (ids: string[], span: Span): HomeCell[] => ids.map((id) => ({ id, span }));
  if (!best) return over === 0 ? cells(all, 2) : [...cells(all.slice(0, -over), 2), ...cells(all.slice(-over), over === 1 ? 6 : 3)];
  if (over === 1) return [...cells(all.slice(0, -1), 2), { id: "best", span: 4 }, { id: all[all.length - 1], span: 2 }];
  if (over === 2) return [...cells(all.slice(0, -2), 2), { id: "best", span: 2 }, ...cells(all.slice(-2), 2)];
  return [...cells(all, 2), { id: "best", span: 6 }];
}
