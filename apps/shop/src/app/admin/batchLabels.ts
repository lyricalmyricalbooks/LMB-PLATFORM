// Orders › tick several › Buy labels: which orders can have a label bought now, what each one's parcel weighs, and which
// service starts chosen. Prices and purchases go one order at a time through the same server path as the order page
// (createShippingLabel "rates" then "purchase"), so a second label for an order is refused there.
import { adminApi } from "./api";
import { blockedTest, fulfillmentMethod, matchesCustomerService, queueOf, suggestedParcelWeightGrams } from "./fulfillment";
import { plainError } from "./plainError";
import { parcelWeightFor } from "./useLabelPurchase";
import type { Parcel } from "./LabelBuyer";
import { SIZE_UNIT, type BoxSize } from "./parcelUnits";

export type { BoxSize };
export type LabelRow = {
  order: any;
  rates: any[];
  shipmentId: string;
  rateId: string;
  /** Why there is no label (to price, or after buying). */
  problem: string;
  bought?: { labelUrl: string; trackingNumber: string; trackingCarrier?: string };
};

/** Of the ticked orders, the packed, paid, carrier-shipped ones with no label yet. Test orders never count (the server refuses them). */
export function labelBatchOf(orders: any[], picked: ReadonlySet<string>): { act: any[]; skipped: number } {
  const chosen = orders.filter((o) => picked.has(o.id));
  const act = chosen.filter((o) => !o.isTest && !blockedTest(o) && !o.shipsWith && !o.labelUrl && !o.trackingNumber
    && fulfillmentMethod(o) === "shipping" && queueOf(o) === "Ready to ship");
  return { act, skipped: chosen.length - act.length };
}

export const orderParcel = (order: any, box: BoxSize): Parcel =>
  ({ ...box, distance_unit: SIZE_UNIT, ...parcelWeightFor(suggestedParcelWeightGrams(order)) });

/** The service the customer paid for; the first (cheapest) one only when they didn't choose. Never a silent swap. */
export function startingRate(rates: any[], order: any): string {
  if (!order?.shippingMethod) return rates[0]?.id || "";
  return rates.find((r) => matchesCustomerService(r.name, order.shippingMethod))?.id || "";
}

export async function priceRow(order: any, box: BoxSize): Promise<LabelRow> {
  const row: LabelRow = { order, rates: [], shipmentId: "", rateId: "", problem: "" };
  try {
    const result: any = await adminApi.getCanadaPostLabelRates(order.id, orderParcel(order, box));
    const rates = result.rates || [];
    if (!rates.length) return { ...row, problem: "No prices came back. Check the address on the order." };
    return { ...row, rates, shipmentId: result.shipmentId || "", rateId: startingRate(rates, order) };
  } catch (err: any) {
    return { ...row, problem: plainError(err, "Couldn't get prices for this order") };
  }
}

/** The owner's one press for every order still without a service (flat-rate checkouts name no carrier service). */
export const needingService = (rows: LabelRow[]) => rows.filter((r) => !r.bought && r.rates.length && !r.rateId);
export const cheapestForRest = (rows: LabelRow[]): LabelRow[] => rows.map((r) => (needingService([r]).length
  ? { ...r, rateId: [...r.rates].sort((a, b) => Number(a.amount) - Number(b.amount))[0].id, problem: "" } : r));

export const readyRows = (rows: LabelRow[]) => rows.filter((r) => !r.bought && r.rateId && r.shipmentId);
export const rateOf = (row: LabelRow) => row.rates.find((r) => r.id === row.rateId);

/** The total the Buy button shows, one amount per currency. */
export function labelTotals(rows: LabelRow[]): { currency: string; amount: number }[] {
  const sums = new Map<string, number>();
  for (const row of readyRows(rows)) {
    const rate = rateOf(row);
    if (rate) sums.set(rate.currency, (sums.get(rate.currency) || 0) + Math.round((Number(rate.amount) || 0) * 100));
  }
  return [...sums].map(([currency, cents]) => ({ currency, amount: cents / 100 }));
}

export async function buyRow(row: LabelRow): Promise<LabelRow> {
  try {
    const bought: any = await adminApi.buyCanadaPostLabel(row.order.id, row.shipmentId, row.rateId);
    return { ...row, bought, problem: "" };
  } catch (err: any) {
    // Not offered again from this window: an unsure purchase is checked on the order itself.
    return { ...row, rates: [], shipmentId: "", rateId: "", problem: plainError(err, "The label wasn't bought. Open the order to check.") };
  }
}
