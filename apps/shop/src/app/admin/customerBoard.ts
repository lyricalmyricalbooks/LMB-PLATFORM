// The top of Customers (23 December 2026): who buys the most, how many come back, who has gone quiet. Pure; the
// customers themselves are customerInsights.ts. Money here is website orders after refunds, like the list's own figures.
import type { CustomerRow } from "./customerInsights";

export type BestCustomers = { people: CustomerRow[]; /** Their part of all sales, 0 to 1. */ share: number; words: string };
const SMALL = ["", "One person", "Two people", "Three people"];

/** A share in words a person would say: "about half", "a third", and a plain percentage when no such word fits. */
export function shareWords(share: number): string {
  const near = ([[1 / 4, "a quarter"], [1 / 3, "a third"], [1 / 2, "half"], [2 / 3, "two thirds"], [3 / 4, "three quarters"]] as const).find(([n]) => Math.abs(share - n) <= 0.02);
  return near ? `about ${near[1]}` : `${Math.round(share * 100)}%`;
}

export function bestCustomers(rows: CustomerRow[]): BestCustomers | null {
  const buyers = rows.filter((c) => c.orderCount > 0 && c.totalSpent > 0);
  if (!buyers.length) return null;
  const people = [...buyers].sort((a, b) => b.totalSpent - a.totalSpent || b.lastOrderAt - a.lastOrderAt).slice(0, 3);
  const all = buyers.reduce((n, c) => n + c.totalSpent, 0);
  const share = people.reduce((n, c) => n + c.totalSpent, 0) / all;
  // With only a handful of buyers "three people are 90% of your sales" is no news, so it names the count instead.
  const words = buyers.length <= 5 ? `${buyers.length === 1 ? "One person has" : `${buyers.length} people have`} bought from you so far` : `${SMALL[people.length]} make up ${shareWords(share)} of your sales`;
  return { people, share, words };
}

/** Buyers with nothing ordered in 180+ days, the biggest spenders first. */
export const quietCustomers = (rows: CustomerRow[]): CustomerRow[] => rows.filter((c) => c.segment === "at-risk" || c.segment === "vip-lapsed").sort((a, b) => b.totalSpent - a.totalSpent || b.lastOrderAt - a.lastOrderAt);

export const firstName = (c: Pick<CustomerRow, "name" | "email">) => c.name.trim().split(/\s+/)[0] || c.email.split("@")[0];
/** "Flo", "Flo and Gus", "Flo, Gus and 4 more". */
export function namesInLine(rows: CustomerRow[]): string {
  const n = rows.map(firstName);
  if (n.length <= 2) return n.join(" and ");
  return n.length === 3 ? `${n[0]}, ${n[1]} and ${n[2]}` : `${n[0]}, ${n[1]} and ${n.length - 2} more`;
}

/** The product their newest order shows: its first real line. */
export function lastBought(c: CustomerRow): { id?: unknown; title: string } | null {
  const newest = [...(c.orders || [])].sort((a, b) => Date.parse(b?.createdAt) - Date.parse(a?.createdAt))[0];
  const line = (newest?.items || []).find((i: any) => i && !i.promoGift);
  return line ? { id: line.id ?? line.bookId, title: String(line.title || line.name || "") } : null;
}

/** "Today", "Yesterday", then the date, with the year when it isn't this year's. */
export function dayWords(at: number, daysAgo: number, now = new Date()): string {
  if (daysAgo <= 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  const d = new Date(at);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}
