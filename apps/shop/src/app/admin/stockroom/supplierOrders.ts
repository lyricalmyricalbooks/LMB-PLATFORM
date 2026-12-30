// Stock › Reorder › Order more: orders to the people who print or make what the shop sells, and ticking them off when
// the boxes arrive. Pure; the page is SupplierOrders.tsx.
//
// Orders live in the stockroom setting `supplierOrders` ({ suppliers, orders, usual }), saved through
// `updateSetting`, which merges the two lists row by row with another device's changes.
//
// Putting a delivery on the shelf touches two places: the count (the catalogue's print run, `stockDelivery`, the only
// number on hand is worked out from) and the order (`recordDelivery`). The count goes first and remembers the delivery's
// id on the item, so a save that stopped half way can be pressed again and never adds the same boxes twice. A product
// only the website counts is added with `inventoryApi.adjustStock` under the same id (its history row's name).
import { roundCents as cents } from "@stockroom/money.js";
import { deriveOnHand } from "@stockroom/inventory.js";

import { buildInventory } from "../inventoryInsights";
import type { ReorderRow } from "../reorderList";
import type { StockroomRecords } from "./stockroomData";

export const SUPPLIER_ORDERS_KEY = "supplierOrders";

type Row = Record<string, any>;
const text = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v)).trim();
const whole = (v: unknown) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, 1_000_000) : 0; };
const price = (v: unknown): number | null => { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };

export type Supplier = { id: string; name: string; email: string };
/** `key` as on the reorder list: `s:<stockroom item>` or `w:<website product row>`. `cost` is for one; null when not known. */
export type OrderLine = { key: string; title: string; qty: number; cost: number | null; came: number };
export type Delivery = { id: string; at: number; lines: Array<{ key: string; qty: number }> };
export type SupplierOrder = {
  id: string; number: number; supplierId: string; supplier: string; email: string; status: "sent" | "arrived" | "cancelled"; how: "email" | "self";
  lines: OrderLine[]; note: string; currency: string; sentAt: number; dueBy: string; deliveries: Delivery[]; closedAt: number | null;
};
/** What was last bought from whom, so the next order starts filled in. */
export type Usual = Record<string, { supplierId: string; cost: number | null }>;
export type SupplierDesk = { suppliers: Supplier[]; orders: SupplierOrder[]; usual: Usual };

const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object" && x.id != null) : []);

function cleanOrder(o: Row): SupplierOrder {
  return {
    id: String(o.id), number: whole(o.number), supplierId: text(o.supplierId), supplier: text(o.supplier), email: text(o.email),
    status: o.status === "arrived" || o.status === "cancelled" ? o.status : "sent", how: o.how === "self" ? "self" : "email",
    lines: (Array.isArray(o.lines) ? o.lines : []).filter((l: Row) => l && l.key).map((l: Row) => ({ key: String(l.key), title: text(l.title) || String(l.key), qty: whole(l.qty), cost: price(l.cost), came: whole(l.came) })),
    note: text(o.note), currency: text(o.currency), sentAt: Number(o.sentAt) || 0, dueBy: text(o.dueBy),
    deliveries: rows(o.deliveries).map((d) => ({ id: String(d.id), at: Number(d.at) || 0, lines: (Array.isArray(d.lines) ? d.lines : []).map((l: Row) => ({ key: String(l?.key), qty: whole(l?.qty) })) })),
    closedAt: Number(o.closedAt) || null,
  };
}

export function readDesk(raw: unknown): SupplierDesk {
  const r = (raw && typeof raw === "object" ? raw : {}) as Row;
  const usual: Usual = {};
  for (const [key, v] of Object.entries((r.usual && typeof r.usual === "object" ? r.usual : {}) as Row)) if (v && typeof v === "object") usual[key] = { supplierId: text(v.supplierId), cost: price(v.cost) };
  return {
    suppliers: rows(r.suppliers).map((s) => ({ id: String(s.id), name: text(s.name), email: text(s.email) })).filter((s) => s.name),
    orders: rows(r.orders).map(cleanOrder).sort((a, b) => b.number - a.number), usual,
  };
}

export const left = (l: Pick<OrderLine, "qty" | "came">) => Math.max(0, l.qty - l.came);
export const openOrders = (desk: SupplierDesk) => desk.orders.filter((o) => o.status === "sent").sort((a, b) => a.sentAt - b.sentAt);
/** How many of each product are on their way. */
export function onTheWay(desk: SupplierDesk): Map<string, number> {
  const out = new Map<string, number>();
  for (const o of openOrders(desk)) for (const l of o.lines) if (left(l)) out.set(l.key, (out.get(l.key) || 0) + left(l));
  return out;
}

// ── What can be ordered ───────────────────────────────────────────────────────────────────────────────────────────

/** `cost`: what one costs to make, when the stockroom knows it in the shop's own money. */
export type Orderable = { key: string; title: string; onHand: number; cost: number | null };
const same = (s: unknown) => text(s).toLowerCase();

