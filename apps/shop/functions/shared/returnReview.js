// GENERATED from src/shared/returnReview.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.returnLines = returnLines;
exports.inspectedSummary = inspectedSummary;
exports.returnRevision = returnRevision;
const localFulfillment_1 = require("./localFulfillment");
function returnLines(order) {
    return (order.items || []).map((item, index) => ({ ...item, index }))
        .filter((item) => !item.giftCard && item.productType !== "giftCard" &&
        (0, localFulfillment_1.isPhysicalItem)({ ...item, format: item.format || item.variantName || "" }));
}
// Require exactly one inspected row for every physical line, including zero quantities.
function inspectedSummary(lines, rows) {
    if (!lines.length || !Array.isArray(rows) || rows.length !== lines.length)
        return null;
    const byIndex = new Map(rows.map(row => [row?.index, row]));
    let ordered = 0, received = 0, restock = 0;
    for (const item of lines) {
        const row = byIndex.get(item.index);
        const count = Number(item.quantity);
        if (!row || !Number.isSafeInteger(count) || count < 1 ||
            (row.id !== undefined && row.id !== item.id) ||
            (row.variantId !== undefined && (row.variantId || null) !== (item.variantId || null)) ||
            (row.ordered !== undefined && row.ordered !== count) ||
            !Number.isSafeInteger(row.quantity) || row.quantity < 0 || row.quantity > count)
            return null;
        const good = row.restockQuantity ?? (row.condition === "resellable" ? row.quantity : 0);
        if (!Number.isSafeInteger(good) || good < 0 || good > row.quantity)
            return null;
        if (row.quantity && !["mixed", "damaged", "resellable"].includes(row.condition))
            return null;
        if ((row.condition === "resellable" && good !== row.quantity) ||
            (row.condition === "damaged" && good !== 0) ||
            (row.condition === "mixed" && row.quantity > 0 && row.restockQuantity == null))
            return null;
        ordered += count;
        received += row.quantity;
        restock += good;
    }
    return received ? { ordered, received, restock, damaged: received - restock, missing: ordered - received } : null;
}
// A comparison token only. All amounts and inventory decisions still come from the order.
function returnRevision(order, record, legacy = false) {
    return (legacy ? "" : "v2:") + JSON.stringify([
        order.returnProgress?.state || "requested", order.returnProgress?.updatedAt, order.customerRequest?.status, order.customerRequest?.requestedAt, order.customerRequest?.updatedAt,
        ...(legacy ? [] : [Array.isArray(order.customerRequest?.items) ? order.customerRequest.items.map((item) => [item.index, item.quantity]) : null]),
        order.paymentStatus, order.paymentMethod, !!order.stripePaymentIntentId, !!order.paypalCaptureId, order.expectedCurrency, order.checkoutCurrency, order.expectedAmountMinor, order.total,
        order.refundedAmountMinor || 0, !!order.refundRequest, record?.state, record?.updatedAt,
        returnLines(order).map(x => [x.index, x.id, x.variantId, x.quantity]),
        (record?.inspection || []).map((r) => [r.index, r.id, r.variantId, r.quantity, r.condition, r.restockQuantity]),
    ]);
}
