// A tax rate for some kinds of product only (plan 12.2, 2 November 2026). A rate in Settings › Taxes may list `kinds`
// (clothing, shoes, jewelry…): it then applies only to those products, and a rate with no list applies to every other
// product. Within one place a kind's own rate wins over the place's general one; a rate for the province or state still
// wins over a country-wide rate, as before. The rule for a shop that doesn't use it: when no rate lists a kind, every
// order is taxed exactly as it was, one rate on the whole taxable amount (tested). Shared by checkout and the server.

//
// Tax groups (product types plan, round 2, 18 November 2026): a product's type may put it in a tax group (children's
// clothing, groceries, books, digital items; `traits.taxGroup` in productTypes.ts). A rate may list the group as
// `group:<id>` in `kinds`, and then it wins over the kind's own rate and the general one in the same place. A shop with
// no group rate is taxed exactly as before.

import { bogoPercent } from "./discountMath";
import { typeOfProduct, type TaxGroup } from "./productTypes";
import { discountCovers } from "./discountCovers";
import { setSavingByLine } from "./pickSet";

export type KindRate = { country?: string; region?: string; rate?: string | number; kinds?: string[] };
/** One order line for tax: its product's kind, its tax group key (`group:<id>`, or none) and its value (any unit, only the shares matter). */
export type TaxLine = { kind: string; group?: string; value: number };

/** The tax groups a rate can be limited to, with the words the Taxes page shows. */
export const TAX_GROUPS: Record<TaxGroup, string> = {
  "kids-clothing": "Children's clothing and shoes",
  grocery: "Groceries",
  books: "Books",
  digital: "Digital items",
};

/** The key a rate lists to cover a tax group: `group:kids-clothing`. */
export const taxGroupKey = (group: TaxGroup): string => `group:${group}`;

// Tax follows the kind (products round two, step 4, 3 December 2026): a product kind from the standard list may suggest a
// tax group too. Longest match wins; a kind not listed suggests none.
export const KIND_TAX_GROUPS: Record<string, TaxGroup> = {
  "me-1": "books", "me-1-2": "digital",
  "me-3-1": "digital", "me-6-2": "digital", "me-7-2": "digital", "so-2": "digital", "so-3-1": "digital",
  "fb-2": "grocery", "fb-1-2": "grocery", "fb-1-3": "grocery", "fb-1-6": "grocery", "fb-1-9": "grocery", "fb-1-10": "grocery",
  "fb-1-14": "grocery",
  "aa-1-25": "kids-clothing", "aa-2-33": "kids-clothing", "aa-8-11": "kids-clothing",
};
/** Clothing and shoes whose Age group detail is one of these count as children's clothing. */
const KIDS_AGES = new Set(["newborn", "preemie", "babies", "toddlers", "kids", "big-kid", "little-kid", "small-child", "tweens",
  "youth", "junior", "grade-school", "preschool", "child-6-15-years"]);

const kindIdOf = (product: any): string => {
  const id = product?.standardKind?.id;
  return typeof id === "string" && /^[a-z]{2}(-\d+)*$/.test(id) ? id : "";
};

/** The tax group a product's kind suggests, or null. */
export function kindTaxGroup(product: unknown): TaxGroup | null {
  const id = kindIdOf(product);
  if (!id) return null;
  for (let at: string | null = id; at; at = at.includes("-") ? at.slice(0, at.lastIndexOf("-")) : null) {
    if (KIND_TAX_GROUPS[at]) return KIND_TAX_GROUPS[at];
  }
  if (id.startsWith("aa-1") || id.startsWith("aa-8")) {
    const ages = (product as any)?.kindFacets?.["age-group"]?.values;
    if (Array.isArray(ages) && ages.some((v: unknown) => Array.isArray(v) && KIDS_AGES.has(String(v[0])))) return "kids-clothing";
  }
  return null;
}

