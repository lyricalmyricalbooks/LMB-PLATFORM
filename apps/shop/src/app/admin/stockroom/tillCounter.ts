// The fuller till, its rules (pure): what a customer can pay with, a reward taken off the lines, sales on hold, who is
// selling, and what this device still has to tell the server. Spending happens on the server (functions/tillTabs.js);
// the page is TillPage.tsx, its windows TillPeople.tsx, TillPay.tsx and TillDay.tsx.
import { roundCents as cents } from "@stockroom/money.js";
import type { RegisterDay } from "@stockroom/fair-mode.js";
import type { Cart, TillLine, TillTender } from "./till";

/** `card`: their shop card was scanned, so the sale counts on Customers › Shop card. */
export type TillCustomer = { email: string; name: string; card?: true };
export type TillPerson = TillCustomer & { phone?: string; buys: number };
type Balance = { id: string; last4: string; leftMinor: number };
/** What the server says someone can pay with (op "look"). Points are null while the shop's points are off. */
export type TillCan = {
  credit: Balance[]; cards: Balance[]; rewards: { id: string; minor: number; until: string; birthday: boolean }[];
  points: { points: number } | null;
};
export type UseKind = "credit" | "card" | "reward";
export type Usable = { kind: UseKind; id: string; leftMinor: number; last4?: string; birthday?: boolean };
export type UsePart = { kind: UseKind; id: string; minor: number; last4?: string };

/** The server takes at most this many for one sale (tillTabs.js MAX_PARTS). */
export const MAX_USES = 6;
const ORDER: Record<UseKind, number> = { reward: 0, credit: 1, card: 2 };

/** Everything someone can use, in the order the till shows it. */
export function usables(can: TillCan | null, scanned: Balance[] = []): Usable[] {
  const cards = [...(can?.cards || []), ...scanned.filter((s) => !can?.cards.some((c) => c.id === s.id) && !can?.credit.some((c) => c.id === s.id))];
  return [
    ...(can?.credit || []).map((c) => ({ kind: "credit" as const, ...c })),
    ...cards.map((c) => ({ kind: "card" as const, ...c })),
    ...(can?.rewards || []).map((r) => ({ kind: "reward" as const, id: r.id, leftMinor: r.minor, birthday: r.birthday })),
  ];
}

/** Switch one on or off. One reward a sale, so a second takes the first one's place. */
export function toggleUse(on: string[], one: Usable, all: Usable[]): string[] {
  if (on.includes(one.id)) return on.filter((id) => id !== one.id);
  const kept = one.kind === "reward" ? on.filter((id) => all.find((u) => u.id === id)?.kind !== "reward") : on;
  return kept.length >= MAX_USES ? kept : [...kept, one.id];
}

/** What each switched-on one pays: the reward first (it is a price cut), then credit, then gift cards. Never over the total. */
export function planUses(totalMinor: number, all: Usable[], on: string[]): { parts: UsePart[]; leftMinor: number } {
  let left = Math.max(0, totalMinor);
  const parts: UsePart[] = [];
  for (const u of all.filter((x) => on.includes(x.id)).sort((a, b) => ORDER[a.kind] - ORDER[b.kind])) {
    const minor = Math.min(left, u.leftMinor);
    if (minor <= 0) continue;
    parts.push({ kind: u.kind, id: u.id, minor, ...(u.last4 ? { last4: u.last4 } : {}) });
    left -= minor;
  }
  return { parts, leftMinor: left };
}

const USED_AS = { credit: "Store credit", card: "Gift card" } as const;
/** Credit and gift cards as parts of the payment. A reward isn't one: it lowers the price. */
export function partTenders(parts: UsePart[]): TillTender[] {
  const out: TillTender[] = [];
  for (const kind of ["credit", "card"] as const) {
    const cents = parts.filter((p) => p.kind === kind).reduce((n, p) => n + p.minor, 0);
    if (cents) out.push({ method: USED_AS[kind], cents });
  }
  return out;
}
export const rewardMinor = (parts: UsePart[] = []) => parts.filter((p) => p.kind === "reward").reduce((n, p) => n + p.minor, 0);

/**
 * A reward taken off the lines, in proportion and in whole cents. The records count copies × price, so a line whose new
 * total doesn't divide by its copies becomes two rows with prices a cent apart, and every row still adds up.
 */
export function spreadReward(lines: TillLine[], offMinor: number, newRowId: () => string): TillLine[] {
  const was = lines.map((l) => Math.round(l.qty * l.price * 100));
  const total = was.reduce((n, c) => n + c, 0);
  const off = Math.min(total, Math.max(0, Math.round(offMinor)));
  if (!off) return lines;
  const cut = was.map((c) => Math.floor((off * c) / total));
  let rest = off - cut.reduce((n, c) => n + c, 0);
  for (let i = 0; rest > 0; i = (i + 1) % lines.length) if (cut[i] < was[i]) { cut[i]++; rest--; }
  return lines.flatMap((l, i) => {
    const cents = was[i] - cut[i], each = Math.floor(cents / l.qty), more = cents - each * l.qty;
    const row = (qty: number, price: number, rowId: string): TillLine => ({ ...l, qty, price: price / 100, rowId });
    return more ? [row(l.qty - more, each, l.rowId), row(more, each + 1, newRowId())] : [row(l.qty, each, l.rowId)];
  });
}

