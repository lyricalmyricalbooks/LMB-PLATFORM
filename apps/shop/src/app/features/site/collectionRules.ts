// Self-filling collections (products round two, step 10, 3 December 2026): a collection that fills itself from rules
// such as "on sale", "added in the last 30 days", "under $40", "in stock", "in a category" or "has a tag", instead of
// products picked by hand. The shop page and the admin's preview use these same rules, so what the owner sees in
// Products › Collections is what shoppers get. Pure.
import { bookInCategory, collectionAsCategory, inCollectionOrder, normalizeCategories, type ShopCollection } from "./categoryMembership.mjs";
import { displayPrice, editionPrices, showsSale } from "./displayPrice";
import { quickAddChoice } from "./buyable";

export type RuleField = "onSale" | "newWithin" | "priceUnder" | "priceOver" | "inStock" | "category" | "tag";
export type CollectionRule = { field: RuleField; value?: string };
export type RuleSort = "newest" | "price_asc" | "price_desc" | "title_az";
export type CollectionRules = { match: "all" | "any"; conditions: CollectionRule[]; sort: RuleSort };

/** The rules in the order the owner's picker lists them, with what each needs typed or picked. */
export const RULE_FIELDS: { field: RuleField; label: string; needs?: "days" | "money" | "category" | "tag" }[] = [
  { field: "onSale", label: "Is on sale" },
  { field: "newWithin", label: "Was added in the last", needs: "days" },
  { field: "priceUnder", label: "Costs less than", needs: "money" },
  { field: "priceOver", label: "Costs more than", needs: "money" },
  { field: "inStock", label: "Is in stock" },
  { field: "category", label: "Is in the category", needs: "category" },
  { field: "tag", label: "Has the tag", needs: "tag" },
];
export const RULE_SORTS: { sort: RuleSort; label: string }[] = [
  { sort: "newest", label: "Newest first" },
  { sort: "price_asc", label: "Price, low to high" },
  { sort: "price_desc", label: "Price, high to low" },
  { sort: "title_az", label: "Name, A to Z" },
];
const FIELDS = new Set(RULE_FIELDS.map((f) => f.field));
const SORTS = new Set(RULE_SORTS.map((s) => s.sort));
const needsOf = (field: RuleField) => RULE_FIELDS.find((f) => f.field === field)?.needs;

/** A rule's value is usable: a whole number of days, an amount of money, or some words. */
export function ruleProblem(rule: CollectionRule): string {
  const needs = needsOf(rule.field);
  const v = String(rule.value ?? "").trim();
  if (!needs) return "";
  if (needs === "days") return /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 3650 ? "" : "Enter a number of days.";
  if (needs === "money") return v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 ? "" : "Enter an amount.";
  return v ? "" : needs === "category" ? "Pick a category." : "Enter a tag.";
}

/** Saved rules, cleaned: unknown or unusable conditions are dropped; null when none are left. */
export function cleanRules(raw: unknown): CollectionRules | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as any;
  const conditions = (Array.isArray(r.conditions) ? r.conditions : [])
    .filter((c: any) => c && FIELDS.has(c.field))
    .map((c: any) => (needsOf(c.field) ? { field: c.field, value: String(c.value ?? "").trim().slice(0, 80) } : { field: c.field }))
    .filter((c: CollectionRule) => !ruleProblem(c))
    .slice(0, 10);
  if (!conditions.length) return null;
  return { match: r.match === "any" ? "any" : "all", conditions, sort: SORTS.has(r.sort) ? r.sort : "newest" };
}

const DAY = 86_400_000;
const inStock = (book: any) => (book?.trackInventory && book?.allowBackorder ? true : quickAddChoice(book).inStock);

