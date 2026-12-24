// What each rule's tile and window say. Pure: the matching is the server's own (shared/ownerRules.ts), so "would have
// happened" is what will happen.
import { countsForRules, ranOut, ruleMatches, type OwnerRules, type RuleId } from "../../../shared/ownerRules";
import { preorderClockStart, waitingPreorderLines } from "../../../shared/preorder";
import { shopDayKey } from "../../lib/shopDay";
import { ACTION_QUEUES } from "../ordersStore";
import { physicalItems, queueOf } from "../fulfillment";
import { SHOP_COUNTRY } from "../moneySign";
import type { RuleRuns } from "./rulesApi";

const DAY = 86_400_000;
const ORDINALS = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
/** "third", then "12th", "21st". */
export function nth(n: number): string {
  if (ORDINALS[n]) return ORDINALS[n];
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
  return `${n}${end}`;
}
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const often = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const when = (o: any) => Date.parse(o.paidAt || o.createdAt || "") || 0;

export type Caught = { orders: any[]; books: any[] };
/** What a rule caught this month (orders, newest first), or what it is about right now (products, orders waiting). */
export function caughtBy(id: RuleId, rules: OwnerRules, orders: any[], books: any[], now = Date.now(), home = SHOP_COUNTRY): Caught {
  if (id === "soldOut") return { orders: [], books: books.filter((b) => b.hiddenSoldOut || ((b.status || "published") === "published" && ranOut(b, new Date(now)))) };
  if (id === "late") {
    const waiting = orders.filter((o) => {
      if (!countsForRules(o) || o.paymentStatus !== "paid" || (o.fulfillmentSelection?.method || "shipping") !== "shipping") return false;
      if (!physicalItems(o).length || !ACTION_QUEUES.includes(queueOf(o)) || waitingPreorderLines(o, o.operations || {}, new Date(now)).length) return false;
      return Math.min(now - when(o), now - preorderClockStart(o, o.operations || {})) >= rules.late.days * DAY;
    });
    return { orders: waiting.sort((a, b) => when(a) - when(b)), books: [] };
  }
  const month = shopDayKey(now).slice(0, 7), seen = new Map<string, number>(), hits: any[] = [];
  for (const o of orders.filter(countsForRules).sort((a, b) => when(a) - when(b))) {
    const email = String(o.customer?.email || "").trim().toLowerCase(), earlier = seen.get(email) || 0;
    if (email) seen.set(email, earlier + 1);
    if (when(o) && shopDayKey(when(o)).slice(0, 7) === month && ruleMatches(id, o, rules, { earlier, home })) hits.push(o);
  }
  return { orders: hits.reverse(), books: [] };
}

/** The line at the foot of a tile. */
export function tileNote(id: RuleId, rules: OwnerRules, runs: RuleRuns, caught: Caught | null, now = Date.now()): string {
  if (id === "soldOut" && caught) {
    const hidden = caught.books.filter((b) => b.hiddenSoldOut).length;
    return rules.soldOut.on || hidden ? (hidden ? `${hidden} hidden now` : "Nothing hidden now") : caught.books.length ? `${count(caught.books.length, "is", "are")} sold out now` : "Nothing is sold out now";
  }
  if (id === "late" && caught) return caught.orders.length ? `${count(caught.orders.length, "order is", "orders are")} waiting now` : "Nothing is waiting now";
  if (rules[id].on) {
    const n = runs.month === shopDayKey(now).slice(0, 7) ? runs.counts[id] || 0 : 0;
    return n ? `${n === 1 ? "Once" : n === 2 ? "Twice" : `${n} times`} this month` : "Not yet this month";
  }
  if (!caught) return "";
  return caught.orders.length ? `Would have happened ${often(caught.orders.length)} this month` : "Not needed so far this month";
}

/** The heading over the list in a rule's window. */
export function caughtTitle(id: RuleId, caught: Caught): string {
  const n = caught.orders.length;
  if (id === "soldOut") return caught.books.length ? `${count(caught.books.length, "product is", "products are")} sold out now` : "Nothing is sold out now";
  if (id === "late") return n ? `${count(n, "order is", "orders are")} waiting that long now` : "Nothing is waiting that long now";
  if (!n) return id === "first" || id === "regular" ? "Nobody yet this month" : "No orders like this yet this month";
  return id === "first" || id === "regular" ? `This month it's ${count(n, "person", "people")}` : `This month it's ${count(n, "order", "orders")}`;
}
