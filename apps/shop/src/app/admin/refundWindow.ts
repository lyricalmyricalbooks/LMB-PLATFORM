// The sums behind the Refund window (RefundDialog.tsx): what the picked items cost with their tax and shipping, and
// what pressing the button will do. The server works the same out again and has the last word (functions/partialRefund.js).
import { chargedOf, copiesValueMinor, formatMinor, parseMoneyToMinor, refundableMinor, takeOffProblem } from "./orderLines";
import { copiesTakenOff, copiesToSend, isDigitalItem } from "./fulfillment";
import { SHOP_CURRENCY } from "./moneySign";

/** Everything left, some of the items, or any amount. "takeOff" is some of the items before they are sent. */
export type RefundHow = "all" | "items" | "amount";
export type RefundPlan = { partial: boolean; minor: number; currency: string; error: string };

/** Reasons as the order's record keeps them, and how the window says them. */
export const REFUND_REASONS = [
  { value: "Customer request", label: "They asked" },
  { value: "Damaged in transit", label: "Damaged on the way" },
  { value: "Out of stock", label: "Out of stock" },
  { value: "Wrong item sent", label: "Wrong item sent" },
  { value: "Duplicate order", label: "Ordered twice" },
  { value: "Other", label: "Something else" },
] as const;

/** An amount in the shop's currency as the customer was charged it (a US-dollar payment goes back in US dollars). */
function inPayment(order: any, amount: number): number {
  const charged = chargedOf(order), total = Number(order?.total) || 0;
  return charged.currency === SHOP_CURRENCY || !(total > 0) ? Math.round(amount * 100) : Math.round(amount * charged.minor / total);
}
export const shippingMinor = (order: any) => inPayment(order, Math.max(0, Number(order?.shipping) || 0));

/** The tax on this much of the order, as its share of everything that was taxed. */
export function taxShareMinor(order: any, minor: number): number {
  const tax = Math.max(0, Number(order?.tax) || 0);
  const before = (Number(order?.subtotal) || 0) + (Number(order?.shipping) || 0) - (Number(order?.discount) || 0);
  return tax > 0 && before > 0 ? Math.min(inPayment(order, tax), Math.round(minor * tax / before)) : 0;
}

/** Most copies of a line that can be picked: taking off, those not sent yet; refunding, those not taken off already. */
export function mostCopies(order: any, index: number, takeOff: boolean): number {
  const item = order?.items?.[index];
  if (takeOff) return isDigitalItem(item) ? 0 : copiesToSend(order, index);
  return Math.max(0, Math.floor(Number(item?.quantity) || 0) - copiesTakenOff(order, index));
}
export const canRestock = (item: any) => !!item && item.giftCard !== true && !isDigitalItem(item);

/** The picked copies' price, and with their tax and the shipping when asked, never more than is left to refund. */
export function pickedMinor(order: any, copies: Record<number, number>, withTax: boolean, withShipping: boolean): number {
  const items = copiesValueMinor(order, copies);
  if (!items) return 0;
  const goods = items + (withShipping ? shippingMinor(order) : 0);
  return Math.min(refundableMinor(order), goods + (withTax ? taxShareMinor(order, goods) : 0));
}

/** What pressing Refund means: part of the money, or everything left (which cancels the order). */
export function refundPlanOf(order: any, how: RefundHow, takeOff: boolean, copies: Record<number, number>, amount: string): RefundPlan {
  const { currency } = chargedOf(order), left = refundableMinor(order);
  const no = (error: string, minor = 0): RefundPlan => ({ partial: false, minor, currency, error });
  if (how === "all" && !takeOff) return { partial: false, minor: left, currency, error: "" };
  const picked = takeOff ? takeOffProblem(copies, amount) : how === "items" && !Object.values(copies).some((n) => n > 0) ? "Tick what you are refunding." : "";
  if (picked) return no(picked);
  if (!amount.trim()) return no("Type the amount to refund.");
  const minor = parseMoneyToMinor(amount);
  if (minor == null || minor <= 0) return no("Enter an amount like 12.50.");
  if (minor > left) return no(`At most ${formatMinor(left, currency)} can be refunded.`, minor);
  // Taking items off keeps the rest of the order going; everything left would cancel it and put every copy back.
  if (takeOff && minor >= left) return no("That's everything left to refund. Use Refund order instead, which cancels the whole order.", minor);
  return { partial: minor < left, minor, currency, error: "" };
}
