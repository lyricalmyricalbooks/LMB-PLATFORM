// Orders › an order whose customer's bank took the money back: reading what the shop can show, keeping a file, and
// sending the one answer a bank reads (functions/disputes.js).
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type FileKind = "signature" | "parcel" | "messages" | "receipt" | "work" | "other";
export type Message = { on: string; text: string; replies: { on: string; text: string }[] };
export type Proof =
  | { id: "delivery"; delivered: string; sent: string; carrier: string; tracking: string } | { id: "collected"; on: string }
  | { id: "downloads" | "receipt"; count: number } | { id: "address"; city: string } | { id: "checked" }
  | { id: "messages"; list: Message[] } | { id: "policy"; policy: string } | { id: "refund"; minor: number };
export type BankQuestion = {
  status: string; reason: string; amountMinor: number; currency: string; dueAt: string;
  /** The bank only asks; it hasn't taken the money. */ asking: boolean;
  canAnswer: boolean; /** Answered on the payment provider's own page. */ elsewhere: boolean; withBank: boolean; late: boolean;
  /** 0 = free, null = not known. */ feeMinor: number | null;
  proof: Proof[]; files: { kind: FileKind; name: string; size: number }[]; sentAt: string; sentWith: number;
};

export class BankRefused extends Error {}

async function ask<T>(op: string, orderId: string, body: object = {}): Promise<T> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new BankRefused("Sign in again to answer the bank.");
  const res = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "answerDispute", op, orderId, ...body }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new BankRefused(typeof out.error === "string" ? out.error : "We couldn't reach the bank's question. Please try again.");
  return out as T;
}

/** One object so the admin fixture (src/adminFixture/main.ts) can answer for the server. */
export const disputeApi = {
  read: (orderId: string) => ask<BankQuestion>("read", orderId),
  addFile: (orderId: string, file: { kind: FileKind; name: string; data: string }) => ask<{ ok: true }>("file", orderId, file),
  dropFile: (orderId: string, kind: FileKind) => ask<{ ok: true }>("dropFile", orderId, { kind }),
  send: (orderId: string, answer: { words: string; proof: string[] }) => ask<{ status: string }>("send", orderId, answer),
  giveUp: (orderId: string) => ask<{ status: string }>("giveUp", orderId),
};
