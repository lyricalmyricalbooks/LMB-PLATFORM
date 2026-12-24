// What the Change order page and the note on the order say. Pure; the amounts themselves come from the server.
import { copiesToSend, disputeOpen, isDigitalItem, queueOf } from "../fulfillment";
import { catalogUnitPrice } from "../../CartContext";
import { linkableBooks, shopPriceOf } from "../paymentLinks";
import { amountText, MONEY_SIGN } from "../moneySign";
import type { ChangeAsk } from "./changeApi";

/** "CA$13", or "CA$13.50" when there are cents. */
export const sum = (minor: number) => `${MONEY_SIGN}${bare(minor)}`;
export const bare = (minor: number) => (minor % 100 ? amountText(minor / 100) : (minor / 100).toLocaleString("en-US"));

/** Can this paid order still be changed? The server checks the same and says why not (functions/orderEdits.js changeProblem). */
export function canChangeOrder(o: any): boolean {
  if (!o || o.source === "import" || o.shipsWith || (o.isTest && !o.sandboxPayment)) return false;
  if (o.paymentStatus !== "paid" || ["cancelled", "refunded", "completed"].includes(o.status)) return false;
  if ((o.invoice && !o.invoice.paidAt) || o.refundRequest || o.customerRequest?.status === "open" || disputeOpen(o)) return false;
  if (o.labelUrl || o.trackingNumber || o.partShipments?.length) return false;
  if (["shipped", "delivered", "ready_for_pickup", "ready_for_delivery"].includes(o.fulfillmentStatus || "")) return false;
  return !["In transit", "Completed"].includes(queueOf(o)) && !(o.changes || []).some((c: any) => c?.state === "working");
}

export type Extra = { key: string; id: string; variantId: string | null; title: string; variantName: string; photo: string; price: number; quantity: number; /** The line it stands in for. */ insteadOf: number | null };
export type Draft = { counts: Record<number, number>; extras: Extra[]; takeOff: string };
export const emptyDraft = (): Draft => ({ counts: {}, extras: [], takeOff: "" });

/** Copies on a line now, before the draft touches it. */
export const lineCopies = (order: any, index: number) => copiesToSend(order, index);
/** Sent by email the moment it was paid, so nothing can come off it here. */
export const lineFixed = (item: any) => item?.giftCard === true || isDigitalItem(item);
/** More of it needs its own line: it was made to order, or came in a set or as a gift. */
export const lineCapped = (item: any) => lineFixed(item) || !!item?.promoGift || !!item?.addOns?.length || !!item?.components?.length;

/** The draft as the server reads it, or null while nothing has changed. */
export function askOf(order: any, draft: Draft, takeOffMinor: number): ChangeAsk | null {
  const lines = Object.entries(draft.counts).map(([index, quantity]) => ({ index: Number(index), quantity })).filter((l) => l.quantity !== lineCopies(order, l.index));
  const added = draft.extras.map(({ id, variantId, quantity }) => ({ id, variantId, quantity }));
  return lines.length || added.length || takeOffMinor ? { lines, added, takeOffMinor } : null;
}

/** The first line taken off whole that nothing stands in for yet: the next product added takes its place. */
export function openPlace(order: any, draft: Draft): number | null {
  const i = (order?.items || []).findIndex((_: any, index: number) => draft.counts[index] === 0 && lineCopies(order, index) > 0 && !draft.extras.some((x) => x.insteadOf === index));
  return i < 0 ? null : i;
}

export const photoOf = (b: any, v?: any) => v?.photoUrl || b?.photoUrl || b?.photos?.[0]?.url || "";
export type Choice = Omit<Extra, "key" | "quantity" | "insteadOf"> & { soldOut: boolean; left: number | null };

/** Every product and size that can be added, one row each, for the words typed. */
export function choicesFor(books: any[], words: string, most = 6): Choice[] {
  const wanted = words.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out: Choice[] = [];
  for (const b of linkableBooks(books).filter((x: any) => x.status === "published").sort((a: any, z: any) => String(a.title || "").localeCompare(String(z.title || "")))) {
    const variants = Array.isArray(b.variants) && b.variants.length ? b.variants : [null];
    for (const v of variants) {
      const name = v ? String(v.name || "") : "";
      if (!wanted.every((word) => `${b.title} ${name} ${v?.sku || b.sku || ""}`.toLowerCase().includes(word))) continue;
      const price = v ? catalogUnitPrice(b, v) : shopPriceOf(b, "");
      if (price == null || !Number.isFinite(price)) continue;
      const counted = (v?.trackInventory ?? b.trackInventory) === true;
      const left = counted ? Math.max(0, Number(v?.stockLevel ?? b.stockLevel) || 0) : null;
      out.push({ id: b.id, variantId: v?.id || null, title: String(b.title || "Untitled"), variantName: name, photo: photoOf(b, v), price, left, soldOut: left === 0 && b.allowBackorder !== true });
      if (out.length >= most) return out;
    }
  }
  return out;
}

export const firstName = (order: any) => String(order?.customer?.name || "").trim().split(/\s+/)[0] || "The customer";

/** "2 fewer Strawberry jam and 1 more thing", for the note on the order. `added` are the added order's lines. */
export function changeSentence(order: any, change: any, added: any[] = []): string {
  const say = (n: number, words: string) => `${n} ${words}`;
  const off = (change.off || []).map((l: any) => ({ n: Number(l.quantity) || 0, title: String(order?.items?.[l.index]?.title || "item"), whole: !lineCopies(order, l.index) }));
  const on = (added.length ? added.map((i) => ({ id: i.id, n: Number(i.quantity) || 0, title: String(i.title || "item") })) : (change.on || []).map((l: any) => ({ id: l.id, n: Number(l.quantity) || 0, title: "" })));
  const parts: string[] = [];
  const fresh = on.filter((l: any) => l.title && !(order?.items || []).some((i: any) => i.id === l.id));
  // One thing in for one thing out reads as a swap.
  const gone = off.filter((l: any) => l.whole);
  let swapped: any = null;
  if (gone.length === 1 && fresh.length === 1) { swapped = [fresh[0], gone[0]]; parts.push(`${fresh[0].title} instead of ${gone[0].title}`); }
  for (const l of off) if (l !== swapped?.[1]) parts.push(say(l.n, `fewer ${l.title}`));
  for (const l of on) if (l !== swapped?.[0]) parts.push(l.title ? say(l.n, fresh.includes(l) ? l.title : `more ${l.title}`) : say(l.n, l.n === 1 ? "thing added" : "things added"));
  if (change.takeOffMinor && !parts.length) parts.push("Some money off");
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] || "Changed";
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
