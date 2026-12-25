// GENERATED from src/shared/marketplaceSale.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// A sale made on a marketplace (eBay, Amazon) that arrived in Orders (functions/marketplaceLink.js): paid, refunded and written
// about there. One rule for the admin and the server, which both leave those things to the marketplace.
Object.defineProperty(exports, "__esModule", { value: true });
exports.isMarketplaceOrder = exports.soldOn = void 0;
/** The marketplace an order was sold on, by its name ("eBay"), or "" for an order of the shop's own. */
const soldOn = (order) => (order?.marketplace?.place ? String(order.paymentMethod || "a marketplace") : "");
exports.soldOn = soldOn;
const isMarketplaceOrder = (order) => (0, exports.soldOn)(order) !== "";
exports.isMarketplaceOrder = isMarketplaceOrder;
