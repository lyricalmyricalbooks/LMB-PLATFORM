// Settings › Rules: "when this happens, do that", each off until the owner switches it on (`ruleBook/main`). No AI and
// nothing sent to a customer: a rule marks, reminds, holds or emails the owner. The server acts on them
// (functions/ruleDesk.js); the page counts with the same matching, so what it says would have happened is what will.
import { countryCodeOf } from "./addressRules";
import { isPhysicalItem } from "./localFulfillment";
import { preorderActive } from "./preorder";
import { isBundle, isGiftCardProduct } from "./promotions";

export type RuleId = "big" | "first" | "regular" | "soldOut" | "late" | "abroad";
export interface OwnerRules {
  big: { on: boolean; amount: number; mark: string; email: boolean };
  first: { on: boolean; todo: string };
  regular: { on: boolean; times: number; group: string };
  soldOut: { on: boolean };
  late: { on: boolean; days: number };
  abroad: { on: boolean };
}
export const RULE_IDS: RuleId[] = ["big", "first", "regular", "soldOut", "late", "abroad"];
export const NO_RULES: OwnerRules = {
  big: { on: false, amount: 200, mark: "Big order", email: true },
  first: { on: false, todo: "add a card" },
  regular: { on: false, times: 3, group: "Regulars" },
  soldOut: { on: false }, late: { on: false, days: 3 }, abroad: { on: false },
};
export const RULE_LIMITS = { mark: 24, todo: 60, group: 40, amount: 1_000_000, times: 50, days: 14 };

const words = (value: unknown, max: number, fallback: string) => (typeof value === "string" ? value : "").replace(/\s+/g, " ").trim().slice(0, max) || fallback;
const whole = (value: unknown, least: number, most: number, fallback: number) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= least && n <= most ? n : fallback;
};

/** What was saved, made safe to act on. Anything missing or odd falls back to the ready-made rule, switched off. */
export function cleanOwnerRules(raw: any): OwnerRules {
  const on = (id: RuleId) => raw?.[id]?.on === true;
  const amount = Math.round(Number(raw?.big?.amount) * 100) / 100;
  return {
    big: { on: on("big"), amount: amount > 0 && amount <= RULE_LIMITS.amount ? amount : NO_RULES.big.amount, mark: words(raw?.big?.mark, RULE_LIMITS.mark, NO_RULES.big.mark), email: raw?.big?.email !== false },
    first: { on: on("first"), todo: words(raw?.first?.todo, RULE_LIMITS.todo, NO_RULES.first.todo) },
    regular: { on: on("regular"), times: whole(raw?.regular?.times, 2, RULE_LIMITS.times, NO_RULES.regular.times), group: words(raw?.regular?.group, RULE_LIMITS.group, NO_RULES.regular.group) },
    soldOut: { on: on("soldOut") },
    late: { on: on("late"), days: whole(raw?.late?.days, 1, RULE_LIMITS.days, NO_RULES.late.days) },
    abroad: { on: on("abroad") },
  };
}

/** A real order that was paid: no tests, and nothing brought over from an old shop. */
export const countsForRules = (order: any): boolean => !!order && order.isTest !== true && !order.sandboxPayment && order.source !== "import"
  && ["paid", "refunded", "refund_pending", "partially_refunded"].includes(order.paymentStatus);

/** The parcel leaves the shop's own country. */
export function goesAbroad(order: any, home: string): boolean {
  if ((order?.fulfillmentSelection?.method || order?.fulfillment?.method || "shipping") !== "shipping" || !(order?.items || []).some(isPhysicalItem)) return false;
  const to = countryCodeOf(order.customer?.address?.country), from = countryCodeOf(home);
  return !!to && !!from && to !== from;
}

export type OrderRuleId = "big" | "first" | "regular" | "abroad";
/** Whether one order rule matches a paid order. `earlier` is how many real orders this customer paid for before it. */
export function ruleMatches(id: OrderRuleId, order: any, rules: OwnerRules, { earlier, home }: { earlier: number; home: string }): boolean {
  if (!countsForRules(order)) return false;
  if (id === "big") return Number(order.total) > rules.big.amount;
  if (id === "abroad") return goesAbroad(order, home);
  if (!order.customer?.email) return false;
  return id === "first" ? earlier === 0 : earlier === rules.regular.times - 1;
}

const shelf = (item: any) => Math.max(0, Math.floor(Number(item?.stockLevel !== undefined ? item.stockLevel : item?.stock) || 0));
const madeOfFiles = (book: any) => book?.isDigital === true || book?.digital === true;
/** Nobody can buy any of it because it ran out. Pre-orders, files, gift cards, sets and anything not counted never are. */
export function ranOut(book: any, now: Date = new Date()): boolean {
  if (!book || book.trackInventory !== true || book.allowBackorder === true || book.comingSoon === true || madeOfFiles(book)) return false;
  if (isBundle(book) || isGiftCardProduct(book) || preorderActive(book, now)) return false;
  const editions = Array.isArray(book.variants) ? book.variants.filter((v: any) => v && v.id) : [];
  if (editions.some((v: any) => madeOfFiles(v) || /digital|e-?book|epub|pdf/i.test(`${v.format || ""} ${v.name || ""}`))) return false;
  return editions.length ? editions.every((v: any) => shelf(v) <= 0) : shelf(book) <= 0;
}

/** What a product's change asks for while the "sells out" rule is (or was) on: hide it, bring it back, or forget it was hidden. */
export function soldOutStep(before: any, after: any, on: boolean, now: Date = new Date()): "hide" | "show" | "forget" | null {
  if (!after || after.isTest === true) return null;
  const published = (after.status || "published") === "published";
  if (after.hiddenSoldOut) {
    // The owner put it back or archived it by hand: their choice stands.
    if (published || after.status === "archived") return "forget";
    return ranOut(after, now) ? null : "show";
  }
  return on && published && ranOut(after, now) && !!before && !ranOut(before, now) ? "hide" : null;
}
