// Whether a price edit is a drop worth telling people about (functions/priceDrop.js checks it again before anything goes).
import { displayPrice } from "../features/site/displayPrice";
import { saleEndDate } from "../../shared/promotions";
import { MONEY_SIGN } from "./moneySign";

export type PriceDrop = { was: number; price: number; off: number; percent: number };

const versions = (book: any): any[] => (Array.isArray(book?.variants) ? book.variants : []).filter((v: any) => v?.id && v.notMade !== true);
const stockOf = (x: any) => Number(x?.stockLevel !== undefined ? x.stockLevel : x?.stock) || 0;
const round = (n: number) => Math.round(n * 100) / 100;

/** Live, out and in stock, so an email about it would lead somewhere. */
function onSale(book: any): boolean {
  if (!book || book.status !== "published" || book.comingSoon === true) return false;
  if (book.trackInventory !== true) return true;
  const list = versions(book);
  return list.length ? list.some((v) => stockOf(v) > 0) : stockOf(book) > 0;
}

/** The drop between what is live and what is being saved. With several versions, every one of them has to have come down. */
export function priceDrop(live: any, edited: any): PriceDrop | null {
  if (!onSale(live) || !onSale(edited)) return null;
  const was = displayPrice(live), price = displayPrice(edited);
  const off = round(was - price);
  if (!(price > 0) || off <= 0) return null;
  const list = versions(edited);
  if (list.length) {
    const before = new Map(versions(live).map((v) => [v.id, v]));
    const same = (a: any, book: any) => displayPrice({ ...book, variants: [a] });
    if (list.some((v) => !before.has(v.id) || same(v, edited) >= same(before.get(v.id), live))) return null;
  }
  return { was: round(was), price: round(price), off, percent: (off / was) * 100 };
}

/** $6, or $6.50. */
export const offText = (off: number) => `${MONEY_SIGN}${Number.isInteger(off) ? off : off.toFixed(2)}`;

/** "Until Sunday, May 30", as the email says it (functions/priceDrop.js endsLine). */
export function endsText(book: any, french = false): string {
  const end = saleEndDate(book);
  if (!end) return "";
  const day = new Intl.DateTimeFormat(french ? "fr-CA" : "en-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${end}T12:00:00Z`));
  return french ? `Jusqu'au ${day}` : `Until ${day}`;
}
