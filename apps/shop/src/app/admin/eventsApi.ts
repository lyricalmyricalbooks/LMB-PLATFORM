// Events and tickets (beta): what the admin asks the server for (functions/events.js). Events, places and ticket
// orders are server-only records, so every read and change goes through the `eventsAdmin` action.
import { auth } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import type { ExtraLine, OrderLine, ShopEvent } from "../../shared/eventTickets";

/** An event as the admin lists it: what was made, plus tickets sold, places left and money taken. */
export type AdminEvent = ShopEvent & {
  sold: Record<string, number>; soldTotal: number; placesTotal: number; left: Record<string, number>; paidMinor: number; orders: number;
  /** Tickets checked in at the door so far. */
  arrived?: number;
};
/** One paid order of tickets: who bought, what, and each ticket's code for the door. A refunded order has no tickets left. */
export type TicketOrder = {
  id: string; status: "paid" | "refunded"; eventId: string; name: string; email: string; lines: OrderLine[]; ticketCount: number;
  totalMinor: number; taxMinor: number; chargedMinor: number; currency: string; tickets: { code: string; ticketId: string; name: string; usedAt?: string }[];
  createdAt: string; paidAt: string; test: boolean;
  /** Money already sent back, tickets already given back, and when the last one went (a fully refunded order). */
  refundedMinor?: number; /** Kept on purpose when tickets were cancelled without a refund. */ keptMinor?: number; refundedTickets?: number; refundedAt?: string;
  /** A discount code the buyer used: what they typed and what it took off. */
  discount?: { code: string; amountMinor: number } | null;
  /** Extras bought with the tickets, and what they came to before tax. */
  extras?: ExtraLine[]; extrasMinor?: number;
  /** The shop's booking fee in this order's total. */
  feeMinor?: number;
  /** Messages the owner wrote to them about this event. */
  notes?: { id: string; at: string; subject: string }[];
};
/** One round of calling an event off: orders given back this call, the money sent, the ones that failed, and how many wait. */
export type CancelAnswer = { ok: true; done: number; amountMinor: number; failed: { id: string; name: string; code?: string }[]; left: number };
/** What a refund answers: the money sent back and the order as it now stands (`already`: a second tap, nothing new). */
export type MoveAnswer = { ok: true; told: boolean; order: TicketOrder };
export type RefundAnswer = { ok: true; already?: boolean; amountMinor: number; order: TicketOrder };
export type EventsAdminOp = "list" | "saveEvent" | "deleteEvent" | "orders" | "resendTickets" | "hint" | "checkIn" | "refund" | "cancelEvent" | "moveOrder" | "writeGuests" | "payments";
/** What the door hears back for one code: whose ticket it is, and whether it was already used. */
export type DoorAnswer = {
  ok: true; already: boolean; arrived: number;
  ticket: { code: string; kind: string; usedAt: string; orderId: string; eventId: string; eventTitle: string; name: string; number: number; of: number; arrivedOfOrder: number };
};

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample events. */
export const eventsData = {
  admin: adminFromServer as (op: EventsAdminOp, body: Record<string, unknown>) => Promise<unknown>,
};

export const eventsAdmin = <T = { ok?: boolean }>(op: EventsAdminOp, body: Record<string, unknown> = {}) => eventsData.admin(op, body) as Promise<T>;

async function adminFromServer(op: EventsAdminOp, body: Record<string, unknown> = {}): Promise<unknown> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
    body: JSON.stringify({ action: "eventsAdmin", op, ...body }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || "That didn't save just now. Please try again."), { code: result.code });
  return result;
}
