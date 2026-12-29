// Marketing › SEO, "Is it working?" (plan approved 29 December 2026): what Google brought in, page by page, from the
// shop's own paid orders; who found the shop without knowing its name; and searches where two of its pages get in each
// other's way. Pure, apart from `ordersSince`.
import { searchedPlace } from "../../shared/searchedPages";
import { isOwnOrder } from "../lib/ownerDevice";
import { cleanAcquisition } from "../lib/visitSource";
import { adminApi } from "./api";
import type { SearchConsoleAnswer, SearchRow } from "./googleAnalytics";
import { addDays, isRealPaidOrder, orderDay, refundedAmount, shopDayKey, type Order } from "./overview/overviewInsights";
import { saysWords, type DeskRow } from "./searchOrder";

type Report = NonNullable<SearchConsoleAnswer["report"]>;
type Shop = { books: any[]; pages: any[] };
export type PageSales = { /** seoKey of a page still in the shop; "" for every other one together. */ key: string; name: string; orders: number; sold: number };
export type GoogleSales = { sold: number; orders: number; pages: PageSales[] };

/** The page the person landed on, when they came from Google's own results: an ad is paid for, so it isn't counted here. */
function landedFromGoogle(order: Order): string | null {
  const a = cleanAcquisition((order as Record<string, unknown>).acquisition);
  return a && /\bgoogle\b/.test(a.source) && a.medium === "organic" ? a.landingPage || "/" : null;
}

/** What people who found the shop on Google bought in the last `days` days, by the page they landed on. Money given back is taken off. */
export function googleSales(orders: Order[], rows: DeskRow[], shop: Shop, days: number, now = Date.now()): GoogleSales {
  const today = shopDayKey(now), start = addDays(today, -(days - 1)), names = new Map(rows.map((r) => [r.key, r.item.title])), pages = new Map<string, PageSales>();
  let sold = 0, count = 0;
  for (const order of orders) {
    const landed = isRealPaidOrder(order) && !isOwnOrder(order) ? landedFromGoogle(order) : null, day = landed ? orderDay(order.createdAt) : "";
    if (!landed || day < start || day > today) continue;
    const worth = Math.max(0, (Number(order.total) || 0) - refundedAmount(order)), place = searchedPlace(`https://shop.example${landed}`, shop);
    const key = place && names.has(place.key) ? place.key : "", at = pages.get(key) || { key, name: key ? names.get(key)! : "Other pages", orders: 0, sold: 0 };
    at.orders += 1; at.sold += worth; sold += worth; count += 1;
    pages.set(key, at);
  }
  return { sold, orders: count, pages: [...pages.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || b.sold - a.sold || b.orders - a.orders) };
}

const BATCH = 500;
/** The orders of the last `days` days, newest first, without reading the years before them. */
export async function ordersSince(days: number, now = Date.now()): Promise<Order[]> {
  const start = addDays(shopDayKey(now), -(days - 1)), all: any[] = [];
  for (let last: any = null; ;) {
    const page: any[] = await adminApi.getOrders(BATCH, last);
    all.push(...page);
    last = page[page.length - 1]?._lastDoc;
    if (page.length < BATCH || !last || orderDay(page[page.length - 1].createdAt) < start) return all;
  }
}

const squash = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
/** Whether a search has the shop's own name in it, however it was spaced. */
export function asksByName(words: string, name: string): boolean {
  const short = squash(name);
  return short.length > 2 && (squash(words).includes(short) || saysWords(name, words));
}

export type NewPeople = { fresh: number; byName: number; freshWords: string[]; nameWords: string[]; /** More (or fewer) new people than in the days before; null with nothing to compare. */ more: number | null };
/** Visits from searches without the shop's name, and with it. Google names no rare search, so only the ones it names count. */
export function newPeople(report: Pick<Report, "queries" | "queriesBefore">, name: string): NewPeople | null {
  const split = (list: SearchRow[]) => {
    const by = { fresh: [] as SearchRow[], known: [] as SearchRow[] };
    for (const row of list) if (row.clicks > 0) by[asksByName(row.key, name) ? "known" : "fresh"].push(row);
    return by;
  };
  const sum = (list: SearchRow[]) => list.reduce((n, r) => n + r.clicks, 0), top = (list: SearchRow[]) => [...list].sort((a, b) => b.clicks - a.clicks).slice(0, 2).map((r) => r.key);
  const now = split(report.queries), fresh = sum(now.fresh), byName = sum(now.known);
  if (!fresh && !byName) return null;
  return { fresh, byName, freshWords: top(now.fresh), nameWords: top(now.known), more: report.queriesBefore?.length ? fresh - sum(split(report.queriesBefore).fresh) : null };
}

const MIN_SEEN = 20; // fewer than this for a page says nothing
const MAX_LEAD = 0.75; // one page shown this much of the time has won
export type Rival = { row: DeskRow; seen: number };
/** Searches where Google keeps changing its mind between pages of the shop, with those pages, the most shown first. */
export function competing(report: Report | undefined, rows: DeskRow[], shop: Shop, name: string): Map<string, Rival[]> {
  const byKey = new Map(rows.map((r) => [r.key, r])), words = new Map<string, Map<string, number>>(), out = new Map<string, Rival[]>();
  for (const p of report?.pageWords || []) {
    const key = searchedPlace(p.page, shop)?.key;
    if (!key || !byKey.has(key) || asksByName(p.words, name)) continue; // people after the shop itself are happy with any page
    const pages = words.get(p.words) || new Map<string, number>();
    pages.set(key, (pages.get(key) || 0) + p.impressions);
    words.set(p.words, pages);
  }
  for (const [asked, pages] of words) {
    const list = [...pages].filter(([, seen]) => seen >= MIN_SEEN).sort((a, b) => b[1] - a[1]), all = [...pages.values()].reduce((n, x) => n + x, 0);
    if (list.length > 1 && list[0][1] / all <= MAX_LEAD) out.set(asked, list.map(([key, seen]) => ({ row: byKey.get(key)!, seen })));
  }
  return out;
}
