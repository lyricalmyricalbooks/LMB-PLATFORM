// Builds a customer directory from paid, non-test orders. Read-only: nothing here
// writes to Firestore or affects charging. Lifetime value is net of refunds: a partial
// refund comes off (refundedAmount), and a fully refunded order counts as 0 but keeps the
// customer listed with that order in their history.
import { refundedAmount } from "./overview/overviewInsights";
import { buildCustomers as groupOrders, type CustomerRow as Row, type CustomerSegment } from "../../shared/customerGroups";
import type { Booking, PackRow } from "./bookingsApi";
import { moneyKept } from "../../shared/bookingTimes";

// Who is who, and which group they are in, is shared with the server: a newsletter to a saved group goes to exactly the
// people this page shows (src/shared/customerGroups.ts, functions/newsletterGroups.js).
export { AT_RISK_DAYS, MOVED_MARK, segmentOf, VIP_SPEND, withBookings, withInPerson, withMovedCustomers } from "../../shared/customerGroups";
export type { CustomerSegment, InPersonBuying, StockroomBuyer } from "../../shared/customerGroups";
export type CustomerRow = Row<Booking>;
export const buildCustomers = (orders: any[], now = Date.now()): CustomerRow[] => groupOrders<Booking>(orders, refundedAmount, now);

export const SEGMENT_LABELS: Record<CustomerSegment, string> = {
  vip: "Best customer", "vip-lapsed": "Best customer, drifting away", returning: "Came back", new: "New", "at-risk": "Drifting away", moved: "Not ordered here yet", booked: "Booked, no order yet",
  "in-person": "Bought in person",
};

/** Copies on an order (lines × quantity). */
export const copiesOf = (o: any) => (o?.items || []).reduce((n: number, i: any) => n + (Number(i?.quantity) || 0), 0);

/** A customer's bookings in plain words: "3 bookings · next Fri 21 Nov" or "2 bookings · last 4 Nov", "" without any. */
export function bookingsLine(bookings: readonly Booking[] | undefined, nowMs: number, dayText: (iso: string) => string): string {
  const kept = (bookings || []).filter((b) => b.status !== "cancelled");
  if (!kept.length) return "";
  const count = `${kept.length} booking${kept.length === 1 ? "" : "s"}`;
  const next = kept.filter((b) => Date.parse(b.end) > nowMs).sort((a, b) => a.start.localeCompare(b.start))[0];
  if (next) return `${count} · next ${dayText(next.start)}`;
  const last = [...kept].sort((a, b) => b.start.localeCompare(a.start))[0];
  return `${count} · last ${dayText(last.start)}`;
}

/**
 * A client's card (services plan, phase 5): what their bookings say about them, newest first where it matters.
 * Visits are confirmed bookings that have ended and weren't missed; spent is what the shop kept from their bookings
 * (fees in, refunds out, tips never counted, as everywhere); packs are the open ones with visits still to book.
 * `again` is the last visit (else the next booking) to book again: its service and person.
 */
export interface ClientCard {
  visits: number; noShows: number; cancelled: number; spentMinor: number; currency: string;
  lastVisit: string | null; next: Booking | null; phone: string;
  card: { brand: string; last4: string } | null;
  packs: { id: string; serviceName: string; left: number; visits: number; expiresOn: string | null }[];
  answers: { serviceName: string; start: string; list: { label: string; answer: string }[] } | null;
  again: { serviceId: string; staffId: string } | null;
}

