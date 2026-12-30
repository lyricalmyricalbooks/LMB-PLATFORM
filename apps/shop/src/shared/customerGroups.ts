// Who a shop's customers are and which of its saved groups they are in, shared by the Customers page and the server: a
// newsletter to a saved group (functions/newsletterGroups.js) goes to exactly the people the page shows. Pure.
//
// Saved groups (gap list 19): the filters on the Customers page (segment, search, marketing consent, tag, country, sort)
// saved under a name. The list is kept in the admin-only `adminPrefs/customerGroups` (admin/customerGroupsStore.ts).

export const SEGMENTS = ["all", "vip", "vip-lapsed", "returning", "new", "at-risk", "moved", "booked", "in-person"] as const;
export const CONSENTS = ["all", "subscribed", "none", "opted-out"] as const;
export const SORTS = ["spent", "orders", "recent", "name"] as const;
export const MAX_GROUPS = 30;

export type GroupFilters = {
  seg: (typeof SEGMENTS)[number];
  q: string;
  consent: (typeof CONSENTS)[number];
  tag: string;
  country: string;
  sort: (typeof SORTS)[number];
};
export type CustomerGroup = GroupFilters & { id: string; name: string };

const pick = <T extends readonly string[]>(list: T, v: unknown, fallback: T[number]): T[number] =>
  (list as readonly string[]).includes(String(v)) ? (v as T[number]) : fallback;
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export function cleanFilters(f: any): GroupFilters {
  return {
    seg: pick(SEGMENTS, f?.seg, "all"),
    q: text(f?.q, 100),
    consent: pick(CONSENTS, f?.consent, "all"),
    tag: text(f?.tag, 60),
    country: text(f?.country, 60),
    sort: pick(SORTS, f?.sort, "spent"),
  };
}

/** The saved list as read back: anything malformed is dropped, never shown. */
export function readGroups(raw: unknown): CustomerGroup[] {
  let list: unknown = raw;
  if (typeof raw === "string") { try { list = JSON.parse(raw); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: CustomerGroup[] = [];
  for (const g of list) {
    const id = text(g?.id, 40), name = text(g?.name, 60);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name, ...cleanFilters(g) });
    if (out.length >= MAX_GROUPS) break;
  }
  return out;
}

/** A problem with the name, or null. */
export function groupNameProblem(name: string, groups: CustomerGroup[], replacing = false): string | null {
  const n = name.trim();
  if (!n) return "Give the group a name.";
  if (n.length > 60) return "Keep the name under 60 characters.";
  if (!replacing && groups.length >= MAX_GROUPS && !groups.some((g) => g.name.toLowerCase() === n.toLowerCase())) return `You can keep up to ${MAX_GROUPS} groups. Delete one first.`;
  return null;
}

/** Saves the filters under a name; the same name (any case) is updated in place rather than added twice. */
export function saveGroup(groups: CustomerGroup[], name: string, filters: GroupFilters, newId: () => string): CustomerGroup[] {
  const n = name.trim().slice(0, 60);
  const same = groups.find((g) => g.name.toLowerCase() === n.toLowerCase());
  const group = { id: same?.id || newId(), name: n, ...cleanFilters(filters) };
  return same ? groups.map((g) => (g.id === same.id ? group : g)) : [...groups, group].slice(0, MAX_GROUPS);
}

export const removeGroup = (groups: CustomerGroup[], id: string) => groups.filter((g) => g.id !== id);

/** The saved group these filters are exactly, if any (so the page can offer to delete it). */
export function matchingGroup(groups: CustomerGroup[], filters: GroupFilters): CustomerGroup | null {
  const f = cleanFilters(filters);
  return groups.find((g) => SEGMENT_KEYS.every((k) => g[k] === f[k])) || null;
}
const SEGMENT_KEYS: (keyof GroupFilters)[] = ["seg", "q", "consent", "tag", "country", "sort"];

/** As much of a booking as grouping people needs. */
export type GroupBooking = { start: string; customer?: { email?: string; name?: string } };

/** "moved": brought over from the old shop, with no order here yet (plan 23.10). "booked": booked a time, no order yet. */
export type CustomerSegment = "vip" | "vip-lapsed" | "returning" | "new" | "at-risk" | "moved" | "booked" | "in-person";

export interface CustomerRow<B = GroupBooking> {
  key: string; // lowercased email
  email: string;
  name: string;
  /** Paid orders (fully refunded ones are listed but not counted). */
  orderCount: number;
  /** Net spend after refunds (CAD). */
  totalSpent: number;
  avgOrder: number;
  firstOrderAt: number;
  lastOrderAt: number;
  daysSinceLast: number;
  segment: CustomerSegment;
  city: string;
  country: string;
  orders: any[];
  /** Their bookings (Bookings beta), newest first; only filled when the shop has Bookings. */
  bookings?: B[];
  /** What they bought in person (fairs, invoices, sales typed in), from the stockroom's records; combined admin only. */
  inPerson?: InPersonBuying;
}

