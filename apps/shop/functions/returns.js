// Pure return transitions. Stock and refunds stay in the verified refund path.
const { returnLines: physicalLines, inspectedSummary, returnRevision } = require("./shared/returnReview");
const fail = message => { const error = new Error(message); error.status = 409; throw error; };
function checkReturnReview(order, current, revision, resolving = false) {
  if (revision === undefined) return; // Existing clients and ordinary refunds.
  if (revision !== returnRevision(order, current, typeof revision === "string" && revision.startsWith("[")) || order.customerRequest?.status !== "open" || order.customerRequest?.type !== "return")
    fail("The return changed. Reload the order and review it again.");
  if (resolving && (order.returnProgress?.state !== "inspected" || current?.state !== "inspected" ||
      !inspectedSummary(physicalLines(order), current.inspection))) fail("Reload and check the inspection before resolving the return.");
}
/**
 * The return label the shop uploaded for this order (ReturnWorkbench): only a PDF or picture in this order's own private
 * folder, `return-labels/{orderId}/`. The customer gets it through the server (orderPapers.js), never a link to the file.
 */
const LABEL_TYPES = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" };
function returnLabelFile(orderId, raw) {
  if (!raw || typeof raw !== "object" || !orderId) return null;
  const type = Object.hasOwn(LABEL_TYPES, String(raw.type)) ? String(raw.type) : "";
  const folder = `return-labels/${orderId}/`, path = String(raw.path || "");
  return type && path.startsWith(folder) && /^[A-Za-z0-9_-]{1,80}\.(pdf|png|jpe?g)$/.test(path.slice(folder.length)) ? { path, type } : null;
}
function returnTransition(order, current, action, input, now, actor) {
  if (action === "dismiss") {
    if (order.customerRequest?.type !== "return" || order.customerRequest.status !== "open" ||
        (current?.state || "requested") !== "requested" || order.refundRequest) {
      fail("Reload the order before closing this request.");
    }
    return { state: "closed", closedFrom: "requested", closedAt: now, updatedAt: now, actor };
  }
  // A label added, swapped or taken away while the parcel is still to come. `label: null` takes it away.
  if (action === "label") {
    if (current?.state !== "approved" || order.customerRequest?.type !== "return" || order.customerRequest.status !== "open") fail("A return label can only be added while you wait for the parcel. Refresh the order.");
    const { label: _old, ...rest } = current;
    if (input.label === null) return { ...rest, updatedAt: now, actor };
    const label = returnLabelFile(input.orderId, input.label);
    if (!label) fail("That label can't be used. Upload a PDF or a picture.");
    return { ...rest, label: { ...label, addedAt: now }, updatedAt: now, actor };
  }
  if (!["approved", "rejected", "received", "inspected", "closed"].includes(action)) fail("Invalid return action.");
  if (order.customerRequest?.type !== "return") fail("This order has no return request.");
  // A request the shop already closed (marked handled or declined) is never reopened by a later click.
  if (order.customerRequest.status !== "open" && !(current?.state === action)) fail("This return request is closed. Refresh the order.");
  if (order.paymentStatus !== "paid") fail("Only paid orders can progress through a return.");
  if (order.refundRequest) fail("A refund has already been requested. Reconcile it before changing the return.");
  const state = current?.state || "requested";
  if (action === state) return current;
  // Close an approved/received/inspected return with no refund (parcel never came, or nothing to refund).
  // Money and stock are untouched; the request leaves Needs attention. A refund can still be made later.
  if (action === "closed") {
    if (!["approved", "received", "inspected"].includes(state)) fail("Only an approved return can be closed this way. Decline or close a new request instead.");
    return { ...(current || {}), state: "closed", updatedAt: now, actor, closedAt: now, closedFrom: state };
  }
  const next = { ...(current || {}), state: action, updatedAt: now, actor };
  if (action === "approved" && state === "requested") {
    if (!physicalLines(order).length) fail("This order has no physical books to return. Use the refund workflow instead.");
    const instructions = String(input.instructions || "").trim();
    if (!instructions || instructions.length > 3000) fail("Enter return instructions (up to 3000 characters).");
    const label = input.label ? returnLabelFile(input.orderId, input.label) : null;
    if (input.label && !label) fail("That label can't be used. Upload a PDF or a picture.");
    return { ...next, instructions, ...(label ? { label: { ...label, addedAt: now } } : {}), approvedAt: now };
  }
  if (action === "rejected" && state === "requested") {
    const instructions = String(input.instructions || "").trim();
    if (!instructions || instructions.length > 3000) fail("Explain the decision to the customer.");
    return { ...next, instructions, rejectedAt: now };
  }
  if (action === "received" && state === "approved") return { ...next, receivedAt: now };
  if (action === "inspected" && state === "received") {
    const lines = physicalLines(order);
    if (!Array.isArray(input.inspection) || input.inspection.length !== lines.length) fail("Inspect every physical order line before a full-order refund.");
    const inspection = lines.map(item => {
      const rows = input.inspection.filter(row => row?.index === item.index);
      const row = rows[0];
      // Fewer copies than ordered may come back (a partial return); never more.
      if (rows.length !== 1 || !Number.isInteger(row?.quantity) || row.quantity < 0 || row.quantity > Number(item.quantity)) fail("Enter how many copies of each book came back, between zero and the quantity ordered.");
      if (row.quantity > 0 && !["resellable", "damaged", "mixed"].includes(row.condition)) fail("Select the condition of each book that came back.");
      const restockQuantity = row.quantity === 0 || row.condition === "damaged" ? 0 : row.condition === "resellable" ? row.quantity : row.restockQuantity;
      if (!Number.isInteger(restockQuantity) || restockQuantity < 0 || restockQuantity > row.quantity) fail("Enter how many inspected copies can be resold, between zero and the received quantity.");
      return { index: item.index, id: item.id, variantId: item.variantId || null, ordered: Number(item.quantity), quantity: row.quantity, condition: row.quantity ? row.condition : "not_returned", restockQuantity };
    });
    if (!inspection.some(row => row.quantity > 0)) fail("Enter at least one copy that came back.");
    return { ...next, inspectedAt: now, inspection };
  }
  fail("The return changed or this step is out of order. Refresh the order.");
}
function publicReturn(current) {
  return Object.fromEntries(["state", "instructions", "approvedAt", "rejectedAt", "closedAt", "receivedAt", "inspectedAt", "updatedAt"].filter(key => current?.[key] !== undefined).map(key => [key, current[key]])
    // Only that there is one, and since when: where the file lives stays with the shop.
    .concat(current?.label ? [["label", { addedAt: current.label.addedAt || current.updatedAt || "" }]] : []));
}
const DISPATCHED = ["shipped", "out_for_delivery", "delivered", "completed", "picked_up", "collected"];
const dispatched = order => DISPATCHED.includes(String(order.fulfillmentStatus || "").toLowerCase()) || DISPATCHED.includes(String(order.status || "").toLowerCase());
/**
 * The order's lines less copies already sent ahead in a part shipment (plan 24.5): before the rest is dispatched those
 * copies are with the customer, so a refund's restock never puts them back on the shelf. Lines nothing was sent from
 * are returned as they are.
 */