export function clientCard(bookings: readonly Booking[] | undefined, packs: readonly PackRow[] | undefined, email: string, nowMs: number): ClientCard {
  const list = [...(bookings || [])].filter((b) => b.status !== "held").sort((a, b) => b.start.localeCompare(a.start));
  const kept = list.filter((b) => b.status === "confirmed");
  const past = kept.filter((b) => Date.parse(b.end) <= nowMs);
  const done = past.filter((b) => !b.noShow);
  const next = kept.filter((b) => Date.parse(b.end) > nowMs).sort((a, b) => a.start.localeCompare(b.start))[0] || null;
  const withCard = list.find((b) => b.card?.last4);
  const withAnswers = list.find((b) => b.status !== "cancelled" && (b.answers || []).some((a) => String(a.answer || "").trim()));
  const againFrom = done[0] || next;
  const key = email.trim().toLowerCase();
  return {
    visits: done.length,
    noShows: past.filter((b) => b.noShow).length,
    cancelled: list.filter((b) => b.status === "cancelled").length,
    spentMinor: list.reduce((n, b) => n + moneyKept(b), 0),
    currency: list[0]?.currency || "",
    lastVisit: done[0]?.start || null,
    next,
    phone: list.map((b) => String(b.customer?.phone || "").trim()).find(Boolean) || "",
    card: withCard ? { brand: withCard.card!.brand || "", last4: withCard.card!.last4 || "" } : null,
    packs: (packs || [])
      .filter((p) => p.status === "active" && p.left > 0 && String(p.email || "").trim().toLowerCase() === key)
      .map((p) => ({ id: p.id, serviceName: p.serviceName, left: p.left, visits: p.visits, expiresOn: p.expiresOn })),
    answers: withAnswers ? {
      serviceName: withAnswers.serviceName, start: withAnswers.start,
      list: (withAnswers.answers || []).filter((a) => String(a.answer || "").trim()).map((a) => ({ label: a.label, answer: a.answer })),
    } : null,
    again: againFrom ? { serviceId: againFrom.serviceId, staffId: againFrom.staffId || "" } : null,
  };
}

export function customerStats(rows: CustomerRow[]) {
  const buyers = rows.filter((c) => c.orderCount > 0);
  const total = buyers.length;
  const repeat = buyers.filter((c) => c.orderCount >= 2).length;
  const revenue = buyers.reduce((s, c) => s + c.totalSpent, 0);
  return {
    total,
    repeat,
    repeatRate: total ? repeat / total : 0,
    avgLtv: total ? revenue / total : 0,
    revenue,
  };
}

/** Marketing consent: on the newsletter list and not opted out. "unknown" when opt-outs can't be read. */
export type Consent = "subscribed" | "opted-out" | "none";
export function consentOf(email: string, subscribed: Set<string>, optedOut: Set<string> | null, emailHash?: string): Consent {
  if (optedOut && emailHash && optedOut.has(emailHash)) return "opted-out";
  return subscribed.has(String(email || "").trim().toLowerCase()) ? "subscribed" : "none";
}
export const CONSENT_LABELS: Record<Consent, string> = { subscribed: "Subscribed", "opted-out": "Opted out", none: "Not subscribed" };

/** Tags typed as "a, b , a" → ["a", "b"] (trimmed, de-duplicated, max 20 of 40 chars). */
export function parseTags(input: string): string[] {
  const out: string[] = [];
  for (const raw of String(input || "").split(",")) {
    const t = raw.trim().slice(0, 40);
    if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out.slice(0, 20);
}

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""').replace(/^([=+\-@\t\r])/, "'$1")}"`;

export function customersToCsv(rows: CustomerRow[], consent?: (c: CustomerRow) => Consent, tags?: (c: CustomerRow) => string[]): string {
  const head = ["Email", "Name", "Segment", "Orders", "Total spent (net)", "Avg order", "First order", "Last order", "City", "Country", "Consented to marketing", "Tags"];
  const lines = rows.map((c) => [
    c.email, c.name, SEGMENT_LABELS[c.segment], c.orderCount, c.totalSpent.toFixed(2), c.avgOrder.toFixed(2),
    c.firstOrderAt ? new Date(c.firstOrderAt).toISOString().slice(0, 10) : "",
    c.lastOrderAt ? new Date(c.lastOrderAt).toISOString().slice(0, 10) : "", c.city, c.country,
    consent ? (consent(c) === "subscribed" ? "Yes" : "No") : "", tags ? tags(c).join("; ") : "",
  ].map(csvCell).join(","));
  return [head.map(csvCell).join(","), ...lines].join("\n");
}

/** Distinct countries across customers, most customers first. */
export function customerCountries(rows: CustomerRow[]): { country: string; count: number }[] {
  const m = new Map<string, number>();
  for (const c of rows) if (c.country) m.set(c.country, (m.get(c.country) || 0) + 1);
  return Array.from(m, ([country, count]) => ({ country, count })).sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
}

/** How long ago the last order was, in words: "today", "yesterday", "12 days ago" (never "0d ago"). */
export function agoWords(days: number): string {
  if (!(days > 0)) return "today";
  if (days < 2) return "yesterday";
  return `${Math.floor(days)} days ago`;
}