/** One buyer's in-person sales, by the stockroom's count: never added to the website's money figures. */
export type InPersonBuying = { sales: number; spend: Record<string, number>; last: string; channels: string[] };

export const VIP_SPEND = 250;
export const AT_RISK_DAYS = 180;

/** Lapsed big spenders are flagged ("Best customer, drifting away") rather than hidden under Best. */
export function segmentOf(orderCount: number, totalSpent: number, daysSinceLast: number): CustomerSegment {
  const vip = totalSpent >= VIP_SPEND || orderCount >= 5;
  const lapsed = daysSinceLast > AT_RISK_DAYS;
  if (vip) return lapsed ? "vip-lapsed" : "vip";
  if (lapsed) return "at-risk";
  return orderCount >= 2 ? "returning" : "new";
}

/** Everyone who paid for an order, once each. `refunded` says how much of an order went back, in the shop's currency. */
export function buildCustomers<B = GroupBooking>(orders: any[], refunded: (order: any) => number, now = Date.now()): CustomerRow<B>[] {
  const map = new Map<string, CustomerRow<B>>();
  for (const o of orders) {
    if (o?.isTest === true) continue;
    const paid = o?.paymentStatus === "paid";
    if (!paid && o?.paymentStatus !== "refunded") continue;
    const email = String(o.customer?.email || "").trim();
    if (!email) continue;
    const key = email.toLowerCase();
    const at = new Date(o.createdAt).getTime() || 0;
    const addr = o.shippingAddress || o.customer?.address || {};
    let c = map.get(key);
    if (!c) {
      c = {
        key, email, name: o.customer?.name || "", orderCount: 0, totalSpent: 0, avgOrder: 0,
        firstOrderAt: at, lastOrderAt: 0, daysSinceLast: 0, segment: "new",
        city: addr.city || "", country: addr.country || "", orders: [],
      };
      map.set(key, c);
    }
    c.orders.push(o);
    if (!paid) continue;
    c.orderCount += 1;
    c.totalSpent += Math.max(0, (Number(o.total) || 0) - refunded(o));
    if (at && (!c.firstOrderAt || at < c.firstOrderAt)) c.firstOrderAt = at;
    if (at >= c.lastOrderAt) {
      c.lastOrderAt = at;
      if (o.customer?.name) c.name = o.customer.name;
      if (addr.city) c.city = addr.city;
      if (addr.country) c.country = addr.country;
    }
  }
  const rows = Array.from(map.values());
  for (const c of rows) {
    if (!c.lastOrderAt) c.lastOrderAt = Math.max(0, ...c.orders.map((o) => new Date(o.createdAt).getTime() || 0));
    c.avgOrder = c.orderCount ? c.totalSpent / c.orderCount : 0;
    c.daysSinceLast = c.lastOrderAt ? Math.max(0, Math.floor((now - c.lastOrderAt) / 86400000)) : 0;
    c.segment = segmentOf(c.orderCount, c.totalSpent, c.daysSinceLast);
    c.orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  return rows;
}

/** Starts the note Bring customers over writes (shopMove.ts planCustomerNotes). */
export const MOVED_MARK = "Brought over from your old shop";

/**
 * Adds the customers brought over from the old shop who haven't ordered here yet (plan 23.10), from their private notes
 * (`customerNotes`, where Bring customers over keeps their email, name and place). They count in no figure:
 * customerStats counts buyers only.
 */
export function withMovedCustomers<B>(rows: CustomerRow<B>[], notes: { email?: string; name?: string; place?: string; note?: string }[]): CustomerRow<B>[] {
  const known = new Set(rows.map((c) => c.key));
  const added: CustomerRow<B>[] = [];
  for (const n of notes) {
    const email = String(n.email || "").trim();
    const key = email.toLowerCase();
    if (!key || known.has(key) || !String(n.note || "").includes(MOVED_MARK)) continue;
    known.add(key);
    added.push({
      key, email, name: String(n.name || ""), orderCount: 0, totalSpent: 0, avgOrder: 0, firstOrderAt: 0, lastOrderAt: 0,
      daysSinceLast: 0, segment: "moved", city: String(n.place || ""), country: "", orders: [],
    });
  }
  return added.length ? [...rows, ...added] : rows;
}

/**
 * Puts each person's bookings on their customer row (matched by email, any case), and adds the people who booked but
 * haven't ordered as "booked" customers. Like the moved customers, they count in no money figure.
 */
export function withBookings<B extends GroupBooking>(rows: CustomerRow<B>[], bookings: readonly B[]): CustomerRow<B>[] {
  const byEmail = new Map<string, B[]>();
  for (const b of bookings) {
    const key = String(b.customer?.email || "").trim().toLowerCase();
    if (!key) continue;
    byEmail.set(key, [...(byEmail.get(key) || []), b]);
  }
  if (!byEmail.size) return rows;
  const newestFirst = (list: B[]) => [...list].sort((a, b) => b.start.localeCompare(a.start));
  const out = rows.map((c) => (byEmail.has(c.key) ? { ...c, bookings: newestFirst(byEmail.get(c.key)!) } : c));
  const known = new Set(rows.map((c) => c.key));
  for (const [key, list] of byEmail) {
    if (known.has(key)) continue;
    const sorted = newestFirst(list);
    // The name they gave on their latest booking.
    out.push({
      key, email: String(sorted[0].customer?.email).trim(), name: sorted[0].customer?.name || "", orderCount: 0, totalSpent: 0, avgOrder: 0,
      firstOrderAt: 0, lastOrderAt: 0, daysSinceLast: 0, segment: "booked", city: "", country: "", orders: [], bookings: sorted,
    });
  }
  return out;
}

/** The stockroom's buyers, as far as this file needs them (stockroom/customers.ts `buildCustomers`). */
export type StockroomBuyer = { email: string; name: string; lines: { date: string; amount: number; currency: string; channel: string; num?: string }[] };

/**
 * Calmer admin, choice C (4 December 2026): the stockroom's buyers in person join Customers. Each person's fair,
 * invoice and typed-in sales go on their customer row (matched by email, any case); people who only bought in person
 * are added as "in-person" customers. Website sales the stockroom recorded are left out (the orders already count them),
 * and like moved and booked customers, in-person spend counts in no website money figure.
 */
export function withInPerson<B>(rows: CustomerRow<B>[], buyers: readonly StockroomBuyer[]): CustomerRow<B>[] {
  const byEmail = new Map<string, { name: string; email: string; buying: InPersonBuying }>();
  for (const b of buyers) {
    const key = String(b.email || "").trim().toLowerCase();
    const lines = (b.lines || []).filter((l) => !/website/i.test(String(l.channel || "")));
    if (!key || !lines.length) continue;
    const spend: Record<string, number> = {};
    for (const l of lines) if (l.currency && l.amount) spend[l.currency] = (spend[l.currency] || 0) + l.amount;
    const last = lines.map((l) => l.date || "").sort().at(-1) || "";
    const channels = [...new Set(lines.map((l) => String(l.channel || "").trim()).filter(Boolean))];
    // One sale can be several lines (one for each product): lines with the same number on the same day are one sale.
    const sales = new Set(lines.map((l, i) => (l.num ? `${l.date}|${l.num}` : `line ${i}`))).size;
    byEmail.set(key, { name: b.name, email: String(b.email).trim(), buying: { sales, spend, last, channels } });
  }
  if (!byEmail.size) return rows;
  const out = rows.map((c) => (byEmail.has(c.key) ? { ...c, inPerson: byEmail.get(c.key)!.buying } : c));
  const known = new Set(rows.map((c) => c.key));
  for (const [key, b] of byEmail) {
    if (known.has(key)) continue;
    out.push({
      key, email: b.email, name: b.name || "", orderCount: 0, totalSpent: 0, avgOrder: 0, firstOrderAt: 0, lastOrderAt: 0,
      daysSinceLast: 0, segment: "in-person", city: "", country: "", orders: [], inPerson: b.buying,
    });
  }
  return out;
}

/** What an order's refunds come to in the shop's currency, for a server that has no browser settings to read. */
export function refundedOf(o: any, shopCurrency: string): number {
  const minor = Number(o?.refundedAmountMinor) || 0;
  const total = Number(o?.total) || 0;
  if (minor <= 0 || total <= 0) return 0;
  const expected = Number(o?.expectedAmountMinor) || 0;
  if (expected > 0) return Math.min(total, (total * minor) / expected);
  const cur = String(o?.checkoutCurrency || o?.expectedCurrency || shopCurrency).toUpperCase();
  if (cur === shopCurrency.toUpperCase()) return Math.min(total, minor / 100);
  // Paid by hand in another currency: no charged amount is saved, so the order's own rate turns the refund back.
  const rate = Number(o?.exchangeRate);
  return rate > 0 ? Math.min(total, minor / rate / 100) : 0;
}

/**
 * Whether someone belongs in a group. Came back is everyone with two orders or more; Drifting away has lapsed best
 * customers too; Bought in person has everyone who ever did, whatever else they are.
 */
export function inGroup(c: CustomerRow<any>, f: Omit<GroupFilters, "sort">, about: { consent: string; tags: readonly string[] }): boolean {
  const s = f.q.trim().toLowerCase();
  return (f.seg === "all" || c.segment === f.seg || (f.seg === "returning" && c.orderCount >= 2) || (f.seg === "at-risk" && c.segment === "vip-lapsed") || (f.seg === "in-person" && !!c.inPerson))
    && (!f.country || c.country === f.country)
    && (!s || `${c.email} ${c.name} ${c.city}`.toLowerCase().includes(s))
    && (f.consent === "all" || about.consent === f.consent)
    && (!f.tag || about.tags.includes(f.tag));
}