/** Every product with a count, by name: the stockroom's own, then what only the website keeps. */
export function orderables(stockroom: StockroomRecords | null, shopBooks: unknown[], isHome: (currency: unknown) => boolean = () => true): Orderable[] {
  const out: Orderable[] = [];
  const kept = new Set<string>();
  for (const book of (stockroom?.books || []) as Row[]) {
    kept.add(same(book.title)); kept.add(same(book.id));
    const run = Number(book.maxPrint), spent = Number(book.productionCost);
    const state = stockroom?.states[book.id] || {};
    out.push({ key: `s:${book.id}`, title: text(book.title) || String(book.id), onHand: Number.isFinite(book.maxPrint) ? deriveOnHand(state, book as never) : Number((state as Row).stock) || 0,
      cost: run > 0 && spent > 0 && isHome(book.currency) ? cents(spent / run) : null });
  }
  for (const r of buildInventory(shopBooks as Row[], [])) {
    if (r.kind !== "stock" || r.archived || kept.has(same(r.bookId)) || kept.has(same(r.title))) continue;
    out.push({ key: `w:${r.id}`, title: r.edition ? `${r.title}, ${r.edition}` : r.title, onHand: r.stock, cost: null });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

/** The product another page asked to order more of: its own size or colour first, then the product by name. */
export const findOrderable = (all: readonly Orderable[], asked: { title: string; edition?: string }): Orderable | undefined =>
  (asked.edition ? all.find((o) => same(o.title) === same(`${asked.title}, ${asked.edition}`)) : undefined) || all.find((o) => same(o.title) === same(asked.title));

/** What is still worth ordering once the boxes on their way are counted. */
export function stillToOrder(low: ReorderRow[], coming: Map<string, number>): Array<ReorderRow & { coming: number }> {
  return low.map((r) => ({ ...r, coming: coming.get(r.key) || 0 })).map((r) => ({ ...r, suggested: Math.max(0, r.suggested - r.coming) }));
}

/** The supplier most of the low products come from; else the one last ordered from; else the first on file. */
export function likelySupplier(desk: SupplierDesk, low: Array<{ key: string }>): string {
  const votes = new Map<string, number>();
  for (const r of low) { const id = desk.usual[r.key]?.supplierId; if (id && desk.suppliers.some((s) => s.id === id)) votes.set(id, (votes.get(id) || 0) + 1); }
  const top = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
  return top || desk.suppliers.find((s) => s.id === desk.orders[0]?.supplierId)?.id || desk.suppliers[0]?.id || "";
}

export type DraftLine = { key: string; title: string; qty: string; cost: string };
/** The order as it starts: this supplier's low products, and low ones nobody is known to make yet. */
export function draftLines(desk: SupplierDesk, low: Array<ReorderRow & { coming: number }>, supplierId: string, all: Orderable[]): DraftLine[] {
  const costOf = new Map(all.map((o) => [o.key, o.cost]));
  return low.filter((r) => r.suggested > 0 && [undefined, "", supplierId].includes(desk.usual[r.key]?.supplierId))
    .map((r) => draftLine(desk, r, r.suggested, costOf.get(r.key) ?? null));
}
export const draftLine = (desk: SupplierDesk, item: { key: string; title: string }, qty: number, known: number | null): DraftLine => {
  const cost = desk.usual[item.key]?.cost ?? known;
  return { key: item.key, title: item.title, qty: String(qty), cost: cost == null ? "" : String(cost) };
};

export const lineTotal = (l: { qty: unknown; cost: unknown }): number | null => { const c = price(l.cost); return c == null ? null : cents(whole(l.qty) * c); };
/** The total, and whether every line has a price (a total that leaves some out is never shown as the total). */
export function orderTotal(lines: Array<{ qty: unknown; cost: unknown }>) {
  const each = lines.filter((l) => whole(l.qty) > 0).map(lineTotal);
  return { total: cents(each.reduce<number>((n, v) => n + (v ?? 0), 0)), complete: each.length > 0 && each.every((v) => v != null) };
}
export const nextNumber = (desk: SupplierDesk) => desk.orders.reduce((n, o) => Math.max(n, o.number), 0) + 1;

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
export function supplierProblem(s: { name: string; email: string }, needsEmail: boolean): { name?: string; email?: string } | null {
  const out: { name?: string; email?: string } = {};
  if (!s.name.trim()) out.name = "Who is the order for?";
  if (s.email.trim() ? !EMAIL.test(s.email.trim()) : needsEmail) out.email = "Enter their email address.";
  return Object.keys(out).length ? out : null;
}
export function linesProblem(lines: DraftLine[]): string {
  if (!lines.some((l) => whole(l.qty) > 0)) return "Add at least one thing to order.";
  if (lines.some((l) => l.cost.trim() && price(l.cost.trim()) == null)) return "One of the prices isn't a number.";
  return "";
}

// ── Saving (each is a `mutate` for updateSetting) ─────────────────────────────────────────────────────────────────

const base = (current: unknown): Row => ({ ...((current && typeof current === "object" ? current : {}) as Row) });

export type NewOrder = { id: string; supplier: Supplier; lines: DraftLine[]; note: string; currency: string; dueBy: string; how: "email" | "self"; number: number; now: number };
/** Keep a sent order (and its supplier and prices for next time). Pressing again with the same id changes nothing. */
export function addOrder(o: NewOrder) {
  return (current: unknown): Row => {
    const out = base(current);
    if (rows(out.orders).some((x) => String(x.id) === o.id)) return out;
    const desk = readDesk(out);
    const lines = o.lines.filter((l) => whole(l.qty) > 0).map((l) => ({ key: l.key, title: l.title, qty: whole(l.qty), cost: price(l.cost.trim()), came: 0 }));
    const supplier = { id: o.supplier.id, name: o.supplier.name.trim(), email: o.supplier.email.trim() };
    out.suppliers = [...rows(out.suppliers).filter((s) => String(s.id) !== supplier.id), supplier];
    // Another device may have used the number while this one was being written: the email's number stays, twice is harmless.
    out.orders = [{ id: o.id, number: o.number || nextNumber(desk), supplierId: supplier.id, supplier: supplier.name, email: supplier.email, status: "sent", how: o.how, lines, note: o.note.trim(),
      currency: o.currency, sentAt: o.now, dueBy: o.dueBy, deliveries: [], closedAt: null }, ...rows(out.orders)];
    out.usual = { ...(out.usual || {}), ...Object.fromEntries(lines.map((l) => [l.key, { supplierId: supplier.id, cost: l.cost }])) };
    return out;
  };
}

/** The next delivery's id: the same until it is recorded, so a second try is the same delivery. */
export const deliveryId = (o: SupplierOrder) => `${o.id}-${o.deliveries.length + 1}`;

const change = (id: string, fn: (o: Row) => Row) => (current: unknown): Row => {
  const out = base(current);
  if (!rows(out.orders).some((o) => String(o.id) === id)) throw new Error("This order is no longer in your records. Reload the page.");
  out.orders = rows(out.orders).map((o) => (String(o.id) === id ? fn(o) : o));
  return out;
};

export function recordDelivery(id: string, delivery: Delivery) {
  return change(id, (raw) => {
    const o = cleanOrder(raw);
    if (o.deliveries.some((d) => d.id === delivery.id)) return raw;
    if (o.status !== "sent") throw new Error("This order is already finished.");
    const came = new Map(delivery.lines.map((l) => [l.key, l.qty]));
    const lines = o.lines.map((l) => ({ ...l, came: l.came + (came.get(l.key) || 0) }));
    const done = lines.every((l) => left(l) === 0);
    return { ...raw, lines, deliveries: [...o.deliveries, delivery], status: done ? "arrived" : "sent", closedAt: done ? delivery.at : null };
  });
}

/** Nothing more is coming: finished when some of it came, cancelled when none did. */
export const closeOrder = (id: string, now: number) => change(id, (raw) => {
  const o = cleanOrder(raw);
  if (o.status !== "sent") return raw;
  return { ...raw, status: o.deliveries.length ? "arrived" : "cancelled", closedAt: now };
});

// ── The count ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** The stockroom items and website products of a delivery. */
export function splitDelivery(lines: Array<{ key: string; qty: number }>) {
  const of = (p: string) => lines.filter((l) => l.qty > 0 && l.key.startsWith(p)).map((l) => ({ id: l.key.slice(2), key: l.key, qty: l.qty }));
  return { stockroom: of("s:"), website: of("w:") };
}

/**
 * A `mutate` for updateSetting("catalog"): the copies that came join the print run, which is what on hand is worked out
 * from, and what they cost joins the production cost so the cost of one stays right. `deliveries` on the item remembers
 * each delivery's number: the same delivery again changes the count only by the difference.
 */
export function stockDelivery(id: string, items: Array<{ id: string; qty: number; cost: number | null }>, states: Record<string, unknown> = {}) {
  return (current: unknown): Row => {
    const catalog = base(current);
    for (const item of items) {
      const book = catalog[item.id] as Row | undefined;
      if (!book) throw new Error("One of these is no longer in the stockroom. Nothing was added.");
      const before = whole(book.deliveries?.[id]);
      const more = item.qty - before;
      if (!more) continue;
      // An item with no print run counts from its records alone: give it the run that leaves today's count as it is.
      const state = (states[item.id] || {}) as Row;
      const big = 10_000_000;
      const run = Number.isFinite(book.maxPrint) ? Number(book.maxPrint) : (Number(state.stock) || 0) + big - deriveOnHand(state, { ...book, maxPrint: big } as never);
      const spent = Number(book.productionCost) || 0;
      catalog[item.id] = { ...book, maxPrint: Math.max(0, run + more), deliveries: { ...(book.deliveries || {}), [id]: item.qty },
        ...(spent > 0 && item.cost != null ? { productionCost: Math.max(0, cents(spent + more * item.cost)) } : {}) };
    }
    return catalog;
  };
}

/** What a delivery costs, for the bill: null when a line that came has no price. */
export function deliveryCost(o: SupplierOrder, lines: Array<{ key: string; qty: number }>): number | null {
  const t = orderTotal(lines.filter((l) => l.qty > 0).map((l) => ({ qty: l.qty, cost: o.lines.find((x) => x.key === l.key)?.cost ?? null })));
  return t.complete ? t.total : null;
}
