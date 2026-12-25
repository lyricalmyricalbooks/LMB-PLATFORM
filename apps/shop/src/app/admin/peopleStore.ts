// Everyone the shop knows, for "find a customer" in the pop-up windows: people who ordered, booked, were brought over
// from another shop, or left only a phone number. Read once when someone starts looking, then kept for a while.
import { buildCustomers, withBookings, withMovedCustomers, type CustomerRow } from "./customerInsights";
import { readBookingsBetween, type Booking } from "./bookingsApi";
import { getOrdersCached } from "./ordersCache";
import { adminApi } from "./api";

export type LastVisit = { serviceId: string; serviceName: string; staffId: string; staffName: string; start: string; extras: string[]; lengthId: string };
export type PostalPlace = { street: string; unit: string; city: string; state: string; zip: string; country: string };
export type Person = { key: string; name: string; email: string; phone: string; orders: number; bookings: number; /** When they last ordered or came, in ms. */ lastAt: number; last?: LastVisit; /** Where their last parcel went. */ address?: PostalPlace };

const DAY = 86_400_000;
const KEEP_MS = 10 * 60_000;
export const phoneDigits = (phone: string) => phone.replace(/\D/g, "");
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const lastVisit = (list: readonly Booking[], now: number): LastVisit | undefined => {
  const been = list.filter((b) => b.status !== "cancelled" && b.serviceId && !b.course);
  // Their last visit that happened, else the next one coming.
  const b = been.filter((x) => Date.parse(x.start) <= now).sort((a, z) => z.start.localeCompare(a.start))[0] || [...been].sort((a, z) => a.start.localeCompare(z.start))[0];
  return b && { serviceId: b.serviceId, serviceName: b.serviceName, staffId: b.staffId || "", staffName: b.staffName || "", start: b.start,
    extras: (b.extras || []).map((x) => x.id).filter(Boolean), lengthId: b.lengthId || "" };
};

export const lastPlace = (orders: readonly any[]): PostalPlace | undefined => {
  const a = [...orders].sort((x, z) => String(z?.createdAt || "").localeCompare(String(x?.createdAt || ""))).map((o) => o?.customer?.address).find((x) => x?.street && x?.city);
  const say = (v: unknown) => String(v || "").trim();
  return a && { street: say(a.street), unit: say(a.unit), city: say(a.city), state: say(a.state), zip: say(a.zip), country: say(a.country) };
};

/** The list from what was read: one entry per email, then one per phone number for people with no email. */
export function peopleFrom(rows: readonly CustomerRow[], bookings: readonly Booking[], notes: readonly { email?: string; phone?: string }[], now: number): Person[] {
  const phones = new Map(notes.filter((n) => n.email && n.phone).map((n) => [String(n.email).trim().toLowerCase(), String(n.phone)]));
  const out: Person[] = rows.map((c) => {
    const theirs = (c.bookings || []) as Booking[];
    const newest = [...theirs].sort((a, z) => z.start.localeCompare(a.start));
    return {
      key: c.key, name: c.name.trim(), email: c.email, orders: c.orderCount, bookings: theirs.filter((b) => b.status !== "cancelled").length,
      phone: phones.get(c.key) || newest.find((b) => b.customer.phone)?.customer.phone || c.orders.map((o) => o?.customer?.phone || o?.shippingAddress?.phone).find(Boolean) || "",
      lastAt: Math.max(c.lastOrderAt || 0, ...theirs.map((b) => Math.min(now, Date.parse(b.start) || 0))), last: lastVisit(theirs, now), address: lastPlace(c.orders),
    };
  });
  const byPhone = new Map<string, Booking[]>();
  for (const b of bookings) {
    const digits = phoneDigits(b.customer.phone || "");
    if (b.customer.email || digits.length < 7) continue;
    byPhone.set(digits, [...(byPhone.get(digits) || []), b]);
  }
  const taken = new Set(out.map((p) => phoneDigits(p.phone)).filter(Boolean));
  for (const [digits, list] of byPhone) {
    if (taken.has(digits)) continue;
    const newest = [...list].sort((a, z) => z.start.localeCompare(a.start))[0];
    out.push({ key: `tel:${digits}`, name: newest.customer.name, email: "", phone: newest.customer.phone || "", orders: 0, bookings: list.filter((b) => b.status !== "cancelled").length,
      lastAt: Math.min(now, Date.parse(newest.start) || 0), last: lastVisit(list, now) });
  }
  return out;
}

let kept: { at: number; list: Promise<Person[]> } | null = null;
/** Everyone, newest first. Fails when neither orders nor bookings can be read: the window then just asks for the details. */
export function loadPeople(): Promise<Person[]> {
  const now = Date.now();
  if (kept && now - kept.at < KEEP_MS) return kept.list;
  const list = (async () => {
    const [orders, bookings, notes] = await Promise.all([
      getOrdersCached(),
      readBookingsBetween(new Date(now - 365 * DAY).toISOString(), new Date(now + 183 * DAY).toISOString()).catch(() => [] as Booking[]),
      adminApi.listCustomerNotes().catch(() => []),
    ]);
    return peopleFrom(withBookings(withMovedCustomers(buildCustomers(orders), notes), bookings), bookings, notes, now).sort((a, z) => z.lastAt - a.lastAt);
  })();
  const mine = { at: now, list };
  kept = mine;
  list.catch(() => { if (kept === mine) kept = null; });
  return list;
}
/** After a new booking, sale or customer: the next search reads again. */
export const forgetPeople = () => { kept = null; };

/** People matching what was typed (every word, in the name, email or phone), those whose name starts with it first. */
export function findPeople(people: readonly Person[], typed: string, most = 6): Person[] {
  const asked = plain(typed).split(/\s+/).filter(Boolean);
  if (!asked.length) return [];
  const digits = phoneDigits(typed);
  const scored = people.flatMap((p) => {
    const name = plain(p.name), email = plain(p.email), parts = name.split(/\s+/);
    if (digits.length >= 3 && !/[a-z]/i.test(typed)) return phoneDigits(p.phone).includes(digits) ? [{ p, score: 1 }] : [];
    if (!asked.every((w) => name.includes(w) || email.includes(w))) return [];
    return [{ p, score: name.startsWith(asked[0]) ? 0 : parts.some((x) => x.startsWith(asked[0])) ? 1 : email.startsWith(asked[0]) ? 2 : 3 }];
  });
  return scored.sort((a, z) => a.score - z.score || z.p.lastAt - a.p.lastAt).slice(0, most).map((x) => x.p);
}

const many = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** "2 bookings · 12 orders", or their address when they have neither. */
export const personSays = (p: Person) => [p.bookings ? many(p.bookings, "booking") : "", p.orders ? many(p.orders, "order") : ""].filter(Boolean).join(" · ") || p.email || p.phone;