/** The cart a sale came from (one product can be on two rows after a reward). */
export function cartOf(lines: TillLine[]): Cart {
  const cart: Cart = {};
  for (const l of lines) cart[l.bookId] = (cart[l.bookId] || 0) + l.qty;
  return cart;
}

/** A sale's own key, made once on this device: the server spends, returns and counts under it, however often it is told. */
export const newSaleKey = (now = Date.now(), random = Math.random) =>
  `pos-${now.toString(36)}-${Array.from({ length: 2 }, () => random().toString(36).slice(2, 10).padEnd(8, "0")).join("")}`;

// ── Finding a customer ────────────────────────────────────────────────────────────────────────────────────────────

const digits = (v: string | undefined) => String(v || "").replace(/\D/g, "");

/** People by name, email or phone: names that start with it first, then who buys most. */
export function findPeople(people: TillPerson[], query: string, most = 5): TillPerson[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const phone = /^[\d\s()+.-]+$/.test(q) && digits(q).length >= 4 ? digits(q) : "";
  const rank = (p: TillPerson) => {
    const name = p.name.toLowerCase();
    if (name.startsWith(q) || p.email.toLowerCase() === q) return 0;
    if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
    if (p.email.toLowerCase().includes(q) || name.includes(q) || (phone && digits(p.phone).includes(phone))) return 2;
    return 9;
  };
  return people.map((p) => ({ p, r: rank(p) })).filter((x) => x.r < 9)
    .sort((a, b) => a.r - b.r || b.p.buys - a.p.buys || a.p.name.localeCompare(b.p.name)).slice(0, most).map((x) => x.p);
}

export const goodEmail = (v: string) => /^[^\s@/]{1,64}@[^\s@/]{1,190}\.[^\s@/]{2,}$/.test(v.trim());
export const firstName = (c: TillCustomer) => c.name.trim().split(/\s+/)[0] || c.email.split("@")[0];

// ── Kept on this device ───────────────────────────────────────────────────────────────────────────────────────────

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined;
const disk = (): Store => { try { return globalThis.localStorage; } catch { return undefined; } };
function readList<T>(key: string, good: (v: any) => boolean, store: Store): T[] {
  try { const v = JSON.parse(store?.getItem(key) || "[]"); return Array.isArray(v) ? v.filter((x) => x && good(x)) : []; } catch { return []; }
}
function writeList(key: string, list: unknown[], store: Store): boolean {
  try { if (list.length) store?.setItem(key, JSON.stringify(list)); else store?.removeItem(key); return !!store; } catch { return false; }
}

/** A cart put aside while someone else is served. */
export type HeldSale = { id: string; at: number; name: string; cart: Cart; customer: TillCustomer | null };
const HELD_KEY = "lm-admin-till-held";
export const readHeld = (store: Store = disk()) => readList<HeldSale>(HELD_KEY, (h) => typeof h.id === "string" && h.cart && typeof h.cart === "object", store);
export const writeHeld = (list: HeldSale[], store: Store = disk()) => writeList(HELD_KEY, list, store);
export function heldAgo(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  return hours < 24 ? `${hours} hr ago` : hours < 48 ? "Yesterday" : `${Math.floor(hours / 24)} days ago`;
}

/**
 * What the server still has to hear about a sale. "trying" is written before anything is spent: if the page closes before
 * the sale is made, what it took is given back once it is old enough that no answer can still be on its way.
 */
export type Outbox = { op: "trying" | "back" | "sold"; key: string; at: number; sale?: Record<string, unknown> };
const OUT_KEY = "lm-admin-till-tell";
export const TRYING_MS = 120_000;
export const readOutbox = (store: Store = disk()) => readList<Outbox>(OUT_KEY, (o) => typeof o.key === "string" && ["trying", "back", "sold"].includes(o.op), store);
export const writeOutbox = (list: Outbox[], store: Store = disk()) => writeList(OUT_KEY, list, store);
/** One entry a sale: a later word about it replaces the earlier one. */
export const tell = (list: Outbox[], entry: Outbox): Outbox[] => [...list.filter((o) => o.key !== entry.key), entry];
export const readyToTell = (o: Outbox, now: number) => o.op !== "trying" || now - o.at > TRYING_MS;

// ── Who is selling ────────────────────────────────────────────────────────────────────────────────────────────────

