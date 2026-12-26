// What the bank's card on an order says. Pure; every fact comes from the server.
import { shopDayKey } from "../../lib/shopDay";
import { SHOP_CURRENCY } from "../moneySign";
import { formatMinor } from "../orderLines";
import { sum } from "../orderChange/changeView";
import type { BankQuestion, FileKind, Proof } from "./disputeApi";

/** "CA$69" in the shop's own money, with its code in any other. */
export const amount = (minor: number, currency: string) => (currency === SHOP_CURRENCY ? sum(minor) : formatMinor(minor, currency));

/** "December 9" from "2026-12-09". */
export const dayWords = (day: string) => {
  const d = new Date(`${day}T12:00:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
};

/** The day to answer by, for the calendar leaf, on the shop's own calendar. */
export function dueLeaf(dueAt: string, now = new Date()): { month: string; day: string; left: string } | null {
  const due = new Date(dueAt);
  if (!dueAt || Number.isNaN(due.getTime())) return null;
  const day = shopDayKey(due.getTime()), days = Math.round((Date.parse(day) - Date.parse(shopDayKey(now.getTime()))) / 86_400_000);
  const [month, date] = dayWords(day).split(" ");
  return { month, day: date, left: days > 1 ? `${days} days left` : days === 1 ? "Tomorrow" : days === 0 ? "Today" : "Passed" };
}

const SAID: Record<string, [said: string, show: string]> = {
  product_not_received: ["the order never arrived", "Show them it did"],
  product_unacceptable: ["the order wasn't what they expected", "Show them what you sent"],
  duplicate: ["they paid twice for the same thing", "Show them it was two orders"],
  credit_not_processed: ["they're still waiting for a refund", "Show them it was made, or why there isn't one"],
  subscription_canceled: ["they had already stopped this", "Show them they hadn't"],
};
/** What the customer told the bank, and what would answer it. */
export function reasonWords(name: string, q: Pick<BankQuestion, "reason" | "asking">): string {
  const end = q.asking ? ", and it can end here. No money has been taken yet." : ", and you can get the money back.";
  if (q.reason === "fraudulent") return `The bank was told ${name} didn't make this payment. Show them this was a real order${end}`;
  if (q.reason === "unrecognized") return `${name} doesn't remember this payment. Show the bank what it was for${end}`;
  const known = SAID[q.reason];
  return known ? `${name} told the bank ${known[0]}. ${known[1]}${end}` : `The bank didn't say why. Show them what was ordered and that it was sent${end}`;
}

const things = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;
/** A long tracking number in fours, so it folds between them on a phone. */
const spaced = (number: string) => (/^\d{12,}$/.test(number) ? number.replace(/(\d{4})(?=\d)/g, "$1 ") : number);
/** A proof tile's two lines. */
export function proofWords(p: Proof, name: string, q: Pick<BankQuestion, "amountMinor" | "currency">): [string, string] {
  switch (p.id) {
    case "delivery": return [p.delivered ? `Delivered ${dayWords(p.delivered)}` : `Sent ${dayWords(p.sent)}`, [p.carrier, spaced(p.tracking)].filter(Boolean).join(", ") || (p.delivered ? "Marked on this order" : "No tracking number")];
    case "collected": return [`Collected ${dayWords(p.on)}`, "In person"];
    case "downloads": return [p.count === 1 ? "Downloaded once" : `Downloaded ${p.count} times`, "From the order's own link"];
    case "receipt": return ["The receipt", `${things(p.count)}, ${amount(q.amountMinor, q.currency)}`];
    case "address": return ["Same address as the card", p.city || "Checked by the bank"];
    case "checked": return ["The bank checked it was them", "When they paid"];
    case "messages": return [`${p.list.length} ${p.list.length === 1 ? "message" : "messages"} from ${name}`, "Read them first"];
    case "policy": return ["Your returns policy", "As it was that day"];
    case "refund": return [`${amount(p.minor, q.currency)} already refunded`, "On this order"];
  }
}

/** A first draft of the shop's side, from the ticked proof alone. The owner changes it freely. */
export function draftWords(name: string, reason: string, proof: Proof[]): string {
  const has = <T extends Proof["id"]>(id: T) => proof.find((p) => p.id === id) as Extract<Proof, { id: T }> | undefined;
  const lines: string[] = [], delivery = has("delivery"), messages = has("messages"), downloads = proof.find((p): p is { id: "downloads"; count: number } => p.id === "downloads"), refund = has("refund");
  if (delivery) {
    const home = has("address") ? ", the same postal code as the card" : "";
    lines.push(delivery.delivered ? `The order was delivered to ${name}'s address on ${dayWords(delivery.delivered)}${home}.` : `The order was sent to ${name}'s address on ${dayWords(delivery.sent)}${delivery.carrier ? ` with ${delivery.carrier}` : ""}${home}.`);
  }
  if (has("collected")) lines.push(`${name} collected the order in person on ${dayWords(has("collected")!.on)}.`);
  if (downloads) lines.push(`The files in this order were downloaded ${downloads.count === 1 ? "once" : `${downloads.count} times`}.`);
  if (["fraudulent", "unrecognized"].includes(reason) && has("checked")) lines.push("The card's own bank checked it was them when they paid.");
  if (refund) lines.push("Part of this order has already been refunded.");
  if (["product_unacceptable", "credit_not_processed"].includes(reason) && has("policy")) lines.push("Our returns policy on that day is included.");
  if (messages) lines.push(`${name} wrote to us on ${dayWords(messages.list.at(-1)!.on)}. The ${messages.list.length === 1 ? "message is" : "messages are"} included.`);
  return lines.join(" ");
}

/** What a file can show, "Something else" last. */
export const FILE_KINDS: [FileKind, string][] = [
  ["signature", "A signature"], ["parcel", "The parcel or its label"], ["messages", "Emails or messages"], ["receipt", "A receipt or invoice"], ["work", "Work you did for them"], ["other", "Something else"],
];
export const fileTitle = (kind: FileKind) => FILE_KINDS.find(([k]) => k === kind)?.[1] || "A file";
