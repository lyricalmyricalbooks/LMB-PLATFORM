// Repeat deliveries (24 December 2026): what a product offers, what a repeat costs and which day the next one goes.
// One copy for the pages and the server (functions/repeatDeliveries.js holds the records and takes the payments).
//
// How often is a short code: a number and "w" (weeks) or "m" (months), such as "2w" or "1m". Days are shop calendar days
// (YYYY-MM-DD), never moments, so a delivery stays on its day whatever the clocks do.

import { stillComingSoon } from "./launchDay";
import { preorderActive } from "./preorder";
import { isGiftCardProduct } from "./promotions";

export type RepeatEvery = string;
export type RepeatOffer = { enabled: boolean; every: RepeatEvery[]; percentOff: number };

/** The choices the product page shows as tiles; "Something else" adds any other. */
export const COMMON_REPEATS: readonly RepeatEvery[] = ["2w", "1m", "2m", "3m"];
export const MAX_REPEAT_CHOICES = 6;
export const MAX_REPEAT_PERCENT = 50;
export const MAX_REPEAT_QUANTITY = 20;

const parts = (every: unknown): { n: number; unit: "w" | "m" } | null => {
  const m = /^([1-9]\d?)([wm])$/.exec(typeof every === "string" ? every : "");
  if (!m) return null;
  const n = Number(m[1]);
  return n <= (m[2] === "w" ? 26 : 12) ? { n, unit: m[2] as "w" | "m" } : null;
};
export const isRepeatEvery = (every: unknown): every is RepeatEvery => parts(every) !== null;
/** A rough length in days, to put choices in order. */
const roughDays = (every: RepeatEvery) => { const p = parts(every); return p ? p.n * (p.unit === "w" ? 7 : 30.4) : 0; };

/** What a product offers, cleaned. Off when no valid choice is left. */
export function cleanRepeatOffer(raw: unknown): RepeatOffer {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const every = [...new Set((Array.isArray(src.every) ? src.every : []).filter(isRepeatEvery))]
    .sort((a, b) => roughDays(a) - roughDays(b)).slice(0, MAX_REPEAT_CHOICES);
  const percent = Number(src.percentOff);
  return {
    enabled: src.enabled === true && every.length > 0,
    every,
    percentOff: Number.isFinite(percent) ? Math.max(0, Math.min(MAX_REPEAT_PERCENT, Math.round(percent))) : 0,
  };
}

/**
 * The offer a shopper can take on this product, or null. Only things that are sent, at the shop's own price and out now:
 * never a gift card, a download, a price the shopper chooses, or something that isn't out yet.
 */
export function repeatOfferOf(product: any, digital = false): RepeatOffer | null {
  const offer = cleanRepeatOffer(product?.repeat);
  if (!offer.enabled || digital) return null;
  if (isGiftCardProduct(product) || product.payWhatYouWant === true || preorderActive(product) || stillComingSoon(product)) return null;
  return offer;
}

/** The offer for the size being bought: a download is judged on the size's own flag, or the product's when it has none. */
export const repeatOfferFor = (product: any, variant?: any): RepeatOffer | null => {
  const from = variant || product;
  return repeatOfferOf(product, from?.digital === true || from?.isDigital === true);
};

/** The price of one on a repeat: the saving off, in whole cents. */
export function repeatUnitPrice(price: number, percentOff: number): number {
  if (!Number.isFinite(price) || price < 0) return NaN;
  const cents = Math.round(price * 100);
  const off = Number.isFinite(percentOff) ? Math.max(0, Math.min(MAX_REPEAT_PERCENT, percentOff)) : 0;
  return Math.round((cents * (100 - off)) / 100) / 100;
}

/** "Every 2 weeks", "Every month"; in French "Toutes les 2 semaines", "Chaque mois". */
export function repeatWords(every: RepeatEvery, french = false): string {
  const p = parts(every);
  if (!p) return "";
  if (french) {
    if (p.n === 1) return p.unit === "w" ? "Chaque semaine" : "Chaque mois";
    return p.unit === "w" ? `Toutes les ${p.n} semaines` : `Tous les ${p.n} mois`;
  }
  const word = p.unit === "w" ? "week" : "month";
  return p.n === 1 ? `Every ${word}` : `Every ${p.n} ${word}s`;
}
/** The short form on a tile: "2 weeks", "Month". */
export function repeatShort(every: RepeatEvery, french = false): string {
  const p = parts(every);
  if (!p) return "";
  if (french) return p.unit === "w" ? (p.n === 1 ? "Semaine" : `${p.n} semaines`) : p.n === 1 ? "Mois" : `${p.n} mois`;
  const word = p.unit === "w" ? "week" : "month";
  return p.n === 1 ? word[0].toUpperCase() + word.slice(1) : `${p.n} ${word}s`;
}

const pad = (n: number) => String(n).padStart(2, "0");
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (day: unknown): day is string => typeof day === "string" && DAY.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;
export function plusDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}
/**
 * The delivery day after `day`. Months keep the day of the month it started on (`anchor`, 1 to 31): one that started on
 * the 31st goes on the 30th in June and back on the 31st in July.
 */
export function nextRepeatDay(day: string, every: RepeatEvery, anchor = Number(day.slice(8, 10))): string {
  const p = parts(every);
  if (!p) return day;
  if (p.unit === "w") return plusDays(day, p.n * 7);
  const index = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + p.n;
  const year = Math.floor(index / 12), month = index % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${pad(month + 1)}-${pad(Math.min(Math.max(1, anchor), last))}`;
}
/** The first delivery day on or after `from`, keeping the rhythm from `day` (after a pause or a long problem). */
export function catchUpDay(day: string, every: RepeatEvery, anchor: number, from: string): string {
  let next = day;
  for (let i = 0; i < 600 && next < from; i += 1) next = nextRepeatDay(next, every, anchor);
  return next < from ? from : next;
}
/** What a repeat brings in each month, in minor units (a two-week one counts a little over twice). */
export function monthlyMinor(amountMinor: number, every: RepeatEvery): number {
  const p = parts(every);
  if (!p || !Number.isFinite(amountMinor)) return 0;
  return Math.round(p.unit === "m" ? amountMinor / p.n : (amountMinor * 52) / 12 / p.n);
}
