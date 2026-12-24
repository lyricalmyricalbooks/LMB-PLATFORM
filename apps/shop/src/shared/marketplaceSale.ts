// A sale made on a marketplace (eBay, Amazon) that arrived in Orders (functions/marketplaceLink.js): paid, refunded and written
// about there. One rule for the admin and the server, which both leave those things to the marketplace.

/** The marketplace an order was sold on, by its name ("eBay"), or "" for an order of the shop's own. */
export const soldOn = (order: any): string => (order?.marketplace?.place ? String(order.paymentMethod || "a marketplace") : "");
export const isMarketplaceOrder = (order: any): boolean => soldOn(order) !== "";