export type TaxGroupSource = "own" | "type" | "kind";
/** A product's tax group and where it comes from: the owner's own pick (`taxGroup`, "none" for the standard rate), else
 *  its type's, else its kind's. The kind only fills a gap, so no product leaves a group its type gave it. */
export function taxGroupOf(product: unknown): { group: TaxGroup | null; from: TaxGroupSource | null } {
  const own = (product as any)?.taxGroup;
  if (own === "none") return { group: null, from: "own" };
  if (typeof own === "string" && own in TAX_GROUPS) return { group: own as TaxGroup, from: "own" };
  const typed = typeOfProduct(product)?.traits?.taxGroup;
  if (typed) return { group: typed, from: "type" };
  const kind = kindTaxGroup(product);
  return kind ? { group: kind, from: "kind" } : { group: null, from: null };
}

/** The product's tax group key (`group:grocery`), or "" when it has none. */
export function productTaxGroup(product: unknown): string {
  const { group } = taxGroupOf(product);
  return group ? taxGroupKey(group) : "";
}
/** One tax part: its rate, the tax and the taxed money it was worked out on (`base`, same unit). */
export type TaxPart<R> = { rate: R | null; amount: number; base?: number };

const listed = (rate: KindRate): string[] => (Array.isArray(rate?.kinds) ? rate.kinds.filter((k) => typeof k === "string" && k) : []);

/**
 * Books › edit › Charge sales tax (`chargeTax`). Off (`false`) leaves that product out of the tax, on the page and on the
 * server; on, or never set, taxes it as before.
 */
export function chargesTax(product: { chargeTax?: unknown } | null | undefined): boolean {
  return product?.chargeTax !== false;
}

/** The value of `lines` (from `discountedLineValues`, by index in `all`, in the order's money) whose product is not taxed. */
export function untaxedValue<L>(lines: L[], all: L[], afterDiscount: number[], taxed: (line: L) => boolean): number {
  return lines.reduce((sum, line) => sum + (taxed(line) ? 0 : Math.max(0, afterDiscount[all.indexOf(line)] || 0)), 0);
}

/** True when any rate is limited to some kinds. */
export function ratesUseKinds(rates: KindRate[]): boolean {
  return (rates || []).some((rate) => listed(rate).length > 0);
}

/**
 * The rates that may tax a product of `kind` (in tax group `group`), its own first: a rate listing the group, then a
 * rate listing the kind, then the rates with no list.
 */
export function ratesForKind<R extends KindRate>(rates: R[], kind: string, group = ""): R[] {
  const grouped = group ? (rates || []).filter((rate) => listed(rate).includes(group)) : [];
  const own = (rates || []).filter((rate) => listed(rate).includes(kind));
  const general = (rates || []).filter((rate) => listed(rate).length === 0);
  return [...grouped, ...own, ...general];
}

/**
 * The tax parts for `amount` (the taxable money after any discount) spread over `lines` by value. `match` picks the
 * rate for a place from a list of rates. With no kinds in use, or no value to spread, it is one part on the whole
 * amount, which is what a shop without kinds has always been charged.
 */
export function taxPartsByKind<R extends KindRate>(lines: TaxLine[], amount: number, rates: R[], match: (rates: R[]) => R | null): TaxPart<R>[] {
  const total = lines.reduce((sum, line) => sum + Math.max(0, line.value), 0);
  if (!ratesUseKinds(rates) || !total || !(amount > 0)) {
    const rate = match(rates);
    return [{ rate, amount: amount * (Number(rate?.rate || 0) / 100), base: Math.max(0, amount) }];
  }
  const byKind = new Map<string, { kind: string; group: string; value: number }>();
  for (const line of lines) {
    const key = `${line.kind}|${line.group || ""}`;
    const seen = byKind.get(key) || { kind: line.kind, group: line.group || "", value: 0 };
    seen.value += Math.max(0, line.value);
    byKind.set(key, seen);
  }
  return [...byKind.values()].map(({ kind, group, value }) => {
    const rate = match(ratesForKind(rates, kind, group));
    const base = amount * (value / total);
    return { rate, amount: base * (Number(rate?.rate || 0) / 100), base };
  });
}

