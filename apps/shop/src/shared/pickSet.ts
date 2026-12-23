// "Any three for $60" (improvements plan item 41): a shelf of products sold as a set at one price. Stored as an automatic
// discount of type "set": `buyQuantity` is how many to pick, `value` the price of the set, `selectedProducts` the shelf.
// One copy for the shop and the server; the server's figure is the one charged. Pure.
//
// The dearest items go into sets first, so a shopper always gets the best saving the offer can give, however the bag is
// ordered. A set that would cost more than its items one by one is left out, so the offer can never raise a price.

import { discountCovers } from "./discountCovers";
import { soldAmount } from "./soldByAmount";

export const SET_SIZES = [2, 3, 4, 5] as const;

/** How many items make one set (2 to 5; anything else reads as 3, the size a new offer starts with). */
export function setSize(discount: any): number {
  const n = Number(discount?.buyQuantity);
  return Number.isInteger(n) && n >= SET_SIZES[0] && n <= SET_SIZES[SET_SIZES.length - 1] ? n : 3;
}

/** Products a set can't hold: gift cards, products sold by the metre or gram, and ones where the buyer names the price. */
export const canBeInSet = (book: any): boolean =>
  !!book && book.productType !== "giftCard" && book.payWhatYouWant !== true && !soldAmount(book);

/**
 * The regular edition: the one with the product's lowest price (every size at that price counts). A dearer edition, say a
 * signed hardcover, stays at its own price, so a set can never give it away.
 */
export function inSetEdition(book: any, variantId: unknown): boolean {
  const variants: any[] = Array.isArray(book?.variants) ? book.variants : [];
  if (!variants.length) return true;
  const priceOf = (v: any) => (v?.price === undefined || v?.price === null || v?.price === "" ? NaN : Number(v.price));
  const lowest = Math.min(...variants.map(priceOf).filter((n) => Number.isFinite(n) && n > 0));
  const own = priceOf(variants.find((v) => v?.id === variantId));
  return Number.isFinite(own) && own <= lowest;
}

type SetLine = { id: string; price: number; quantity: number; variantId?: string | null; giftCard?: boolean; promoGift?: boolean; addOns?: { price?: number }[] };

/** The single copies in the bag that this offer can put in a set. Paid extras (gift wrap, signing) are left out and charged on top. */
export function setUnits(discount: any, lines: SetLine[], bookOf: (id: string) => any): (SetUnit & { index: number })[] {
  return lines.flatMap((line, index) => {
    const book = bookOf(line.id);
    if (line.giftCard === true || line.promoGift === true || !discountCovers(discount, line.id, book) || !canBeInSet(book) || !inSetEdition(book, line.variantId)) return [];
    const extras = (Array.isArray(line.addOns) ? line.addOns : []).reduce((sum, a) => sum + (Number(a?.price) || 0), 0);
    const cents = centsOf(line.price - extras);
    return Array.from({ length: Math.max(0, Math.floor(Number(line.quantity) || 0)) }, () => ({ index, cents }));
  });
}

/** What the offer takes off each line, in cents, in the order of `lines`. */
export function setSavingByLine(discount: any, lines: SetLine[], bookOf: (id: string) => any): number[] {
  const pick = pickSets(discount, setUnits(discount, lines, bookOf));
  const off = lines.map(() => 0);
  setShares(pick).forEach((share, i) => { off[pick.used[i].index] += share; });
  return off;
}

const centsOf = (value: unknown) => Math.round((Number(value) || 0) * 100);

export type SetUnit = { cents: number };
export type SetPick<U> = {
  /** The items that went into a set, dearest first. */
  used: U[];
  /** How many whole sets those make. */
  sets: number;
  savingCents: number;
  /** Items still needed for the first set (0 once there is one). */
  missing: number;
};

/** Which of `units` (single items on the shelf, one entry per copy) go into sets, and what that saves. */
export function pickSets<U extends SetUnit>(discount: any, units: U[]): SetPick<U> {
  const size = setSize(discount);
  const priceCents = centsOf(discount?.value);
  const sorted = [...units].filter((u) => u.cents > 0).sort((a, b) => b.cents - a.cents);
  const missing = Math.max(0, size - sorted.length);
  if (priceCents <= 0) return { used: [], sets: 0, savingCents: 0, missing };
  let sets = 0;
  let savingCents = 0;
  while ((sets + 1) * size <= sorted.length) {
    const saving = sorted.slice(sets * size, (sets + 1) * size).reduce((sum, u) => sum + u.cents, 0) - priceCents;
    if (saving <= 0) break;
    savingCents += saving;
    sets += 1;
  }
  return { used: sorted.slice(0, sets * size), sets, savingCents, missing };
}

/** Each used unit's share of the saving, by its price, whole cents that add up exactly. Same order as `used`. */
export function setShares(pick: SetPick<SetUnit>): number[] {
  const total = pick.used.reduce((sum, u) => sum + u.cents, 0);
  let before = 0;
  let given = 0;
  return pick.used.map((u) => {
    before += u.cents;
    const upTo = Math.round((pick.savingCents * before) / total);
    const share = upTo - given;
    given = upTo;
    return share;
  });
}

/** What the cheapest and dearest full sets of different items cost one by one, for the owner's figures. Null while the shelf holds fewer. */
export function setRange(prices: number[], size: number): { least: number; most: number } | null {
  const cents = prices.map(centsOf).filter((p) => p > 0).sort((a, b) => a - b);
  if (cents.length < size) return null;
  const add = (list: number[]) => list.reduce((sum, p) => sum + p, 0) / 100;
  return { least: add(cents.slice(0, size)), most: add(cents.slice(-size)) };
}
