import { isPhysicalItem } from "./localFulfillment";

export type ReturnLine = { index: number; id: string; title?: string; variantName?: string; variantId?: string | null; quantity: number };
export type InspectionRow = { index: number; id?: string; variantId?: string | null; ordered?: number; quantity: number; condition: string; restockQuantity?: number };

export function returnLines(order: any): ReturnLine[] {
  return (order.items || []).map((item: any, index: number) => ({ ...item, index }))
    .filter((item: any) => !item.giftCard && item.productType !== "giftCard" &&
      isPhysicalItem({ ...item, format: item.format || item.variantName || "" }));
}

// Require exactly one inspected row for every physical line, including zero quantities.
export function inspectedSummary(lines: ReturnLine[], rows: InspectionRow[]) {
  if (!lines.length || !Array.isArray(rows) || rows.length !== lines.length) return null;
  const byIndex = new Map(rows.map(row => [row?.index, row]));
  let ordered = 0, received = 0, restock = 0;
  for (const item of lines) {
    const row = byIndex.get(item.index);
    const count = Number(item.quantity);
    if (!row || !Number.isSafeInteger(count) || count < 1 ||
        (row.id !== undefined && row.id !== item.id) ||
        (row.variantId !== undefined && (row.variantId || null) !== (item.variantId || null)) ||
        (row.ordered !== undefined && row.ordered !== count) ||
        !Number.isSafeInteger(row.quantity) || row.quantity < 0 || row.quantity > count) return null;
    const good = row.restockQuantity ?? (row.condition === "resellable" ? row.quantity : 0);
    if (!Number.isSafeInteger(good) || good < 0 || good > row.quantity) return null;
    if (row.quantity && !["mixed", "damaged", "resellable"].includes(row.condition)) return null;
    if ((row.condition === "resellable" && good !== row.quantity) ||
        (row.condition === "damaged" && good !== 0) ||
        (row.condition === "mixed" && row.quantity > 0 && row.restockQuantity == null)) return null;
    ordered += count;
    received += row.quantity;
    restock += good;
  }
  return received ? { ordered, received, restock, damaged: received - restock, missing: ordered - received } : null;
}

// A comparison token only. All amounts and inventory decisions still come from the order.
export function returnRevision(order: any, record: any, legacy = false): string {
  return (legacy ? "" : "v2:") + JSON.stringify([
    order.returnProgress?.state || "requested", order.returnProgress?.updatedAt, order.customerRequest?.status, order.customerRequest?.requestedAt, order.customerRequest?.updatedAt,
    ...(legacy ? [] : [Array.isArray(order.customerRequest?.items) ? order.customerRequest.items.map((item: { index: number; quantity: number }) => [item.index, item.quantity]) : null]),
    order.paymentStatus, order.paymentMethod, !!order.stripePaymentIntentId, !!order.paypalCaptureId, order.expectedCurrency, order.checkoutCurrency, order.expectedAmountMinor, order.total,
    order.refundedAmountMinor || 0, !!order.refundRequest, record?.state, record?.updatedAt,
    returnLines(order).map(x => [x.index, x.id, x.variantId, x.quantity]),
    (record?.inspection || []).map((r: InspectionRow) => [r.index, r.id, r.variantId, r.quantity, r.condition, r.restockQuantity]),
  ]);
}