/** One taxed order line as the discount rules read it. */
export type DiscountedLine = { id: string; price: number; quantity: number; promoGift?: boolean; variantId?: string | null; addOns?: { price?: number }[] };
const centsOf = (value: unknown) => Math.round(Number(value || 0) * 100);

/**
 * Each line's value after the order's discount, used as `taxPartsByKind`'s shares so each kind is taxed on what it
 * really costs. The discount comes off the lines it covers, by the rules `discountedPhysicalSubtotal`
 * (localFulfillment.ts) uses: a product or category discount only its products' lines (by value), buy-X-get-Y the
 * cheapest covered units, a set the items in it, a free gift the gift line, any other discount every line by value. `bookOf` gives a
 * product's catalog record (its categories and tags; shared/discountCovers.ts).
 */
export function discountedLineValues(lines: DiscountedLine[], discountAmount: number, discount: any, bookOf: (id: string) => any): number[] {
  const values = lines.map((line) => Math.max(0, centsOf(line.price) * (Number(line.quantity) || 0)));
  const allCents = values.reduce((sum, value) => sum + value, 0);
  const discountCents = Math.max(0, Math.min(centsOf(discountAmount), allCents));
  const off = values.map(() => 0);
  if (discountCents && discount?.type === "gift") {
    const gift = lines.findIndex((line) => line.promoGift === true);
    if (gift >= 0) off[gift] = Math.min(values[gift], discountCents);
  } else if (discountCents && discount?.type === "set") {
    setSavingByLine(discount, lines, bookOf).forEach((cents, index) => { off[index] = cents; });
  } else if (discountCents) {
    const covers = (line: DiscountedLine) => discountCovers(discount, line.id, bookOf(line.id));
    const eligible = lines.map((_line, index) => index).filter((index) => covers(lines[index]));
    if (discount?.type === "bogo") {
      const getQty = Number(discount.getQuantity) || 1;
      const setSize = (Number(discount.buyQuantity) || 1) + getQty;
      const units = eligible.flatMap((index) => Array.from({ length: Number(lines[index].quantity) || 0 }, () => ({ index, price: centsOf(lines[index].price) })));
      units.sort((a, b) => b.price - a.price);
      const count = Math.floor(units.length / setSize) * getQty;
      for (const unit of count ? units.slice(-count) : []) off[unit.index] += Math.round(unit.price * bogoPercent(discount.getDiscountValue) / 100);
    } else {
      const coveredCents = eligible.reduce((sum, index) => sum + values[index], 0);
      if (coveredCents) for (const index of eligible) off[index] = discountCents * values[index] / coveredCents;
    }
  }
  // A buy-X-get-Y with a limit gives back less than its free copies are worth: the lines share what was really taken off.
  const worth = off.reduce((sum, cents) => sum + cents, 0);
  const share = worth > discountCents ? discountCents / worth : 1;
  return values.map((value, index) => Math.max(0, value - off[index] * share) / 100);
}

/**
 * What the order's discount took off each line, in whole cents that add up to it (saved on the order's lines at
 * checkout, so taking one off later gives back what was really paid for it).
 */
export function discountByLine(lines: DiscountedLine[], discountAmount: number, discount: any, bookOf: (id: string) => any): number[] {
  const after = discountedLineValues(lines, discountAmount, discount, bookOf);
  const exact = lines.map((line, index) => Math.max(0, centsOf(line.price) * (Number(line.quantity) || 0) - after[index] * 100));
  const off = exact.map((cents) => Math.round(cents));
  const drift = Math.round(exact.reduce((sum, cents) => sum + cents, 0)) - off.reduce((sum, cents) => sum + cents, 0);
  if (drift && off.length) off[exact.indexOf(Math.max(...exact))] += drift;
  return off;
}