export function matchesRule(book: any, rule: CollectionRule, categories: unknown[] = [], now: Date = new Date()): boolean {
  const v = String(rule.value ?? "").trim();
  switch (rule.field) {
    case "onSale": {
      // A product sold in sizes is on sale when any size is (its card shows no single sale price).
      const now_ = editionPrices(book, false, now), was = editionPrices(book, true, now);
      return showsSale(book, now) || now_.some((p, i) => p < was[i]);
    }
    case "newWithin": {
      const at = Date.parse(String(book?.createdAt || book?.publishedAt || ""));
      return Number.isFinite(at) && at >= now.getTime() - Number(v) * DAY;
    }
    case "priceUnder": return displayPrice(book, false, now) < Number(v);
    case "priceOver": return displayPrice(book, false, now) > Number(v);
    case "inStock": return inStock(book);
    case "category": {
      const all = normalizeCategories(categories as any[]);
      const cat = all.find((c) => (c.name || "").toLowerCase() === v.toLowerCase());
      return cat ? bookInCategory(book, cat, all) : (book?.categories || []).some((c: string) => String(c).toLowerCase() === v.toLowerCase());
    }
    case "tag": return (Array.isArray(book?.tags) ? book.tags : []).some((t: unknown) => String(t).trim().toLowerCase() === v.toLowerCase());
    default: return false;
  }
}

export function matchesRules(book: any, rules: CollectionRules, categories: unknown[] = [], now: Date = new Date()): boolean {
  const hit = (c: CollectionRule) => matchesRule(book, c, categories, now);
  return rules.match === "any" ? rules.conditions.some(hit) : rules.conditions.every(hit);
}

/** The matching books in the collection's own order. */
export function sortByRules<T>(books: T[], sort: RuleSort, now: Date = new Date()): T[] {
  const time = (b: any) => Date.parse(String(b?.createdAt || "")) || 0;
  const price = (b: any) => displayPrice(b, false, now);
  const by: Record<RuleSort, (a: any, b: any) => number> = {
    newest: (a, b) => time(b) - time(a),
    price_asc: (a, b) => price(a) - price(b),
    price_desc: (a, b) => price(b) - price(a),
    title_az: (a, b) => String(a?.title || "").localeCompare(String(b?.title || "")),
  };
  return [...books].sort(by[sort]);
}

/** One rule in plain words, for the list ("On sale", "Under CA$40.00", "Tagged summer"). */
export function describeRule(rule: CollectionRule, money: (n: number) => string): string {
  const v = String(rule.value ?? "").trim();
  switch (rule.field) {
    case "onSale": return "On sale";
    case "newWithin": return `Added in the last ${v} day${v === "1" ? "" : "s"}`;
    case "priceUnder": return `Under ${money(Number(v))}`;
    case "priceOver": return `Over ${money(Number(v))}`;
    case "inStock": return "In stock";
    case "category": return `In ${v}`;
    case "tag": return `Tagged ${v}`;
  }
}

/** "On sale and under CA$40.00" / "On sale or new in the last 30 days". */
export function describeRules(rules: CollectionRules, money: (n: number) => string): string {
  return rules.conditions.map((c) => describeRule(c, money)).join(rules.match === "any" ? " or " : " and ");
}

/** A collection drawn as a category on the shop page; a self-filling one answers membership through its rules. */
export function collectionCategoryFor(col: ShopCollection, categories: unknown[] = []) {
  const asCategory = collectionAsCategory(col);
  const rules = cleanRules(col.rules);
  if (rules) asCategory.collection.has = (book: any) => matchesRules(book, rules, categories);
  else if (col.rules) asCategory.collection.has = () => false;
  return asCategory;
}

/** The books of a collection already filtered to it, in its order: the owner's for hand-picked, the rule's sort otherwise. */
export function orderCollection<T extends { id?: string }>(books: T[], collection: { productIds?: string[]; rules?: unknown }): T[] {
  const rules = cleanRules(collection.rules);
  return rules ? sortByRules(books, rules.sort) : inCollectionOrder(books, collection);
}
