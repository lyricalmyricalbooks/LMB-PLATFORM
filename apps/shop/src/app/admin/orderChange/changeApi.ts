// Orders › an order › Change order: asking what a change comes to, saving it, and finishing or calling off one that
// stopped halfway. The server works out every amount (functions/orderEdits.js).
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type ChangeAsk = {
  lines: { index: number; quantity: number }[];
  added: { id: string; variantId: string | null; quantity: number }[];
  takeOffMinor: number;
};
export type ChangeSum = { offMinor: number; takeOffMinor: number; onMinor: number; netMinor: number; paidMinor: number; newTotalMinor: number; currency: string };
export type Settle = "link" | "paid" | "forgive";
export type RefundTo = "original" | "credit" | "self";
export type ChangeDone = { changeId: string; addedOrderId: string | null; netMinor: number; emailed?: boolean | null };

/** Its `code` says what the page does next: "amount_changed" shows the new amount, "nothing" waits for a change. */
export class ChangeRefused extends Error {
  constructor(message: string, readonly code = "", readonly sum: ChangeSum | null = null) { super(message); }
}

async function ask<T>(op: string, orderId: string, body: object = {}): Promise<T> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new ChangeRefused("Sign in again to change this order.");
  const res = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "changeOrder", op, orderId, ...body }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new ChangeRefused(typeof out.error === "string" ? out.error : "We couldn't change this order. Please try again.", out.code || "", out.code === "amount_changed" ? out : null);
  return out as T;
}

/** One object so the admin fixture (src/adminFixture/main.ts) can answer for the server. */
export const changeApi = {
  preview: (orderId: string, change: ChangeAsk) => ask<ChangeSum>("preview", orderId, change),
  save: (orderId: string, change: ChangeAsk & { changeId: string; netMinor: number; settle?: Settle; refundTo?: RefundTo }) => ask<ChangeDone>("save", orderId, change),
  finish: (orderId: string) => ask<ChangeDone>("finish", orderId),
  callOff: (orderId: string, changeId: string) => ask<ChangeDone>("callOff", orderId, { changeId }),
};