function unsentItems(order) {
  const sent = new Map();
  for (const part of Array.isArray(order.partShipments) ? order.partShipments : []) {
    for (const l of Array.isArray(part?.lines) ? part.lines : []) {
      if (Number.isInteger(l?.line)) sent.set(l.line, (sent.get(l.line) || 0) + Math.max(0, Math.floor(Number(l.quantity) || 0)));
    }
  }
  const items = order.items || [];
  if (!sent.size) return items;
  return items.map((item, index) => (sent.get(index) ? { ...item, quantity: Math.max(0, Math.floor(Number(item.quantity) || 0) - sent.get(index)) } : item))
    .filter((item, index) => !sent.get(index) || item.quantity > 0);
}
function returnRestockItems(order, returnCase) {
  const openReturn = order.customerRequest?.type === "return" && order.customerRequest.status === "open";
  // No return in progress, a declined one, or books that never left the shop: the admin's restock choice covers every line.
  if (["rejected", "closed"].includes(order.returnProgress?.state) || (!order.returnProgress && (!openReturn || !dispatched(order)))) return dispatched(order) ? order.items || [] : unsentItems(order);
  if (returnCase?.state !== "inspected") return [];
  // A box set goes back as the books inside it (the order line keeps its components).
  return (returnCase.inspection || []).map(row => {
    const line = Number.isInteger(row.index) ? (order.items || [])[row.index] : null;
    const components = line && line.id === row.id && Array.isArray(line.components) && line.components.length ? { components: line.components } : {};
    return { id: row.id, variantId: row.variantId, quantity: row.restockQuantity ?? (row.condition === "resellable" ? row.quantity : 0), ...components };
  }).filter(row => row.quantity > 0);
}
module.exports = { LABEL_TYPES, returnLabelFile, checkReturnReview, physicalLines, returnTransition, publicReturn, returnRestockItems, unsentItems };