/** The stockroom setting with the names, shared by every device. Who is selling now stays on this one. */
export const PEOPLE_SETTING = "tillPeople";
export const MAX_SELLERS = 24;
const NAMES_KEY = "lm-admin-till-people", SELLER_KEY = "lm-admin-till-seller";
const cleanName = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
export function cleanSellers(value: unknown): string[] {
  const out: string[] = [];
  for (const v of Array.isArray(value) ? value : []) { const n = cleanName(v); if (n && !out.some((o) => o.toLowerCase() === n.toLowerCase())) out.push(n); }
  return out.slice(0, MAX_SELLERS);
}
export const withSeller = (name: string) => (current: unknown) => cleanSellers([...cleanSellers(current), name]);
export const withoutSeller = (name: string) => (current: unknown) => cleanSellers(current).filter((n) => n !== name);
export const readSellers = (store: Store = disk()) => { try { return cleanSellers(JSON.parse(store?.getItem(NAMES_KEY) || "[]")); } catch { return []; } };
export const keepSellers = (names: string[], store: Store = disk()) => void writeList(NAMES_KEY, names, store);
export const readSeller = (store: Store = disk()) => { try { return cleanName(store?.getItem(SELLER_KEY)); } catch { return ""; } };
export const keepSeller = (name: string, store: Store = disk()) => { try { if (name) store?.setItem(SELLER_KEY, name); else store?.removeItem(SELLER_KEY); } catch { /* storage blocked */ } };

// ── End of day ────────────────────────────────────────────────────────────────────────────────────────────────────

type Totals = Record<string, number>;
const plus = (t: Totals, cur: string, amount: number) => { if (amount) t[cur] = cents((t[cur] || 0) + amount); };
type DayBook = { hist?: unknown[] };
const rowsOf = (books: DayBook[], day: string) => books.flatMap((b) => (b.hist || []) as Record<string, any>[])
  .filter((h) => h && !h.voided && h.chan === "Book Fair" && h.date === day && h.num);

/** Each seller's sales today, most sales money first. "" is the sales nobody's name was on. Empty when no name was used. */
export function soldByDay(books: DayBook[], day: RegisterDay, date: string): { name: string; sales: number; totals: Totals }[] {
  const by = new Map(rowsOf(books, date).map((h) => [String(h.num), cleanName(h.soldBy)]));
  const out = new Map<string, { name: string; sales: number; totals: Totals }>();
  for (const sale of day.sales) {
    const name = by.get(String(sale.num)) || "";
    const one = out.get(name) || { name, sales: 0, totals: {} };
    one.sales++;
    for (const [cur, amount] of Object.entries(sale.totals)) plus(one.totals, cur, amount);
    out.set(name, one);
  }
  const sum = (t: Totals) => Object.values(t).reduce((n, v) => n + v, 0);
  return [...out.keys()].some(Boolean) ? [...out.values()].sort((a, b) => sum(b.totals) - sum(a.totals) || b.sales - a.sales) : [];
}

const PAID_ORDER = ["Card", "Cash", "Stripe QR", "Bank Transfer", "Store credit", "Gift card", "Comp/Gift", "Split", "Other"];
/**
 * How today's sales were paid, a split one counted under each way it was paid. Tips sit inside a split's own amounts but
 * not in the sales, so they come off again and the ways of paying add up to the day's total.
 */
export function paidByDay(books: DayBook[], day: RegisterDay, date: string): { method: string; totals: Totals }[] {
  const notes = new Map(rowsOf(books, date).map((h) => [String(h.num), String(h.notes || "")]));
  const out = new Map<string, Totals>();
  const add = (method: string, cur: string, amount: number) => { const t = out.get(method) || {}; plus(t, cur, amount); out.set(method, t); };
  for (const sale of day.sales) {
    const totals = Object.entries(sale.totals);
    const inside = sale.method === "Split" && totals.length === 1 ? /^Split \(([^)]*)\)/.exec(notes.get(String(sale.num)) || "") : null;
    const parts = (inside?.[1] || "").split(" + ").flatMap((p) => { const m = /^(.+) (\d+(?:\.\d+)?)$/.exec(p); return m ? [{ method: m[1], amount: Number(m[2]) }] : []; });
    if (!parts.length) { for (const [cur, amount] of totals) add(sale.method, cur, amount); continue; }
    const [cur, total] = totals[0];
    let over = cents(parts.reduce((n, p) => n + p.amount, 0) - total);
    for (const p of parts) {
      const tip = p.method === "Store credit" || p.method === "Gift card" ? 0 : Math.min(Math.max(0, over), p.amount);
      over = cents(over - tip);
      add(p.method, cur, cents(p.amount - tip));
    }
  }
  return [...out].map(([method, totals]) => ({ method, totals })).filter((m) => Object.keys(m.totals).length)
    .sort((a, b) => PAID_ORDER.indexOf(a.method) - PAID_ORDER.indexOf(b.method));
}
